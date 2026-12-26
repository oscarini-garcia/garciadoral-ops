/** La página de un evento para quien no tiene la aplicación: quién la abre y qué sale en ella. */

import test from 'node:test';
import assert from 'node:assert/strict';

import worker from '../src/index.js';
import { enSeguido, validaHasta } from '../src/invitados.js';
import { emitirSesion } from '../src/portero/sesion.js';
import { baseDeVerdad } from './apoyo/d1.js';

const SECRETO = 'secreto-de-pruebas';
const dia = (n) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Madrid' }).format(new Date(Date.now() + n * 86400000));

function casa() {
  const db = baseDeVerdad();
  const poner = (tabla, fila) => db.sqlite.prepare(
    `INSERT INTO ${tabla} (${Object.keys(fila).join(', ')}) VALUES (${Object.keys(fila).map(() => '?').join(', ')})`,
  ).run(...Object.values(fila));
  const persona = (id, nombre, circulo, cuenta = 0) => poner('persona', {
    id, nombre, apellidos: 'Apellido-secreto', circulo, tiene_cuenta: cuenta, rol: cuenta ? 'administrador' : null,
  });
  persona('p-yo', 'Olga', 'familia', 1);
  persona('p-fuera', 'Tomás', 'extendida', 1);
  persona('p-marta', 'Marta', 'amigos');
  persona('p-luis', 'Luis', 'amigos');
  persona('p-pablo', 'Pablo', 'amigos');
  poner('familia', { id: 'f1', nombre: 'Familia Ruiz', circulo: 'amigos' });
  for (const p of ['p-marta', 'p-luis']) poner('familia_miembro', { id: `miembro:f1:${p}`, familia_id: 'f1', persona_id: p, relacion: 'pareja' });
  poner('evento', {
    id: 'ev', titulo: '🍽️ Cena', tipo_id: 'comida', inicio: `${dia(3)}T21:00:00`, origen: 'manual', ubicacion: 'Calle Mayor, 1',
    notas: 'nota-secreta', extra: JSON.stringify({ comensales: 4 }),
  });
  for (const p of ['p-yo', 'p-marta', 'p-luis', 'p-pablo']) poner('participante_evento', { evento_id: 'ev', persona_id: p });
  poner('receta', { id: 'r1', nombre: 'Tarta', ingredientes: '3 huevos', pasos: 'Batir', nota: 'nota-secreta', cuando: 'nota-secreta', raciones: 4 });
  const plato = (id, nombre, parte, traen, mas = {}) => poner('plato', {
    id, evento_id: 'ev', nombre, parte, lo_traen: traen && JSON.stringify(traen), nota: 'nota-secreta', ...mas,
  });
  plato('pl1', 'Tarta', 'postre', ['familia:f1'], { receta_id: 'r1', cantidad: 'para 4' });
  plato('pl2', 'Ensalada', 'entrante', ['p-pablo']);
  plato('pl3', 'Gratinado', 'principal', null);
  poner('comentario', { id: 'c1', objeto_tipo: 'evento', objeto_id: 'ev', autor_id: 'p-yo', texto: 'nota-secreta' });
  poner('compra', { id: 'k1', evento_id: 'ev', nombre: 'nota-secreta' });
  return { SESION_SECRETO: SECRETO, REDIRECCION_WEB: 'https://web.example', DB: db };
}

async function pedir(env, metodo, camino, token, cuerpo) {
  const pendientes = [];
  const respuesta = await worker.fetch(new Request(`https://api.example${camino}`, {
    method: metodo,
    headers: { Authorization: `Bearer ${token}` },
    ...(cuerpo ? { body: JSON.stringify(cuerpo) } : {}),
  }), env, { waitUntil: (p) => pendientes.push(p) });
  await Promise.all(pendientes);
  return { estado: respuesta.status, cuerpo: await respuesta.json() };
}
const sesion = (id = 'p-yo') => emitirSesion(SECRETO, { id, nombre: id, rol: 'administrador' }, 'web');
const RUTA = '/api/evento/enlaces';
const crear = async (env, para) => {
  const { estado, cuerpo } = await pedir(env, 'POST', RUTA, await sesion(), { evento_id: 'ev', para });
  assert.equal(estado, 200, JSON.stringify(cuerpo));
  return cuerpo.invitados.find((i) => i.para === para).url.split('#')[1];
};

