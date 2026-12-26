/**
 * Qué modelo toca en cada encargo, y la revisión del mes: que se cambie solo al
 * último, que uno que no contesta no entre y que no se pregunte de más.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import {
  MODELOS_DE_RESERVA, TAREAS, cadenaDeModelos, intentar, interpretarModelos, revisarSiToca, ultimosDeCada,
} from '../src/modelos.js';
import worker from '../src/index.js';
import { emitirSesion } from '../src/portero/sesion.js';
import { baseDeVerdad } from './apoyo/d1.js';

const ENERO = '2027-01-01T05:17:00.000Z';

/** Un Anthropic de mentira: qué modelos ofrece y cuáles no contestan. */
function anthropic(ids, mudos = []) {
  const pedidos = [];
  const buscar = async (url, opciones = {}) => {
    if (String(url).includes('/models')) {
      pedidos.push('lista');
      return Response.json({ data: ids.map((id) => ({ id, display_name: id })) });
    }
    const { model } = JSON.parse(opciones.body);
    pedidos.push(model);
    if (mudos.includes(model)) return Response.json({ error: { type: 'not_found_error', message: 'no está' } }, { status: 404 });
    return Response.json({ content: [{ type: 'thinking', thinking: '' }, { type: 'text', text: 'bien' }], stop_reason: 'end_turn' });
  };
  return { buscar, pedidos };
}

function baseConClave() {
  const db = baseDeVerdad();
  db.sqlite.prepare("INSERT INTO configuracion (clave, valor) VALUES ('ia.clave', 'sk-ant-1')").run();
  return db;
}
const guardados = (db) => interpretarModelos(
  db.sqlite.prepare("SELECT valor FROM configuracion WHERE clave = 'ia.modelos'").get()?.valor,
);
const DE_AHORA = Object.values(MODELOS_DE_RESERVA).map((m) => m.id);

test('de cada familia sale el de versión más alta, y lo que no encaja no cuenta', () => {
  const ultimos = ultimosDeCada([
    'claude-sonnet-5-6', 'claude-sonnet-5-10', 'claude-sonnet-4-6', 'claude-opus-6', 'claude-opus-5-6',
    'claude-haiku-4-5-20251001', 'claude-3-5-haiku-20241022', 'claude-opus-7-fast', 'claude-fable-9',
    'claude-opus-4-20250514',
  ].map((id) => ({ id })));
  assert.equal(ultimos.sonnet.id, 'claude-sonnet-5-10');
  assert.equal(ultimos.opus.id, 'claude-opus-6');
  assert.equal(ultimos.haiku.id, 'claude-haiku-4-5-20251001');
});

test('cada encargo empieza por su familia y tiene las otras dos de relevo', () => {
  assert.equal(cadenaDeModelos('emoji')[0], MODELOS_DE_RESERVA.haiku.id);
  assert.equal(cadenaDeModelos('cena')[0], MODELOS_DE_RESERVA.sonnet.id);
  assert.equal(cadenaDeModelos('borrador')[0], MODELOS_DE_RESERVA.opus.id);
  for (const tarea of Object.keys(TAREAS)) assert.equal(new Set(cadenaDeModelos(tarea)).size, 3);
});

test('toda tarea que nombra la API existe', () => {
  const codigo = readFileSync(new URL('../src/index.js', import.meta.url), 'utf8');
  const nombradas = [...codigo.matchAll(/tarea: ([^\n]*?)(?:, tope|,\n)/g)].flatMap((m) => m[1].match(/'(\w+)'/g).map((t) => t.slice(1, -1)));
  assert.deepEqual([...new Set(nombradas), 'contar'].sort(), Object.keys(TAREAS).sort());
});

test('a un modelo anterior a la 4.6 no se le manda el esfuerzo', async () => {
  let cuerpo;
  const buscar = async (_url, { body }) => { cuerpo = JSON.parse(body); return Response.json({}); };
  await intentar({ clave: 'x', modelo: 'claude-haiku-4-5', instruccion: 'a', contenido: 'b', tope: 10, buscar });
  assert.equal('output_config' in cuerpo, false);
});

