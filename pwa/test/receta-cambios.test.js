/** Qué se pinta de otro color cuando la IA cambia una receta. */

import test from 'node:test';
import assert from 'node:assert/strict';

import { cambiosDeLineas, partesDe } from '../publico/js/receta-cambios.js';

/** «+nuevo+» y «-quitado-», para leer las pruebas. */
const SIGNO = { igual: '', nuevo: '+', quitado: '-' };
const dicho = (partes) => partes.map((p) => `${SIGNO[p.que]}${p.texto}${SIGNO[p.que]}`).join('');
const lineas = (antes, ahora) => cambiosDeLineas(antes, ahora).map((l) => (l.partes ? dicho(l.partes) : l.texto));

test('solo se señala lo que cambia, y lo de antes va detrás', () => {
  assert.equal(dicho(partesDe('450 ml de leche', '550 ml de leche')), '+550 +-450 -ml de leche');
  assert.equal(dicho(partesDe('Calentar la leche y la nata con el ajo.', 'Calentar la leche con el ajo.')), 'Calentar la leche -y la nata -con el ajo.');
  assert.equal(dicho(partesDe('Hornear 50 min.', 'Hornear 50 min. Reposar.')), 'Hornear 50 min. +Reposar.+');
  assert.equal(dicho(partesDe('Laminar fino', 'Laminar')), 'Laminar -fino-');
});

test('una frase reescrita entera sale nueva, sin la de antes', () => {
  assert.equal(dicho(partesDe('Pochar la cebolla a fuego lento.', 'Asar media hora.')), '+Asar media hora.+');
  assert.equal(dicho(partesDe('', 'La víspera')), '+La víspera+');
  assert.equal(dicho(partesDe('La víspera', '')), '-La víspera-');
  assert.equal(dicho(partesDe('Igual', 'Igual')), 'Igual');
});

test('cada línea se compara con la suya, y la quitada queda tachada en su sitio', () => {
  assert.deepEqual(lineas(
    '1 kg de patatas\n450 ml de leche\n100 ml de nata\n100 g de comté',
    '1 kg de patatas\n550 ml de leche\n100 g de comté\n1 pizca de nuez moscada',
  ), ['1 kg de patatas', '+550 +-450 -ml de leche', '-100 ml de nata-', '100 g de comté', '+1 pizca de nuez moscada+']);
});

test('un ingrediente cambiado por otro no pasa por corregido', () => {
  assert.deepEqual(lineas('100 ml de nata', '100 ml de leche'), ['+100 ml de leche+', '-100 ml de nata-']);
});

test('un paso reescrito entero sustituye al de antes, y el que sobra se tacha', () => {
  assert.deepEqual(cambiosDeLineas('Pochar la cebolla.\nTriturar.\nServir.', 'Asar media hora.\nServir.', { reescritas: true })
    .map((l) => (l.partes ? dicho(l.partes) : l.texto)), ['+Asar media hora.+', '-Triturar.-', 'Servir.']);
});

test('sin cambios no se señala nada, y vaciarlo lo tacha todo', () => {
  assert.ok(cambiosDeLineas('a\nb', 'a\n\n b ').every((l) => !l.partes));
  assert.deepEqual(lineas('sal', ''), ['-sal-']);
  assert.deepEqual(cambiosDeLineas('', ''), []);
});
