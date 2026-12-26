/** Cuándo hay teclado y dónde queda la aplicación con él. */

import test from 'node:test';
import assert from 'node:assert/strict';

import { sitioConTeclado } from '../publico/js/teclado.js';

test('con el teclado, la aplicación ocupa lo que se ve aunque iOS haya subido la página', () => {
  assert.deepEqual(sitioConTeclado({ alto: 852, visible: 482, desde: 0 }), { top: 0, alto: 482 });
  assert.deepEqual(sitioConTeclado({ alto: 852, visible: 482.4, desde: 370 }), { top: 370, alto: 482 });
});

test('sin teclado no se toca nada: ni con las barras de Safari ni con la página ampliada', () => {
  assert.equal(sitioConTeclado({ alto: 852, visible: 852, desde: 0 }), null);
  assert.equal(sitioConTeclado({ alto: 852, visible: 780, desde: 0 }), null);
  assert.equal(sitioConTeclado({ alto: 852, visible: 426, desde: 0, escala: 2 }), null);
});
