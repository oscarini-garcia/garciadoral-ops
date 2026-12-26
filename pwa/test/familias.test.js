/**
 * Las familias de Gente (specs/familias.md §2 y §4).
 *
 * Lo que se sujeta: que una lista pegada se entienda, que nadie se duplique
 * al traerla dos veces y que dos personas que se llaman igual no se junten.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import {
  RELACIONES, apellidosDeFamilia, cambiosDelPlan, familiasDe, familiasDePersona, idDeMiembro, interpretarLista, palabraDeRelacion, planDeLista, nombreDeFamilia, porQueNoSeQuita, repartoAlQuitar, gruposDeGente, sinRepetirGente,
} from '../publico/js/familias.js';

const persona = (id, nombre, apellidos = '', campos = {}) => ({ id, nombre, apellidos, circulo: 'amigos', activa: true, ...campos });
let n = 0;
const nuevoId = () => `n${(n += 1)}`;

/** Guarda los cambios como lo haría la instantánea. */
function aplicar(datos, cambios) {
  const lista = { persona: 'personas', familia: 'familias', familia_miembro: 'familia_miembros' };
  const nuevos = structuredClone({ personas: [], familias: [], familia_miembros: [], ...datos });
  for (const { tipo, id, campos } of cambios) {
    const suya = nuevos[lista[tipo]];
    const i = suya.findIndex((f) => f.id === id);
    if (i < 0) suya.push({ id, ...campos }); else suya[i] = { ...suya[i], ...campos };
  }
  return nuevos;
}
const traer = (datos, texto, circulo = 'amigos') => {
  const plan = planDeLista(datos, interpretarLista(texto).familias, circulo);
  return { plan, cambios: cambiosDelPlan(plan, circulo, nuevoId) };
};

test('las relaciones son las mismas en el teléfono y en el Worker', () => {
  const worker = readFileSync(new URL('../../api/src/repositorio.js', import.meta.url), 'utf8');
  const suyas = worker.match(/RELACIONES_DE_FAMILIA = \[([^\]]*)\]/)[1].match(/\w+/g);
  assert.deepEqual(suyas, RELACIONES.map((r) => r.id));
});

test('una línea es una familia, y lo que no se entiende se dice', () => {
  const { familias, dudas } = interpretarLista('Pérez-Soler: Luis Pérez (padre), Marta (madre), Nora (hija), Pau (hijo/a), Kim\n\nesto no\nVidal Roca: Max (primo)');
  assert.deepEqual(familias.map((f) => f.nombre), ['Pérez-Soler']);
  assert.deepEqual(familias[0].miembros.map((m) => [m.nombre, m.apellidos, m.relacion, m.genero]), [
    ['Luis', 'Pérez', 'padre', 'm'], ['Marta', '', 'madre', 'f'],
    // Los hijos sin apellidos toman los de la familia; los adultos, no.
    ['Nora', 'Pérez Soler', 'hijo', 'f'], ['Pau', 'Pérez Soler', 'hijo', null], ['Kim', '', 'otro', null],
  ]);
  assert.deepEqual(dudas, ['esto no', 'Max (primo)', 'Vidal Roca: Max (primo)']);
});

test('un nombre compuesto se parte por el apellido de la familia', () => {
  const [{ miembros }] = interpretarLista('Pérez Soler: Juan José Pérez (padre), Eva Ruiz Gil (madre)').familias;
  assert.deepEqual(miembros.map((m) => [m.nombre, m.apellidos]), [['Juan José', 'Pérez'], ['Eva', 'Ruiz Gil']]);
  assert.equal(apellidosDeFamilia('Pérez ? (Luis)'), 'Pérez');
});

test('dos que se llaman igual en dos familias son dos personas', () => {
  const { cambios } = traer({}, 'Pérez Soler: Marc (pareja), Eva (pareja)\nVidal Roca: Marc (pareja)');
  assert.equal(cambios.filter((c) => c.tipo === 'persona').length, 3);
});

