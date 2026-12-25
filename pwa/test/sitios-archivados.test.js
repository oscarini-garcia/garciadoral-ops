/** Los sitios archivados salen de la lista y siguen encontrándose (specs/ux.md §12.1). */
import test from 'node:test';
import assert from 'node:assert/strict';

import { archivadosDe, lugarPorId, lugaresDe } from '../publico/js/sitios.js';

test('archivado no está en la lista, borrado no está en ninguna parte', () => {
  const datos = { lugares: [{ id: 'a' }, { id: 'b', archivado: 1 }, { id: 'c', archivado: true }, { id: 'd', archivado: false }, { id: 'e', archivado: 1, activo: 0 }] };
  assert.deepEqual(lugaresDe(datos).map((l) => l.id), ['a', 'd']);
  assert.deepEqual(archivadosDe(datos).map((l) => l.id), ['b', 'c']);
  assert.equal(lugarPorId(datos, 'b').id, 'b');
  assert.equal(lugarPorId(datos, 'e'), null);
});
