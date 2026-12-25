/**
 * El cuaderno de celebraciones, de la petición a la base
 * (specs/celebraciones.md §2, §5 y §7).
 *
 * Contra SQLite de verdad con todas las migraciones. Lo que más importa es lo
 * primero: que a quien no administra la casa no le llegue ni el contenido ni la
 * noticia de que existe, por ninguno de los caminos —la instantánea, la cola, la
 * ruta de la IA y Claude—.
 */

import test from 'node:test';
import assert from 'node:assert/strict';

import worker from '../src/index.js';
import { emitirSesion } from '../src/portero/sesion.js';
import { interpretarNotas } from '../src/redaccion.js';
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

const celebracion = (id, nombre, anio, campos = {}) => ['celebracion', id, { nombre, anio, autor_id: 'p-oscar', activo: 1, ...campos }];
const nota = (id, suya, verbo, titulo, campos = {}) => ['nota_celebracion', id, {
  celebracion_id: suya, verbo, tema: 'comida', titulo, autor_id: 'p-oscar', activo: 1, ...campos,
}];
const aplicados = (dicho) => dicho.resultados.map((r) => r.aplicado);

// ------------------------------------------------------------ Quién lo ve --

test('lo reciben y lo escriben los dos que administran, y nadie más', async () => {
  const env = casa();
  const suyo = await cambiar(env, 'p-oscar', celebracion('ce-1', 'Nochebuena', 2026, { texto: 'Se comen todos los quesos' }),
    nota('no-1', 'ce-1', 'repetir', 'Quesos'));
  assert.deepEqual(aplicados(suyo), [true, true], JSON.stringify(suyo.resultados));

  const deAna = await cambiar(env, 'p-ana', ['nota_celebracion', 'no-1', { detalle: 'Se comen todos' }]);
  assert.equal(deAna.instantanea.celebraciones[0].texto, 'Se comen todos los quesos');
  assert.equal(deAna.instantanea.notas_celebracion[0].detalle, 'Se comen todos');

  for (const quien of ['p-marta', 'p-tia']) {
    const otro = await cambiar(env, quien, ['nota_celebracion', 'no-1', { titulo: 'X' }], celebracion('ce-9', 'Reyes', 2026), nota('no-9', 'ce-1', 'quitar', 'X'));
    assert.deepEqual(aplicados(otro), [false, false, false]);
    assert.equal('celebraciones' in otro.instantanea, false);
    assert.equal('notas_celebracion' in otro.instantanea, false);
    assert.doesNotMatch(JSON.stringify(otro), /queso|Nochebuena|cuaderno/i);
  }
});

test('quien administra desde fuera de casa tampoco lo recibe', async () => {
  const env = casa();
  await cambiar(env, 'p-oscar', celebracion('ce-1', 'Nochebuena', 2026));
  env.DB.sqlite.prepare("UPDATE persona SET rol = 'administrador' WHERE id = 'p-tia'").run();
  const { instantanea } = await cambiar(env, 'p-tia');
  assert.equal('celebraciones' in instantanea, false);
});

test('Claude de quien no lo tiene ni lo nombra ni lo encuentra', async () => {
  const env = casa();
  await cambiar(env, 'p-oscar', celebracion('ce-1', 'Nochebuena', 2026), nota('no-1', 'ce-1', 'repetir', 'Quesos'));
  const { cuerpo } = await pedir(env, 'POST', '/api/mcp/enlace', { token: await sesionDe('p-marta') });
  const camino = new URL(cuerpo.enlace.url).pathname;
  for (const method of ['tools/list', 'initialize']) {
    const params = method === 'initialize' ? { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'x', version: '1' } } : {};
    const dicho = await pedir(env, 'POST', camino, { cuerpo: { jsonrpc: '2.0', id: 1, method, params } });
    assert.ok(dicho.cuerpo.result, JSON.stringify(dicho.cuerpo));
    assert.doesNotMatch(JSON.stringify(dicho.cuerpo), /ver_celebraciones|cuaderno/i, method);
  }
  const usar = await claude(env, 'p-marta');
  for (const [herramienta, ref] of [['ver_detalle', 'nota:no-1'], ['borrar', 'nota:no-1'], ['borrar', 'celebracion:ce-1']]) {
    const dicho = await usar(herramienta, { ref, confirmado: herramienta === 'borrar' ? true : undefined });
    assert.ok(dicho.error);
    assert.doesNotMatch(dicho.texto, /Quesos|Nochebuena/);
  }
});

test('el Worker rechaza lo que no vale sin tumbar el lote, y lo de una celebración retirada no viaja', async () => {
  const env = casa();
  const dicho = await cambiar(env, 'p-oscar',
    celebracion('ce-0', ' ', 2026), celebracion('ce-0', 'Reyes', 'el pasado'), celebracion('ce-1', 'Reyes', 2026),
    nota('no-1', 'ce-1', 'guardar', 'X'), nota('no-2', 'ce-1', 'quitar', ''), nota('no-3', 'no-existe', 'quitar', 'X'),
    nota('no-4', 'ce-1', 'quitar', 'X', { tema: 'vajilla' }), nota('no-5', 'ce-1', 'quitar', 'X'));
  assert.deepEqual(aplicados(dicho), [false, false, true, false, false, false, false, true]);
  const despues = await cambiar(env, 'p-ana', ['celebracion', 'ce-1', { activo: 0 }]);
  assert.deepEqual(despues.instantanea.celebraciones, []);
  assert.deepEqual(despues.instantanea.notas_celebracion, []);
});

// ---------------------------------------------------------------- Repartir --

