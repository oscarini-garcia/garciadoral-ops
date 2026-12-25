/**
 * Las familias de Gente, de la petición a la base (specs/familias.md §2).
 *
 * Contra SQLite de verdad con todas las migraciones: que las escriba solo quien
 * administra, que no se cuele nada que no exista y que Claude las lea.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import worker from '../src/index.js';
import { emitirSesion } from '../src/portero/sesion.js';
import { baseDeVerdad } from './apoyo/d1.js';

const SECRETO = 'secreto-de-pruebas';
const PERSONAS = [
  { id: 'p-oscar', nombre: 'Óscar', rol: 'administrador', circulo: 'familia', tiene_cuenta: 1 },
  { id: 'p-ana', nombre: 'Ana', rol: 'administrador', circulo: 'familia', tiene_cuenta: 1 },
  { id: 'p-marta', nombre: 'Marta', rol: 'miembro', circulo: 'familia', tiene_cuenta: 1 },
  { id: 'p-tia', nombre: 'Carmen', rol: 'miembro', circulo: 'extendida', tiene_cuenta: 1 },
];

function casa() {
  const db = baseDeVerdad();
  for (const p of PERSONAS) {
    db.sqlite.prepare('INSERT INTO persona (id, nombre, tiene_cuenta, rol, circulo) VALUES (?, ?, ?, ?, ?)')
      .run(p.id, p.nombre, p.tiene_cuenta, p.rol, p.circulo);
  }
  return { SESION_SECRETO: SECRETO, DB: db };
}

async function pedir(env, metodo, camino, { token, cuerpo } = {}) {
  const pendientes = [];
  const respuesta = await worker.fetch(new Request(`https://api.example${camino}`, {
    method: metodo,
    headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}), 'content-type': 'application/json' },
    ...(cuerpo !== undefined ? { body: JSON.stringify(cuerpo) } : {}),
  }), env, { waitUntil: (promesa) => pendientes.push(promesa) });
  await Promise.all(pendientes);
  const texto = await respuesta.text();
  return { estado: respuesta.status, cuerpo: texto ? JSON.parse(texto) : null };
}

const sesionDe = (id) => emitirSesion(SECRETO, PERSONAS.find((p) => p.id === id), 'web');

/** Un lote de cambios como los manda el teléfono. */
async function cambiar(env, quien, ...cambios) {
  const { estado, cuerpo } = await pedir(env, 'POST', '/api/cambios', {
    token: await sesionDe(quien),
    cuerpo: { cambios: cambios.map(([tipo, id, campos]) => ({ tipo, id, campos, actualizado_en: new Date().toISOString() })) },
  });
  assert.equal(estado, 200, JSON.stringify(cuerpo));
  return cuerpo;
}

/** Claude con la cuenta de alguien: una función que llama a una herramienta. */
async function claude(env, quien) {
  const { cuerpo } = await pedir(env, 'POST', '/api/mcp/enlace', { token: await sesionDe(quien) });
  const camino = new URL(cuerpo.enlace.url).pathname;
  return async (nombre, argumentos = {}) => {
    const respuesta = await pedir(env, 'POST', camino, {
      cuerpo: { jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name: nombre, arguments: argumentos } },
    });
    assert.ok(respuesta.cuerpo.result, JSON.stringify(respuesta.cuerpo));
    return { texto: respuesta.cuerpo.result.content[0].text, error: Boolean(respuesta.cuerpo.result.isError) };
  };
}

const MIEMBRO = (f, p, relacion = 'otro') => ['familia_miembro', `miembro:${f}:${p}`, { familia_id: f, persona_id: p, relacion, activo: 1 }];
const instantaneaDe = async (env, quien) => (await pedir(env, 'GET', '/api/sync', { token: await sesionDe(quien) })).cuerpo;

test('una familia se crea en un lote, con gente nueva, y la ven todos', async () => {
  const env = casa();
  const { resultados } = await cambiar(env, 'p-oscar',
    ['persona', 'n1', { nombre: 'Luis', apellidos: 'Pérez', circulo: 'amigos', parentesco: '', tiene_cuenta: 0, rol: null, activa: 1 }],
    ['familia', 'f1', { nombre: 'Pérez Soler', circulo: 'amigos', activo: 1 }],
    MIEMBRO('f1', 'n1', 'padre'));
  assert.ok(resultados.every((r) => r.aplicado), JSON.stringify(resultados));
  const deMarta = await instantaneaDe(env, 'p-marta');
  assert.equal(deMarta.familias[0].nombre, 'Pérez Soler');
  assert.equal(deMarta.familia_miembros[0].relacion, 'padre');
  const { texto } = await (await claude(env, 'p-oscar'))('ver_gente');
  assert.match(texto, /Por familias:\n {2}Pérez Soler \(amigos\): Luis Pérez \(padre\)/);

  // Quitarla se lleva quién estaba en ella y deja a las personas.
  await cambiar(env, 'p-oscar', ['familia', 'f1', { activo: 0 }]);
  const despues = await instantaneaDe(env, 'p-oscar');
  assert.deepEqual([despues.familias, despues.familia_miembros], [[], []]);
  assert.ok(despues.personas.some((p) => p.id === 'n1'));
});

