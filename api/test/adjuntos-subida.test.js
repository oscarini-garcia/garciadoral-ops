/**
 * Subir un adjunto dos veces: el teléfono pone el identificador y reintenta
 * cuando se pierde la respuesta (`specs/especificacion.md` §9). Contra SQLite de
 * verdad, porque lo que se comprueba es cuántas filas quedan.
 */

import test from 'node:test';
import assert from 'node:assert/strict';

import worker from '../src/index.js';
import { emitirSesion } from '../src/portero/sesion.js';
import { baseDeVerdad } from './apoyo/d1.js';

const ID = '11111111-2222-4333-8444-555555555555';
const FOTO = {
  objeto_tipo: 'idea', objeto_id: 'i1', tipo_mime: 'image/jpeg', datos: btoa('una foto'), nombre: 'Foto', ancho: 10, alto: 10,
};

/** Dos personas de casa y una idea de Ana. */
async function casa() {
  const db = baseDeVerdad();
  for (const id of ['p-ana', 'p-oscar']) {
    db.sqlite.prepare(
      "INSERT INTO persona (id, nombre, tiene_cuenta, rol, circulo) VALUES (?, ?, 1, 'administrador', 'familia')",
    ).run(id, id);
  }
  const env = { SESION_SECRETO: 'secreto-de-pruebas', DB: db };
  const pedir = async (quien, camino, cuerpo) => {
    const token = await emitirSesion(env.SESION_SECRETO, { id: quien, rol: 'administrador' }, 'web');
    const respuesta = await worker.fetch(new Request(`https://api.example${camino}`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'content-type': 'application/json' },
      body: JSON.stringify(cuerpo),
    }), env, { waitUntil: () => {} });
    return { estado: respuesta.status, cuerpo: await respuesta.json() };
  };
  await pedir('p-ana', '/api/cambios', {
    cambios: [{ tipo: 'idea', id: 'i1', campos: { titulo: 'Una bici', tipo: 'sugerencia', autor_id: 'p-ana', orientaciones: [{ persona_id: 'p-oscar' }] } }],
  });
  return { db, pedir };
}

test('repetir una subida cuya respuesta se perdió no la duplica', async () => {
  const { db, pedir } = await casa();
  const primera = await pedir('p-ana', '/api/adjunto', { ...FOTO, id: ID });
  const segunda = await pedir('p-ana', '/api/adjunto', { ...FOTO, id: ID });
  assert.equal(primera.estado, 200);
  assert.equal(primera.cuerpo.adjunto.id, ID);
  assert.equal(segunda.estado, 200);
  assert.equal(segunda.cuerpo.adjunto.id, ID);
  assert.equal('datos' in segunda.cuerpo.adjunto, false);
  assert.equal(db.sqlite.prepare('SELECT COUNT(*) AS n FROM adjunto').get().n, 1);
});

test('el identificador de otra persona se rechaza, y uno raro lo pone el Worker', async () => {
  const { pedir } = await casa();
  await pedir('p-ana', '/api/adjunto', { ...FOTO, id: ID });
  assert.equal((await pedir('p-oscar', '/api/adjunto', { ...FOTO, id: ID })).estado, 409);
  const raro = await pedir('p-ana', '/api/adjunto', { ...FOTO, id: 'no vale' });
  assert.equal(raro.estado, 200);
  assert.notEqual(raro.cuerpo.adjunto.id, 'no vale');
});
