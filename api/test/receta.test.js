/**
 * La receta escrita de un plato: el material y la lectura de la respuesta
 * (specs/propuesta-recurrentes-y-recetas.html, C1).
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { componerMaterialDeBorrador, componerMaterialDeReceta, interpretarConversa, interpretarReceta } from '../src/redaccion.js';

test('lee ingredientes, pasos y tiempo', () => {
  const texto = [
    'INGREDIENTES',
    '- 1 calabaza mediana',
    '- 600 g de pavo',
    'PASOS',
    '1. Cocer la calabaza.',
    '2) Triturar.',
    'TIEMPO: 35 minutos',
  ].join('\n');
  assert.deepEqual(interpretarReceta(texto), {
    ingredientes: ['1 calabaza mediana', '600 g de pavo'],
    pasos: ['Cocer la calabaza.', 'Triturar.'],
    tiempo: 35,
  });
});

test('una respuesta sin los dos bloques no es una receta', () => {
  assert.deepEqual(interpretarReceta('No puedo ayudarte con eso.'), { ingredientes: [], pasos: [], tiempo: null });
  assert.deepEqual(interpretarReceta('INGREDIENTES\n- sal'), { ingredientes: [], pasos: [], tiempo: null });
});

test('el material lleva el plato, la casa y cuántos son, y solo para quien tiene cenas', () => {
  const instantanea = {
    cenas: [],
    recetas: [{ id: 'r1', nombre: 'Crema de calabaza', nota: 'Ligera', activo: true }],
    cenas_casa: { cocina: 'Thermomix', dieta: 'Poca grasa' },
    personas: [{ id: 'a', circulo: 'familia' }, { id: 'b', circulo: 'familia' }, { id: 'c', circulo: 'extendida' }],
  };
  const { lineas } = componerMaterialDeReceta(instantanea, 'r1');
  assert.ok(lineas.includes('El plato: Crema de calabaza'));
  assert.ok(lineas.includes('Con qué cocinan: Thermomix'));
  assert.ok(lineas.includes('Son 2 en casa.'));
  assert.deepEqual(componerMaterialDeReceta({ ...instantanea, cenas: undefined }, 'r1').lineas, []);
  assert.deepEqual(componerMaterialDeReceta(instantanea, 'otra').lineas, []);
});

test('la receta que se está escribiendo viaja como está, y sin la dieta de casa si es de invitados', () => {
  const instantanea = {
    cenas: [], cenas_casa: { cocina: 'Horno', dieta: 'Poca grasa' },
    personas: [{ id: 'a', circulo: 'familia' }, { id: 'b', circulo: 'familia' }],
  };
  const de = (borrador) => componerMaterialDeBorrador(instantanea, borrador).lineas;
  const invitados = de({ nombre: ' Ensalada ', raciones: '20', para_invitados: true, orientacion: 'sin queso' });
  assert.ok(invitados.includes('El plato: Ensalada'));
  assert.ok(invitados.includes('Las cantidades, para 20 personas.'));
  assert.ok(invitados.includes('Cómo la quieren: sin queso'));
  assert.ok(!invitados.some((l) => l.includes('Poca grasa')));
  const diario = de({ nombre: 'Ensalada' });
  assert.ok(diario.includes('Qué dieta siguen: Poca grasa'));
  assert.ok(diario.includes('Las cantidades, para 2 personas.'));
  assert.deepEqual(de({ nombre: '  ' }), []);
  assert.deepEqual(componerMaterialDeBorrador({ ...instantanea, cenas: undefined }, { nombre: 'Ensalada' }).lineas, []);
});

test('sobre algo ya escrito se dice qué hacer: cambiarlo, dar otra versión o completarlo', () => {
  const ultima = (borrador) => componerMaterialDeBorrador({ cenas: [] }, { nombre: 'Sopa', ingredientes: '1 puerro', ...borrador }).lineas.at(-1);
  assert.match(ultima({ orientacion: 'sin puerro', otra: true }), /^Cambia lo escrito/);
  assert.match(ultima({ otra: true }), /escribe otra distinta/);
  assert.match(ultima({}), /respétalo/);
});

test('un cambio trae también el nombre, cómo se cocina, para cuántos y las etiquetas', () => {
  assert.deepEqual(interpretarReceta([
    'NOMBRE: Lubina a la plancha', '**COCINA:** Plancha', 'PARA: 8', 'TIEMPO: 15 minutos', 'ETIQUETAS: ligera, pescado',
    'INGREDIENTES', '- 1.5 kg de lubina', '- Para la salsa: 1 limón',
    'PASOS', '1. Preparación: secar la lubina.', `2. ${'Largo '.repeat(80).trim()}.`,
  ].join('\n')), {
    ingredientes: ['1.5 kg de lubina', 'Para la salsa: 1 limón'],
    pasos: ['Preparación: secar la lubina.', `${'Largo '.repeat(80).trim()}.`],
    tiempo: 15, nombre: 'Lubina a la plancha', como: 'Plancha', raciones: 8, etiquetas: 'ligera, pescado',
  });
  assert.deepEqual(interpretarReceta('INGREDIENTES\n1.5 kg de patatas\nPASOS\nCocer.').ingredientes, ['1.5 kg de patatas']);
});

test('ajustar dice de cuántos a cuántos', () => {
  const { lineas } = componerMaterialDeBorrador({ cenas: [] }, {
    nombre: 'Sopa', ingredientes: '4 puerros', raciones: '20', ajustar_desde: 8,
  });
  assert.match(lineas.at(-1), /son para 8 personas: pásalas todas a 20/);
});

test('al conversar viajan el menú, el día, lo hablado y si los pasos son para otros', () => {
  const { lineas } = componerMaterialDeBorrador({ cenas: [] }, {
    nombre: 'Gratinado', conversa: true, dia: '2026-12-31', raciones: '20', pasos_para: 40,
    ingredientes: '2,5 kg de patata', pasos: 'Hornear.', nota: 'Una.\n\nDos.', cuando: 'La víspera',
    menu: { cantidad: '5 kg de patata, 2 fuentes', nota: '' }, orientacion: 'más queso',
    hablado: [{ pide: 'Sin nata', dice: 'Quito la nata.' }, { pide: '' }, { pide: 'Más corta' }],
  });
  for (const linea of [
    'La comida es el Jueves 31 de Diciembre.', 'Lo que dice el menú de cuánto se hace: 5 kg de patata, 2 fuentes',
    'La nota del menú: nada todavía', 'La nota de la receta: Una. ¶ Dos.', 'Cuándo se hace: La víspera',
    'Pidió: Sin nata', 'Contestaste: Quito la nata.', 'Pidió: Más corta', 'Lo que pide ahora: más queso',
  ]) assert.ok(lineas.some((l) => l.toLowerCase() === linea.toLowerCase()), linea);
  assert.ok(lineas.some((l) => /pasos se escribieron para 40/.test(l)));
  assert.match(lineas.at(-1), /^Cambia lo escrito/);
});

test('la conversación trae qué ha cambiado y el resumen del menú, o una pregunta', () => {
  const receta = interpretarConversa([
    '**DICE:** Quito la nata y subo la leche a 2,25 l.', 'NOMBRE: Gratinado', 'PARA: 20', 'TIEMPO: 90 minutos',
    'CUÁNDO: «Hornear la víspera»', 'MENÚ: 2,5 kg de patata, 1 fuente', 'NOTA MENÚ: Hornear la víspera ¶ La trae Ana', 'NOTA RECETA: -',
    'INGREDIENTES', '- 2,5 kg de patata', 'PASOS', '1. Hornear.', '2. Dice: esperar.',
  ].join('\n'));
  assert.deepEqual(receta, {
    ingredientes: ['2,5 kg de patata'], pasos: ['Hornear.', 'Dice: esperar.'], tiempo: 90, nombre: 'Gratinado', raciones: 20,
    dice: 'Quito la nata y subo la leche a 2,25 l.', cuando: 'Hornear la víspera', menu_cantidad: '2,5 kg de patata, 1 fuente',
    menu_nota: 'Hornear la víspera\nLa trae Ana', nota: '',
  });
  assert.deepEqual(interpretarConversa('PREGUNTA: ¿Más corta o con menos cosas?\nOPCIONES: Más corta | Menos cosas'), {
    ingredientes: [], pasos: [], tiempo: null, pregunta: '¿Más corta o con menos cosas?', opciones: ['Más corta', 'Menos cosas'],
  });
  assert.deepEqual(interpretarConversa('RESPUESTA: Sí: salen 240 g por persona.'), {
    ingredientes: [], pasos: [], tiempo: null, pregunta: 'Sí: salen 240 g por persona.', opciones: [],
  });
  assert.deepEqual(interpretarConversa('DICE: No puedo.').ingredientes, []);
});