test('sale uno nuevo: se prueba, se pone, y no se vuelve a preguntar ese mes', async () => {
  const db = baseConClave();
  const { buscar, pedidos } = anthropic([...DE_AHORA, 'claude-sonnet-6']);
  assert.equal(await revisarSiToca(db, { ahora: ENERO, buscar }), true);
  assert.equal(guardados(db).familias.sonnet.id, 'claude-sonnet-6');
  assert.equal(guardados(db).familias.opus.id, MODELOS_DE_RESERVA.opus.id);
  assert.deepEqual(pedidos, ['lista', 'claude-sonnet-6']);

  assert.equal(await revisarSiToca(db, { ahora: '2027-01-31T05:17:00.000Z', buscar }), false);
  assert.equal(await revisarSiToca(db, { ahora: '2027-02-01T05:17:00.000Z', buscar }), true);
});

test('uno nuevo que no contesta no entra, y se reintenta al día siguiente', async () => {
  const db = baseConClave();
  const ids = [...DE_AHORA, 'claude-opus-6'];
  await revisarSiToca(db, { ahora: ENERO, buscar: anthropic(ids, ['claude-opus-6']).buscar });
  assert.equal(guardados(db).familias.opus.id, MODELOS_DE_RESERVA.opus.id);
  assert.equal(guardados(db).pendientes[0].id, 'claude-opus-6');

  assert.equal(await revisarSiToca(db, { ahora: '2027-01-02T05:17:00.000Z', buscar: anthropic(ids).buscar }), true);
  assert.equal(guardados(db).familias.opus.id, 'claude-opus-6');
  assert.deepEqual(guardados(db).pendientes, []);
});

test('si Anthropic no contesta, los modelos se quedan y el mes sigue por revisar', async () => {
  const db = baseConClave();
  await assert.rejects(revisarSiToca(db, { ahora: ENERO, buscar: async () => new Response('', { status: 500 }) }));
  assert.equal(guardados(db).revisado, null);
  assert.equal(guardados(db).familias.haiku.id, MODELOS_DE_RESERVA.haiku.id);
});

test('por la API y por el cron: se busca, se enseña, y el modelo elegido antes ya no manda', async () => {
  const db = baseConClave();
  db.sqlite.prepare("INSERT INTO configuracion (clave, valor) VALUES ('ia.modelo', 'claude-haiku-4-5')").run();
  db.sqlite.prepare("INSERT INTO persona (id, nombre, tiene_cuenta, rol, circulo) VALUES ('p-ana', 'Ana', 1, 'administrador', 'familia')").run();
  const env = { SESION_SECRETO: 'secreto', DB: db };
  const token = await emitirSesion(env.SESION_SECRETO, { id: 'p-ana', rol: 'administrador' }, 'web');
  const pedir = async (method, camino, body) => (await worker.fetch(new Request(`https://api.example${camino}`, {
    method, headers: { Authorization: `Bearer ${token}` }, body,
  }), env, { waitUntil: () => {} })).json();

  const deVerdad = globalThis.fetch;
  try {
    globalThis.fetch = anthropic([...DE_AHORA, 'claude-haiku-6']).buscar;
    assert.equal((await pedir('GET', '/api/ia')).modelos[0].id, MODELOS_DE_RESERVA.haiku.id);
    const buscado = await pedir('POST', '/api/ia/modelos');
    assert.equal(buscado.modelos[0].id, 'claude-haiku-6');
    assert.ok(buscado.modelos_revisados);

    const prueba = await pedir('POST', '/api/ia/probar', '{}');
    assert.equal(prueba.modelo, 'claude-haiku-6');
    assert.equal(prueba.intentos.length, 3);

    db.sqlite.prepare("DELETE FROM configuracion WHERE clave = 'ia.modelos'").run();
    const tareas = [];
    await worker.scheduled({ cron: '17 5 * * *' }, env, { waitUntil: (p) => tareas.push(p) });
    await Promise.all(tareas);
    assert.equal(guardados(db).familias.haiku.id, 'claude-haiku-6');
  } finally {
    globalThis.fetch = deVerdad;
  }
});
