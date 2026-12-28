/** Con varias personas del mismo nombre, los apellidos dicen cuál es cada una. */

import test from 'node:test';
import assert from 'node:assert/strict';

import { crearVista } from '../publico/js/modelo.js';

const persona = (id, nombre, apellidos, circulo = 'amigos', campos = {}) => ({ id, nombre, apellidos, circulo, activa: 1, ...campos });
const vista = (...personas) => crearVista({ personas });

test('dos que se llaman igual llevan los apellidos, y quien no se repite no', () => {
  const v = vista(persona('a', 'Marta', 'Ruiz'), persona('b', 'marta ', 'Gil'), persona('c', 'Rosa', 'Vidal'));
  assert.equal(v.nombreDistinto('a'), 'Marta Ruiz');
  assert.match(v.nombreDistinto('b'), /Gil$/);
  assert.equal(v.nombreDistinto('c'), 'Rosa');
});

test('quien es de casa conserva el nombre si es el único de casa que se llama así', () => {
  const v = vista(persona('a', 'Marta', 'Ruiz', 'familia'), persona('b', 'Marta', 'Gil'));
  assert.equal(v.nombreDistinto('a'), 'Marta');
  assert.equal(v.nombreDistinto('b'), 'Marta Gil');
  const dos = vista(persona('a', 'Marta', 'Ruiz', 'familia'), persona('b', 'Marta', 'Gil', 'familia'));
  assert.equal(dos.nombreDistinto('a'), 'Marta Ruiz');
});

test('sin apellidos se queda el nombre, y quien ya no está no cuenta', () => {
  assert.equal(vista(persona('a', 'Marta', ''), persona('b', 'Marta', 'Gil')).nombreDistinto('a'), 'Marta');
  assert.equal(vista(persona('a', 'Marta', 'Ruiz'), persona('b', 'Marta', 'Gil', 'amigos', { activa: 0 })).nombreDistinto('a'), 'Marta');
});