test('se leen las notas con su forma y se descarta lo demás', () => {
  assert.deepEqual(interpretarNotas([
    'Aquí van:', '- repetir | comida | Quesos | Se comen todos', '- **quitar** | comida | Boquerones |', '- tirar | comida | X | Y',
    '- organizar | mesa | Liberar la barra', 'suelta',
  ].join('\n')), [
    { verbo: 'repetir', tema: 'comida', titulo: 'Quesos', detalle: 'Se comen todos' },
    { verbo: 'quitar', tema: 'comida', titulo: 'Boquerones', detalle: null },
    { verbo: 'organizar', tema: 'otro', titulo: 'Liberar la barra', detalle: null },
  ]);
});

test('lo que no se entiende llega con su pregunta, y una pregunta mal hecha se ignora', () => {
  const [vino, quesos, gambas] = interpretarNotas([
    '- organizar | comida | Vino tinto | Pequeño para nosotros | ¿Botella pequeña o poca cantidad? = Comprar una botella pequeña / Con poca cantidad basta',
    '- repetir | comida | Quesos | | ¿Cuáles? = Todos', '- cambiar | comida | Cóctel de gambas | Que se coma con cuchara | ¿Cómo?',
  ].join('\n'));
  assert.equal(vino.detalle, 'Pequeño para nosotros');
  assert.deepEqual(vino.duda, { pregunta: '¿Botella pequeña o poca cantidad?', opciones: ['Comprar una botella pequeña', 'Con poca cantidad basta'] });
  assert.equal('duda' in quesos, false);
  assert.equal('duda' in gambas, false);
});

test('repartir propone y no guarda, y a los demás no les contesta', async (t) => {
  const env = casa();
  env.DB.sqlite.prepare("INSERT OR REPLACE INTO configuracion (clave, valor) VALUES ('ia.clave', 'sk-de-prueba')").run();
  const antes = globalThis.fetch;
  t.after(() => { globalThis.fetch = antes; });
  let llamadas = 0;
  globalThis.fetch = async () => {
    llamadas += 1;
    return Response.json({ content: [{ type: 'text', text: '- quitar | comida | Pastas saladas | No triunfaron' }], stop_reason: 'end_turn' });
  };
  const cuerpo = { nombre: 'Nochebuena', anio: 2026, texto: 'Pastas saladas no triunfaron' };
  const bien = await pedir(env, 'POST', '/api/celebracion/repartir', { token: await sesionDe('p-ana'), cuerpo });
  assert.equal(bien.estado, 200, JSON.stringify(bien.cuerpo));
  assert.deepEqual(bien.cuerpo.notas, [{ verbo: 'quitar', tema: 'comida', titulo: 'Pastas saladas', detalle: 'No triunfaron' }]);
  assert.equal(env.DB.sqlite.prepare('SELECT COUNT(*) AS n FROM nota_celebracion').get().n, 0);
  assert.equal((await pedir(env, 'POST', '/api/celebracion/repartir', { token: await sesionDe('p-ana'), cuerpo: { texto: ' ' } })).estado, 400);
  assert.equal((await pedir(env, 'POST', '/api/celebracion/repartir', { token: await sesionDe('p-marta'), cuerpo })).estado, 403);
  assert.equal(llamadas, 1);
});

// ------------------------------------------------------------------ Claude --

test('una conversación: dictar, no repetir, leer por años, corregir y quitar', async () => {
  const env = casa();
  const usar = await claude(env, 'p-oscar');
  assert.match((await usar('ver_celebraciones')).texto, /vacío/);

  const dictado = {
    celebracion: 'Nochebuena 2026', anio: 2026, texto: 'Quesos bien\nPastas saladas no',
    notas: [{ verbo: 'repetir', tema: 'comida', titulo: 'Quesos' }, { verbo: 'quitar', tema: 'comida', titulo: 'Pastas saladas', detalle: 'Mejor gildas' }],
  };
  const primera = await usar('apuntar_celebracion', dictado);
  assert.equal(primera.error, false, primera.texto);
  assert.match(primera.texto, /Nochebuena 2026 \[celebracion:/);
  const otraVez = await usar('apuntar_celebracion', dictado);
  assert.match(otraVez.texto, /No había nada nuevo/);
  await usar('apuntar_celebracion', { celebracion: 'nochebuena', anio: 2025, notas: [{ verbo: 'cambiar', titulo: 'Empezar antes' }] });
  assert.equal(env.DB.sqlite.prepare('SELECT COUNT(*) AS n FROM celebracion').get().n, 2);
  assert.equal(env.DB.sqlite.prepare('SELECT COUNT(*) AS n FROM nota_celebracion').get().n, 3);

  const todo = (await usar('ver_celebraciones', { celebracion: 'Nochebuena' })).texto;
  assert.ok(todo.indexOf('2026') < todo.indexOf('2025'));
  assert.match(todo, /Como lo escribieron:\n {2}Quesos bien/);
  const [, ref] = /Pastas saladas: Mejor gildas .*\[(nota:[\w-]+)\]/.exec(todo);
  assert.match((await usar('editar_nota_celebracion', { ref, verbo: 'cambiar', detalle: '' })).texto, /Cambiar: Pastas saladas/);
  assert.equal((await usar('borrar', { ref })).error, false);

  const [, suya] = /Nochebuena 2026 \[(celebracion:[\w-]+)\]/.exec(todo);
  assert.ok((await usar('borrar', { ref: suya })).error);
  assert.equal((await usar('borrar', { ref: suya, confirmado: true })).error, false);
  assert.doesNotMatch((await usar('ver_celebraciones')).texto, /2026/);
  assert.ok((await usar('apuntar_celebracion', { celebracion: 'Reyes', anio: 2026, notas: [{ verbo: 'tirar', titulo: 'X' }] })).error);
});