test('con apellidos, la misma persona en dos familias es una', () => {
  const { cambios } = traer({}, 'Pérez Soler: Luis Pérez Soler (hijo)\nPérez Ruiz: Luis Pérez Soler (padre)');
  assert.equal(cambios.filter((c) => c.tipo === 'persona').length, 1);
  assert.equal(cambios.filter((c) => c.tipo === 'familia_miembro').length, 2);
  const datos = aplicar({}, cambios);
  const id = datos.personas[0].id;
  // La que encabeza va la primera.
  assert.deepEqual(familiasDePersona(datos, id).map((x) => x.familia.nombre), ['Pérez-Ruiz', 'Pérez-Soler']);
});

test('traer la misma lista dos veces no crea a nadie', () => {
  const texto = 'Pérez-Soler: Luis (pareja), Marta (pareja), Nora (hija)\nVidal Roca: Luis (pareja), Kim (otro)';
  const primera = aplicar({}, traer({}, texto).cambios);
  const segunda = traer(primera, texto).cambios;
  assert.deepEqual(segunda.filter((c) => c.tipo !== 'familia_miembro'), []);
  assert.deepEqual(aplicar(primera, segunda), primera);
});

test('quien ya está con el nombre más corto se propone, y se puede decir que no', () => {
  const datos = { personas: [persona('a', 'Adela'), persona('b', 'Blai', 'Roca'), persona('c', 'Carla', 'Gil', { circulo: 'extendida' })] };
  const { plan, cambios } = traer(datos, 'Vidal Roca: Adela Vidal (madre), Blai Roca (padre), Carla Gil Mas (otro)');
  assert.deepEqual(plan[0].miembros.map(({ hueco }) => [hueco.persona?.id || null, Boolean(hueco.parecida)]), [['a', true], ['b', false], [null, false]]);
  // La ficha que ya existe no se toca.
  assert.deepEqual(cambios.filter((c) => c.tipo === 'persona').map((c) => c.campos.nombre), ['Carla']);
  Object.assign(plan[0].miembros[0].hueco, { persona: null, parecida: false });
  assert.equal(cambiosDelPlan(plan, 'amigos', nuevoId).filter((c) => c.tipo === 'persona').length, 2);
});

test('padre e hijo con el mismo nombre no se confunden', () => {
  const datos = { personas: [persona('p', 'Pedro', 'Vidal')] };
  const { plan } = traer(datos, 'Vidal Roca: Pedro Vidal (padre), Pedro Vidal Roca (hijo)');
  assert.deepEqual(plan[0].miembros.map(({ hueco }) => hueco.persona?.id || null), ['p', null]);
});

test('quien ya no está no sale, y el género solo se dice si consta', () => {
  const datos = {
    personas: [persona('a', 'Ada', '', { genero: 'f' }), persona('b', 'Bru', '', { activa: false }), persona('c', 'Cris')],
    familias: [{ id: 'f', nombre: 'Una', circulo: 'amigos', activo: true }, { id: 'g', nombre: 'Otra', activo: 0 }],
    familia_miembros: ['a', 'b', 'c'].map((p) => ({ id: idDeMiembro('f', p), familia_id: 'f', persona_id: p, relacion: 'hijo', activo: true })),
  };
  const [una, ...resto] = familiasDe(datos);
  assert.equal(resto.length, 0);
  assert.deepEqual(una.miembros.map((m) => palabraDeRelacion(m.relacion, m.persona)), ['hija', 'hijo/a']);
});

test('dos apellidos se escriben con guion, y lo demás se deja', () => {
  for (const [escrito, queda] of [
    [' Pérez  Soler ', 'Pérez-Soler'], ['Pérez-Soler', 'Pérez-Soler'], ['Pérez', 'Pérez'],
    ['De Miguel', 'De Miguel'], ['Mas (Pol)', 'Mas (Pol)'], ['Vidal ?', 'Vidal ?'], ['De la Roca Gil', 'De la Roca Gil'],
  ]) assert.equal(nombreDeFamilia(escrito), queda);
});