test('solo quien administra las cambia', async () => {
  const env = casa();
  const { resultados } = await cambiar(env, 'p-marta', ['familia', 'f1', { nombre: 'Mía', circulo: 'amigos', activo: 1 }]);
  assert.equal(resultados[0].aplicado, false);
});

test('lo que no vale se rechaza sin tumbar el lote', async () => {
  const env = casa();
  const { resultados } = await cambiar(env, 'p-oscar',
    ['familia', 'f0', { nombre: ' ', circulo: 'amigos' }],
    ['familia', 'f2', { nombre: 'Casa', circulo: 'familia' }],
    ['familia', 'f1', { nombre: 'Pérez Soler', circulo: 'extendida', activo: 1 }],
    MIEMBRO('f1', 'no-existe'), MIEMBRO('no-existe', 'p-tia'), MIEMBRO('f1', 'p-tia', 'vecina'), MIEMBRO('f1', 'p-tia', 'madre'));
  assert.deepEqual(resultados.map((r) => r.aplicado), [false, false, true, false, false, false, true]);
});

test('la 0037 pone el guion y reparte los apellidos que faltan, sin tocar los que hay', () => {
  const { sqlite } = casa().DB;
  const persona = (id, apellidos = '') => sqlite.prepare("INSERT INTO persona (id, nombre, apellidos, circulo) VALUES (?, ?, ?, 'amigos')").run(id, id, apellidos);
  const familia = (id, nombre, ...miembros) => {
    sqlite.prepare("INSERT INTO familia (id, nombre, circulo) VALUES (?, ?, 'amigos')").run(id, nombre);
    for (const [quien, relacion] of miembros) {
      sqlite.prepare('INSERT INTO familia_miembro (id, familia_id, persona_id, relacion) VALUES (?, ?, ?, ?)').run(`miembro:${id}:${quien}`, id, quien, relacion);
    }
  };
  for (const id of ['z1', 'a2', 'hijo', 'otro', 'falta', 'sola', 'nadie']) persona(id);
  persona('tiene', 'Roca Gil');
  familia('f1', 'Pérez-Soler', ['z1', 'pareja'], ['a2', 'pareja'], ['hijo', 'hijo'], ['otro', 'otro']);
  familia('f2', 'Vidal Roca', ['falta', 'madre'], ['tiene', 'padre']);
  familia('f3', 'Mas (Pol)', ['sola', 'madre']);
  familia('f4', 'De Miguel');
  familia('f5', 'Gil Mas', ['nadie', 'padre']);

  sqlite.exec(readFileSync(new URL('../migraciones/0037_apellidos_por_familia.unavez.sql', import.meta.url), 'utf-8'));

  const nombres = Object.fromEntries(sqlite.prepare('SELECT id, nombre FROM familia').all().map((f) => [f.id, f.nombre]));
  assert.deepEqual(nombres, { f1: 'Pérez-Soler', f2: 'Vidal-Roca', f3: 'Mas (Pol)', f4: 'De Miguel', f5: 'Gil-Mas' });
  const apellidos = Object.fromEntries(sqlite.prepare("SELECT id, apellidos FROM persona WHERE circulo = 'amigos'").all().map((p) => [p.id, p.apellidos]));
  assert.deepEqual(apellidos, {
    z1: 'Pérez', a2: 'Soler', hijo: 'Pérez Soler', otro: '', falta: 'Vidal', tiene: 'Roca Gil', sola: '', nadie: '',
  });
});

test('de Gente se quita a quien no tiene cuenta ni vive en casa, y lo hace quien administra', async () => {
  const env = casa();
  await cambiar(env, 'p-oscar',
    ['persona', 'n1', { nombre: 'Luis', circulo: 'amigos', tiene_cuenta: 0, rol: null, activa: 1 }],
    ['familia', 'f1', { nombre: 'Pérez', circulo: 'amigos', activo: 1 }], MIEMBRO('f1', 'n1', 'padre'));
  const deMarta = await cambiar(env, 'p-marta', ['persona', 'n1', { activa: 0 }]);
  assert.equal(deMarta.resultados[0].aplicado, false);
  const { resultados } = await cambiar(env, 'p-oscar',
    ['persona', 'p-ana', { activa: 0 }], ['persona', 'p-tia', { activa: 0 }], ['persona', 'n1', { activa: 0 }]);
  assert.deepEqual(resultados.map((r) => r.aplicado), [false, false, true]);
  const personas = (await instantaneaDe(env, 'p-marta')).personas.map((p) => p.id);
  assert.ok(!personas.includes('n1') && personas.includes('p-ana') && personas.includes('p-tia'));
  assert.doesNotMatch((await (await claude(env, 'p-oscar'))('ver_gente')).texto, /Luis/);
});