test('cada familia y cada suelto tienen su línea, y los de casa no', async () => {
  const env = casa();
  const { cuerpo } = await pedir(env, 'GET', `${RUTA}?evento=ev`, await sesion());
  assert.deepEqual(cuerpo.invitados.map((i) => [i.para, i.url]).sort(), [['familia:f1', null], ['p-pablo', null]]);
  assert.equal(cuerpo.hasta, dia(4));
});

test('cada uno ve lo suyo señalado, y nada de lo que es de casa', async () => {
  const env = casa();
  const { estado, cuerpo } = await pedir(env, 'GET', '/api/invitado', await crear(env, 'familia:f1'));
  assert.equal(estado, 200);
  assert.deepEqual([...cuerpo.para].sort(), ['Luis', 'Marta']);
  assert.deepEqual(cuerpo.menu.map((p) => [p.nombre, p.tuyo]), [['Ensalada', false], ['Gratinado', false], ['Tarta', true]]);
  assert.match(cuerpo.menu[2].trae, /^Lo traen (Marta y Luis|Luis y Marta)$/);
  assert.equal(cuerpo.menu[0].trae, 'Lo trae Pablo');
  assert.equal(cuerpo.menu[1].trae, null);
  assert.deepEqual(cuerpo.menu[2].receta, { raciones: 4, ingredientes: '3 huevos', pasos: 'Batir' });
  assert.doesNotMatch(JSON.stringify(cuerpo), /secret|p-|familia:|f1/);
  const familias = (quien) => quien.map((q) => [q.casa, q.familia]);
  assert.deepEqual(familias(cuerpo.quien), [[false, 'Familia Ruiz'], [false, null], [true, null]]);
  env.DB.sqlite.exec("UPDATE familia SET nombre = 'Pérez-Soler? (los del barco)'");
  const { cuerpo: otra } = await pedir(env, 'GET', '/api/invitado', await crear(env, 'familia:f1'));
  assert.equal(otra.quien[0].familia, 'Familia Pérez-Soler', 'lo que se apunta en casa junto al nombre no sale');
});

test('pedirlo dos veces da el mismo, y quitarlo lo cierra sin tocar los demás', async () => {
  const env = casa();
  const marta = await crear(env, 'familia:f1');
  const pablo = await crear(env, 'p-pablo');
  assert.equal(await crear(env, 'familia:f1'), marta);
  await pedir(env, 'DELETE', RUTA, await sesion(), { evento_id: 'ev', para: 'familia:f1' });
  assert.equal((await pedir(env, 'GET', '/api/invitado', marta)).estado, 401);
  assert.equal((await pedir(env, 'GET', '/api/invitado', pablo)).estado, 200);
  assert.notEqual(await crear(env, 'familia:f1'), marta);
  await pedir(env, 'DELETE', RUTA, await sesion(), { evento_id: 'ev' });
  assert.equal((await pedir(env, 'GET', '/api/invitado', pablo)).estado, 401);
});

test('con otra firma, con otra credencial o si ya no viene, no se abre', async () => {
  const env = casa();
  const bueno = await crear(env, 'p-pablo');
  const cambiado = bueno.slice(0, -1) + (bueno.endsWith('0') ? '1' : '0');
  for (const malo of [cambiado, bueno.split('.')[0], '', await sesion()]) {
    assert.equal((await pedir(env, 'GET', '/api/invitado', malo)).estado, 401);
  }
  assert.equal((await pedir(env, 'GET', '/api/sync', bueno)).estado, 401, 'el enlace no abre la agenda');
  env.DB.sqlite.exec("DELETE FROM participante_evento WHERE persona_id = 'p-pablo'");
  assert.equal((await pedir(env, 'GET', '/api/invitado', bueno)).estado, 401);
});

