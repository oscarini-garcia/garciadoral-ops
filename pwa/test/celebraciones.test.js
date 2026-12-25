/**
 * Las reglas del cuaderno de celebraciones (specs/celebraciones.md §4 y §6).
 *
 * Lo que se sujeta: que los años de una celebración se junten aunque no se
 * escriban igual, que un plato encuentre su nota y no la de otro, y que las
 * reglas del teléfono y las del Worker sean el mismo fichero.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import {
  aniosDe, claveDeCelebracion, fichaDe, fichasDe, fichasDelTitulo, limpiarNota, notaIgual, notasDelPlato, notasDeRegalos,
  porAnios, porVerbo, sinAnio,
} from '../publico/js/celebraciones-reglas.js';

const cel = (id, nombre, anio, campos = {}) => ({ id, nombre, anio, texto: null, activo: true, creado_en: '2026-12-25T10:00:00Z', ...campos });
const nota = (id, celebracion_id, verbo, titulo, campos = {}) => ({ id, celebracion_id, verbo, titulo, tema: 'comida', detalle: null, activo: true, ...campos });

const DATOS = {
  celebraciones: [
    cel('a', 'Nochebuena', 2026, { texto: 'Se comen todos los quesos' }), cel('b', 'nochebuena', 2025), cel('c', 'Reyes', 2025),
    cel('d', 'Navidad', 2026), cel('x', 'Nochebuena', 2024, { activo: 0 }),
  ],
  notas_celebracion: [
    nota('1', 'a', 'repetir', 'Quesos'), nota('2', 'a', 'cambiar', 'Coulis de mango', { detalle: 'Hacer menos' }),
    nota('3', 'a', 'quitar', 'Pastas saladas', { detalle: 'No triunfaron. Quizá mejor gildas' }),
    nota('4', 'a', 'repetir', 'Cangrejo, wagyu y salmón'), nota('5', 'a', 'organizar', 'Liberar toda la barra', { tema: 'otro' }),
    nota('6', 'b', 'quitar', 'Quesos'), nota('7', 'c', 'cambiar', 'Comprar antes', { tema: 'regalos' }),
    nota('8', 'x', 'quitar', 'Quesos'), nota('9', 'a', 'quitar', 'Boquerones', { activo: 0 }),
  ],
};
const ids = (dichas) => dichas.map((d) => d.nota.id);

test('las reglas son el mismo fichero en el teléfono y en el Worker', () => {
  const leer = (camino) => readFileSync(new URL(camino, import.meta.url), 'utf8');
  assert.equal(leer('../publico/js/celebraciones-reglas.js'), leer('../../api/src/celebraciones-reglas.js'));
});

test('una celebración se reconoce por su nombre, con año o sin él', () => {
  assert.equal(claveDeCelebracion('Reyes 2026'), claveDeCelebracion('los reyes'));
  assert.equal(claveDeCelebracion('Cumpleaños de Ana'), claveDeCelebracion('cumpleaños Ana 2025'));
  assert.notEqual(claveDeCelebracion('Navidad'), claveDeCelebracion('Año Nuevo'));
  assert.equal(sinAnio('Reyes 2026'), 'Reyes');
  assert.equal(claveDeCelebracion('2026'), '');
});

test('la portada va por años, el último arriba, y lo retirado no está', () => {
  const grupos = porAnios(DATOS);
  assert.deepEqual(grupos.map((g) => g.anio), [2026, 2025]);
  assert.deepEqual(grupos[0].fichas.map((f) => f.nombre), ['Nochebuena', 'Navidad']);
  assert.deepEqual(aniosDe(DATOS, claveDeCelebracion('Nochebuena')).map((f) => f.anio), [2026, 2025]);
  assert.equal(fichaDe(DATOS, 'NOCHEBUENA', '2026').notas.length, 5);
  assert.deepEqual(porAnios({}), []);
});

test('la misma creada dos veces sin conexión se lee como una', () => {
  const doble = {
    celebraciones: [cel('a', 'Reyes', 2026, { texto: 'uno' }), cel('b', 'Reyes 2026', 2026, { texto: 'dos' })],
    notas_celebracion: [nota('1', 'a', 'repetir', 'X'), nota('2', 'b', 'quitar', 'Y')],
  };
  const [ficha, ...otras] = fichasDe(doble);
  assert.equal(otras.length, 0);
  assert.equal(ficha.notas.length, 2);
  assert.equal(ficha.texto, 'uno\ndos');
});

test('las notas se leen por lo que hay que hacer, y una repetida se reconoce', () => {
  const ficha = fichaDe(DATOS, 'Nochebuena', 2026);
  assert.deepEqual(porVerbo(ficha.notas).map((v) => v.id), ['repetir', 'cambiar', 'quitar', 'organizar']);
  assert.equal(notaIgual(ficha, { verbo: 'repetir', titulo: 'queso' }).id, '1');
  assert.equal(notaIgual(ficha, { verbo: 'quitar', titulo: 'queso' }), null);
});

test('un plato encuentra su nota aunque no se llame igual, y no la de otro', () => {
  assert.deepEqual(ids(notasDelPlato(DATOS, 'Pastas de hojaldre saladas')), ['3']);
  assert.deepEqual(ids(notasDelPlato(DATOS, 'Wagyu al soplete')), ['4']);
  assert.deepEqual(ids(notasDelPlato(DATOS, 'Bandejas de mango y fresa con coulis')), ['2']);
  assert.deepEqual(ids(notasDelPlato(DATOS, 'Tabla de quesos y mortadela')), ['1', '6']);
  for (const nada of ['', 'de', 'Pa', 'Foie mi-cuit', 'Boquerones', 'Comprar antes']) assert.deepEqual(notasDelPlato(DATOS, nada), [], nada);
});

test('una comida lleva a su celebración, y una ocasión a sus regalos', () => {
  assert.deepEqual(fichasDelTitulo(DATOS, 'Cena de Nochebuena 2027').map((f) => f.anio), [2026, 2025]);
  assert.deepEqual(fichasDelTitulo(DATOS, 'Cena con los del tercero'), []);
  assert.deepEqual(ids(notasDeRegalos(DATOS, 'Reyes 2027')), ['7']);
  assert.deepEqual(notasDeRegalos(DATOS, 'Nochebuena 2027'), []);
});

test('una propuesta sin verbo o sin título no entra, y un tema raro es lo demás', () => {
  assert.equal(limpiarNota({ verbo: 'guardar', titulo: 'X' }), null);
  assert.equal(limpiarNota({ verbo: 'quitar', titulo: '  ' }), null);
  assert.deepEqual(limpiarNota({ verbo: 'quitar', tema: 'vajilla', titulo: ' Dos  postres ' }), { verbo: 'quitar', tema: 'otro', titulo: 'Dos postres', detalle: null });
});
