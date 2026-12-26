/** Lo pedido a la IA sigue aunque el teléfono se vaya, y se recoge al volver. */

import test from 'node:test';
import assert from 'node:assert/strict';

import { conEncargo } from '../src/encargos.js';
import { baseDeVerdad } from './apoyo/d1.js';

const ID = 'encargo-de-prueba';
const preparar = () => {
  const db = baseDeVerdad();
  const esperas = [];
  let veces = 0;
  let soltar;
  const abierta = new Promise((r) => { soltar = r; });
  const trabajo = async () => { veces += 1; await abierta; return Response.json({ pasos: ['Uno'] }); };
  const pedir = (extra = {}) => conEncargo({
    db, id: ID, personaId: 'a', ctx: { waitUntil: (p) => esperas.push(p) }, trabajo, ...extra,
  });
  return { db, esperas, pedir, soltar, veces: () => veces };
};
const unRato = () => new Promise((r) => setTimeout(r, 5));

test('repetir la petición no encarga dos veces, y al acabar devuelve lo mismo', async () => {
  const { pedir, soltar, esperas, veces } = preparar();
  const primera = pedir();
  await unRato();
  const enMedio = await pedir();
  assert.equal(enMedio.status, 202);
  assert.deepEqual(await enMedio.json(), { en_marcha: true });
  soltar();
  assert.deepEqual(await (await primera).json(), { pasos: ['Uno'] });
  assert.equal(esperas.length, 1, 'sigue sin nadie al otro lado');
  assert.deepEqual(await (await pedir()).json(), { pasos: ['Uno'] });
  assert.equal(veces(), 1);
});

test('uno que se quedó a medias se retoma', async () => {
  const { db, pedir, soltar, veces } = preparar();
  db.sqlite.prepare('INSERT INTO encargo (id, persona_id, creado_en, latido) VALUES (?, ?, ?, ?)')
    .run(ID, 'a', new Date(Date.now() - 60000).toISOString(), new Date(Date.now() - 60000).toISOString());
  soltar();
  assert.equal((await pedir()).status, 200);
  assert.equal(veces(), 1);
});

test('el de otra persona no se entrega, y un fallo no se recuerda', async () => {
  const { pedir, soltar, db } = preparar();
  soltar();
  await pedir();
  await assert.rejects(pedir({ personaId: 'b' }), /no es tuyo/);
  await assert.rejects(pedir({ id: 'otro-encargo', trabajo: async () => { throw new Error('sin red'); } }), /sin red/);
  assert.equal(db.sqlite.prepare('SELECT COUNT(*) n FROM encargo WHERE id = ?').get('otro-encargo').n, 0);
});

test('sin identificador se hace como siempre, y lo de ayer se borra', async () => {
  const { pedir, soltar, db } = preparar();
  soltar();
  assert.equal((await pedir({ id: undefined })).status, 200);
  assert.equal(db.sqlite.prepare('SELECT COUNT(*) n FROM encargo').get().n, 0);
  await pedir({ ahora: () => Date.now() - 2 * 86400000 });
  await pedir({ id: 'otro-encargo' });
  assert.deepEqual(db.sqlite.prepare('SELECT id FROM encargo').all().map((f) => f.id), ['otro-encargo']);
});
