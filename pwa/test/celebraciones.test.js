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
  aniosDe, cambiosDeComoFue, claveDeCelebracion, enElCuaderno, faltaValorar, fichaDe, fichasDe, fichasDelTitulo, limpiarNota,
  listadoDeCelebraciones, notaIgual, notasDelPlato, notasDeRegalos,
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

const comida = (id, titulo, inicio, campos = {}) => ({ id, titulo, inicio, tipo_id: 'comida', origen: 'manual', activo: true, ...campos });
const CON_COMIDAS = {
  ...DATOS,
  eventos: [
    comida('e1', 'Cena de Nochebuena', '2026-12-24'), comida('e2', 'Cena de Nochevieja', '2026-12-31'),
    comida('e3', 'Comida de Año Nuevo', '2027-01-01'), comida('e4', 'Cena con amigos', '2026-03-07T21:00:00'),
    comida('e5', 'Cena con amigos', '2026-10-03T21:00:00'), comida('e6', 'Borrada', '2026-10-03', { activo: false }),
    { ...comida('e7', 'Dentista', '2026-10-03'), tipo_id: 'cita_medica' },
  ],
  platos: [
    { id: 'p1', evento_id: 'e1', nombre: 'Quesos', parte: 'entrante', activo: true },
    { id: 'p2', evento_id: 'e1', nombre: 'Sopa', parte: 'entrante', activo: true },
  ],
};

test('el listado junta las comidas y el cuaderno: lo que viene delante y lo pasado por años', () => {
  const { porVenir, pasadas } = listadoDeCelebraciones(CON_COMIDAS, '2026-12-26');
  assert.deepEqual(porVenir.map((c) => [c.evento.id, c.nombre, c.anio]), [['e2', 'Nochevieja', 2026], ['e3', 'Año Nuevo', 2027]]);
  assert.deepEqual(pasadas.map((g) => g.anio), [2026, 2025]);
  // La cena y sus notas son una fila, y dos cenas del mismo nombre, dos.
  assert.deepEqual(pasadas[0].entradas.map((c) => [c.nombre, c.evento?.id || null]), [
    ['Nochebuena', 'e1'], ['Navidad', null], ['Cena con amigos 3/10', 'e5'], ['Cena con amigos', 'e4'],
  ]);
  assert.deepEqual(pasadas[0].entradas.map((c) => faltaValorar(c.ficha)), [false, true, true, true]);
});

test('una comida pasa al acabar su día, no antes', () => {
  assert.equal(listadoDeCelebraciones(CON_COMIDAS, '2026-12-31').porVenir[0].evento.id, 'e2');
  assert.equal(listadoDeCelebraciones(CON_COMIDAS, '2027-01-01').porVenir[0].evento.id, 'e3');
});

test('valorar corrige la nota que ya había de un plato y solo escribe lo tocado', () => {
  let n = 0;
  const con = (campos) => cambiosDeComoFue(CON_COMIDAS, { nombre: 'Nochebuena', anio: 2026, eventoId: 'e1', autorId: 'yo', nuevoId: () => `n${n += 1}`, ...campos });
  assert.deepEqual(con({}), []);
  assert.deepEqual(con({ platos: { p1: { verbo: 'repetir', detalle: '' } } }), []);
  assert.deepEqual(con({ platos: { p1: { verbo: 'cambiar', detalle: ' menos ' } } }), [{ tipo: 'nota_celebracion', id: '1', campos: { verbo: 'cambiar', detalle: 'menos' } }]);
  assert.deepEqual(con({ platos: { p1: { verbo: null } } }), [{ tipo: 'nota_celebracion', id: '1', campos: { activo: 0 } }]);
  const [sopa] = con({ platos: { p2: { verbo: 'quitar', detalle: '' } } });
  assert.equal(sopa.campos.celebracion_id, 'a');
  assert.deepEqual([sopa.campos.verbo, sopa.campos.titulo, sopa.campos.detalle], ['quitar', 'Sopa', null]);
});

test('valorar una comida sin ficha la crea, con sus comentarios sueltos y el texto', () => {
  let n = 0;
  const { nombre, anio } = enElCuaderno(CON_COMIDAS, 'e5');
  const cambios = cambiosDeComoFue(CON_COMIDAS, {
    nombre, anio, eventoId: 'e5', autorId: 'yo', nuevoId: () => `n${n += 1}`, texto: 'Faltaron sillas',
    sueltas: [{ verbo: 'organizar', tema: 'otro', titulo: 'Sillas', detalle: null, duda: { pregunta: '¿?' } }],
  });
  assert.deepEqual(cambios.map((c) => [c.tipo, c.campos.nombre || c.campos.titulo]), [['celebracion', 'Cena con amigos 3/10'], ['nota_celebracion', 'Sillas']]);
  assert.equal(cambios[1].campos.celebracion_id, cambios[0].id);
  assert.equal('duda' in cambios[1].campos, false);
  // Y con ella guardada, la comida la encuentra.
  const despues = { ...CON_COMIDAS, celebraciones: [...DATOS.celebraciones, { id: cambios[0].id, ...cambios[0].campos }] };
  assert.equal(enElCuaderno(despues, 'e5').ficha.id, cambios[0].id);
  assert.equal(enElCuaderno(despues, 'e4').ficha, null);
});