test('al quitar una familia con su gente se queda quien está en otra o tiene algo apuntado', () => {
  const datos = aplicar({}, traer({}, 'Pérez-Soler: Luis (pareja), Marta (pareja), Nora Pérez Soler (hija), Kim (otro)\nVidal-Pérez: Nora Pérez Soler (madre)').cambios);
  const id = (nombre) => datos.personas.find((p) => p.nombre === nombre).id;
  datos.ideas = [{ id: 'i', orientaciones: [{ persona_id: id('Marta') }] }];
  datos.eventos = [{ id: 'e', activo: 0, participantes: [{ persona_id: id('Luis') }] }];
  const una = familiasDe(datos).find((f) => f.nombre === 'Pérez-Soler');
  const { seVan, seQuedan } = repartoAlQuitar(datos, una);
  assert.deepEqual(seVan.map((p) => p.nombre).sort(), ['Kim', 'Luis']);
  assert.deepEqual(seQuedan.map((x) => [x.persona.nombre, x.porque]).sort(), [['Marta', 'tiene ideas apuntadas'], ['Nora', 'está en otra familia']]);
  assert.equal(porQueNoSeQuita(datos, { id: 'x', circulo: 'familia' }), 'es de casa');
  assert.equal(porQueNoSeQuita(datos, { id: 'x', tiene_cuenta: 1 }), 'tiene cuenta');
});

test('para elegir gente salen todos una vez: casa, familias y quien no está en ninguna', () => {
  const datos = {
    personas: [persona('a', 'Ada', '', { circulo: 'amigos' }), persona('b', 'Bru', '', { circulo: 'amigos' }), persona('c', 'Cris', '', { circulo: 'familia' }), persona('d', 'Dan', '', { activa: false })],
    familias: [{ id: 'f', nombre: 'Una', circulo: 'amigos', activo: true }, { id: 'v', nombre: 'Vacía', circulo: 'amigos', activo: true }],
    familia_miembros: [{ id: idDeMiembro('f', 'a'), familia_id: 'f', persona_id: 'a', relacion: 'madre', activo: true }],
  };
  assert.deepEqual(gruposDeGente(datos).map((g) => [g.nombre, g.personas.map((p) => p.nombre)]),
    [['En casa', ['Cris']], ['Una', ['Ada']], ['Amigos, sin agrupar', ['Bru']]]);
});

test('para elegir quién trae un plato, cada persona sale en una sola familia', () => {
  const miembro = (f, p, relacion) => ({ id: idDeMiembro(f, p), familia_id: f, persona_id: p, relacion, activo: true });
  const datos = {
    personas: [persona('ada', 'Ada'), persona('bru', 'Bru'), persona('cris', 'Cris'), persona('dani', 'Dani')],
    familias: [['a', 'Abuelos'], ['h', 'Hermanas'], ['z', 'Zeta']].map(([id, nombre]) => ({ id, nombre, circulo: 'amigos', activo: true })),
    familia_miembros: [
      miembro('a', 'ada', 'madre'), miembro('a', 'bru', 'hijo'), miembro('a', 'cris', 'hijo'),
      miembro('h', 'bru', 'hijo'), miembro('h', 'cris', 'hijo'),
      miembro('z', 'bru', 'madre'), miembro('z', 'dani', 'hijo'),
    ],
  };
  const nombres = (grupos) => grupos.map((g) => [g.nombre, g.personas.map((p) => p.id)]);
  const grupos = gruposDeGente(datos);
  // Bru, donde es madre; Cris, en la primera; y «Hermanas» sigue, sin nadie propio.
  assert.deepEqual(nombres(sinRepetirGente(grupos)), [['Abuelos', ['ada', 'cris']], ['Hermanas', []], ['Zeta', ['bru', 'dani']]]);
  // Si la búsqueda deja solo una de sus familias, sale en esa.
  assert.deepEqual(nombres(sinRepetirGente(grupos.filter((g) => g.id === 'h'))), [['Hermanas', ['bru', 'cris']]]);
});
