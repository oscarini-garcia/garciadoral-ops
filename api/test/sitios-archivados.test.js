/**
 * Archivar un sitio, de la petición a la base (specs/ux.md §12.1): sale de la
 * lista con sus apuntes dentro, vuelve, y con apuntes sigue sin borrarse.
 */

import test from 'node:test';
import assert from 'node:assert/strict';

import worker from '../src/index.js';
import { emitirSesion } from '../src/portero/sesion.js';
import { baseDeVerdad } from './apoyo/d1.js';

const SECRETO = 'secreto-de-pruebas';
const OSCAR = { id: 'p-oscar', nombre: 'Óscar', rol: 'administrador', circulo: 'familia', tiene_cuenta: 1 };

test('archivar guarda los apuntes, se ve aparte desde Claude y no deja borrar lo que no está vacío', async () => {
  const db = baseDeVerdad();
  db.sqlite.prepare('INSERT INTO persona (id, nombre, tiene_cuenta, rol, circulo) VALUES (?, ?, 1, ?, ?)')
    .run(OSCAR.id, OSCAR.nombre, OSCAR.rol, OSCAR.circulo);
  const env = { SESION_SECRETO: SECRETO, DB: db };
  const token = await emitirSesion(SECRETO, OSCAR, 'web');
  const pedir = async (metodo, camino, cuerpo) => (await worker.fetch(new Request(`https://api.example${camino}`, {
    method: metodo, headers: { Authorization: `Bearer ${token}`, 'content-type': 'application/json' },
    ...(cuerpo ? { body: JSON.stringify(cuerpo) } : {}),
  }), env, { waitUntil: () => {} })).json();
  const cambiar = async (...cambios) => (await pedir('POST', '/api/cambios', {
    cambios: cambios.map(([tipo, id, campos]) => ({ tipo, id, campos, actualizado_en: new Date().toISOString() })),
  })).resultados.map((r) => r.aplicado);

  assert.deepEqual(await cambiar(
    ['lugar', 'l1', { nombre: 'Playa', activo: 1 }], ['lugar', 'l2', { nombre: 'Sierra', activo: 1 }],
    ['apunte', 'a1', { lugar_id: 'l1', clase: 'ir', titulo: 'La duna', activo: 1 }],
    ['lugar', 'l1', { archivado: 1 }]), [true, true, true, true]);
  const datos = await pedir('GET', '/api/sync');
  assert.deepEqual(datos.lugares.map((l) => [l.id, l.archivado]), [['l1', true], ['l2', false]]);
  assert.equal(datos.apuntes.length, 1);

  const { enlace } = await pedir('POST', '/api/mcp/enlace');
  const ver = async (argumentos) => (await pedir('POST', new URL(enlace.url).pathname, {
    jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name: 'ver_sitios', arguments: argumentos },
  })).result.content[0].text;
  assert.match(await ver({}), /Sitios:\n {2}Sierra[^\n]*\nArchivados:\n {2}Playa/);
  assert.match(await ver({ sitio: 'Playa' }), /Playa \(archivado\)[^]*La duna/);

  assert.deepEqual(await cambiar(['lugar', 'l1', { activo: 0 }], ['lugar', 'l1', { archivado: 0 }]), [false, true]);
});