test('está al día, y se cierra al acabar el día siguiente', async () => {
  const env = casa();
  const enlace = await crear(env, 'p-pablo');
  env.DB.sqlite.exec("UPDATE evento SET ubicacion = 'Otra calle'");
  assert.equal((await pedir(env, 'GET', '/api/invitado', enlace)).cuerpo.ubicacion, 'Otra calle');
  env.DB.sqlite.exec(`UPDATE evento SET inicio = '${dia(-1)}T21:00:00'`);
  assert.equal((await pedir(env, 'GET', '/api/invitado', enlace)).cuerpo.estado, 'abierto');
  env.DB.sqlite.exec(`UPDATE evento SET inicio = '${dia(-2)}T21:00:00'`);
  assert.deepEqual((await pedir(env, 'GET', '/api/invitado', enlace)).cuerpo, { estado: 'pasado' });
  env.DB.sqlite.exec('UPDATE evento SET activo = 0');
  assert.equal((await pedir(env, 'GET', '/api/invitado', enlace)).estado, 401);
});

test('solo los de casa crean enlaces, y solo para quien viene', async () => {
  const env = casa();
  assert.equal((await pedir(env, 'POST', RUTA, await sesion('p-fuera'), { evento_id: 'ev', para: 'p-pablo' })).estado, 403);
  assert.equal((await pedir(env, 'POST', RUTA, await sesion(), { evento_id: 'ev', para: 'p-fuera' })).estado, 409);
  assert.equal((await pedir(env, 'POST', RUTA, await sesion(), { evento_id: 'ev', para: 'casa' })).estado, 409);
  env.DB.sqlite.exec("UPDATE evento SET repeticion = 'semanal'");
  assert.equal((await pedir(env, 'POST', RUTA, await sesion(), { evento_id: 'ev', para: 'p-pablo' })).estado, 409);
});

test('mirarla desde casa no cuenta como abierta, y la agenda solo sabe cuántas hay', async () => {
  const env = casa();
  const enlace = await crear(env, 'p-pablo');
  const usado = () => env.DB.filas('SELECT usado_en FROM enlace_evento')[0].usado_en;
  await pedir(env, 'GET', '/api/invitado?vista=casa', enlace);
  assert.equal(usado(), null);
  await pedir(env, 'GET', '/api/invitado', enlace);
  assert.ok(usado());
  assert.deepEqual((await pedir(env, 'GET', '/api/sync', await sesion())).cuerpo.enlaces_evento, [{ evento_id: 'ev', cuantos: 1 }]);
  assert.equal((await pedir(env, 'GET', '/api/sync', await sesion('p-fuera'))).cuerpo.enlaces_evento, undefined);
});

test('sin nadie apuntado hay uno para todos, y con gente sin nombre también', async () => {
  const env = casa();
  env.DB.sqlite.exec(`UPDATE evento SET extra = '{"comensales":9}'`);
  const leer = async () => (await pedir(env, 'GET', `${RUTA}?evento=ev`, await sesion())).cuerpo.invitados.map((i) => i.nombre);
  assert.equal((await leer()).at(-1), 'Los demás');
  env.DB.sqlite.exec('DELETE FROM participante_evento');
  assert.deepEqual(await leer(), ['Los invitados']);
  const { cuerpo } = await pedir(env, 'GET', '/api/invitado', await crear(env, 'todos'));
  assert.deepEqual([cuerpo.para, cuerpo.menu.some((p) => p.tuyo)], [[], false]);
});

test('los nombres seguidos y el último día', () => {
  assert.equal(enSeguido(['Marta', 'Luis', 'Inés']), 'Marta, Luis e Inés');
  assert.equal(validaHasta({ inicio: '2027-02-28T21:00:00' }), '2027-03-01');
  assert.equal(validaHasta({ inicio: '2027-02-26', fin: '2027-02-27' }), '2027-02-28');
});
