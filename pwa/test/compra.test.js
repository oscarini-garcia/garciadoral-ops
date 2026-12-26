/**
 * Las reglas de la compra (specs/compra-y-comidas-con-invitados.md §11).
 *
 * Lo que se sujeta: que las cuentas salgan —sumar, escalar, no mezclar clases de
 * unidad—, que un segundo repaso no toque lo escrito a mano ni lo comprado, qué
 * cuenta en el número de la cesta, y que las reglas del teléfono y las del Worker
 * sean el mismo fichero.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import {
  acompanantesDe, aniosEn, edadEn, edadesDelPlato, paraDeEdades, edadesDe, racionesDeLaComida, repasoPorPlato, textoDeEdades, esBasico, necesidades, numeroDeLaCesta, paraDelPlato, seCompra, comidasConCompra, partirArticulo, porPlato, quienLoTrae, repasar, seccionDe,
  textoParaCompartir,
} from '../publico/js/compra-reglas.js';
import {
  alAceptarElRepaso, alAnadir, alMarcar, alMover, alQuitarLoComprado, compraAntigua, componerRepaso, huellaDeCompra, platosSinIngredientes,
  cuentaDeComensales, participantesCon, sinNombreAhora,
} from '../publico/js/compra.js';

const HOY = '2026-12-23';
const ing = (nombre, cantidad = null, unidad = null, seccion = 'despensa') => ({ nombre, cantidad, unidad, seccion });
const art = (id, nombre, campos = {}) => ({ id, nombre, evento_id: null, cantidad: null, unidad: null, seccion: 'otros', platos: [], origen: 'mano', activo: 1, ...campos });
const cena = (id, dia, campos = {}) => ({ id, titulo: id, tipo_id: 'comida', inicio: `${dia}T21:00:00`, origen: 'manual', activo: 1, extra: { comensales: 8 }, ...campos });
const plato = (id, nombre, campos = {}) => ({ id, evento_id: 'ev', nombre, parte: 'principal', orden: 0, activo: 1, ...campos });

/** Aplica los cambios como lo hace la instantánea del teléfono. */
function aplicar(datos, cambios) {
  const listas = { compra: 'compras', plato: 'platos', receta: 'recetas' };
  for (const { tipo, id, campos } of cambios) {
    const lista = datos[listas[tipo]];
    const fila = lista.find((f) => f.id === id);
    if (fila) Object.assign(fila, campos); else lista.push({ id, ...campos });
  }
  return datos;
}

test('las reglas son el mismo fichero en el teléfono y en el Worker', () => {
  const leer = (camino) => readFileSync(new URL(camino, import.meta.url), 'utf8');
  assert.equal(leer('../publico/js/compra-reglas.js'), leer('../../api/src/compra-reglas.js'));
});

test('lo escrito de un tirón se parte, y la sección y lo básico se deducen', () => {
  assert.deepEqual(partirArticulo('2 kg de patatas'), { nombre: 'patatas', cantidad: 2, unidad: 'kg' });
  assert.equal(partirArticulo('Papel de cocina').nombre, 'Papel de cocina');
  assert.equal(seccionDe('Leche entera'), 'lacteos');
  assert.ok(esBasico('Aceite de oliva') && esBasico('Sal') && !esBasico('Salmón'));
});

test('se suma lo que coincide en nombre y clase, ajustado a los comensales; lo demás va aparte', () => {
  const lineas = necesidades([
    { id: 'a', raciones: 4, ingredientes: [ing('Patatas', 200, 'g'), ing('Limones', 2, 'ud')] },
    { id: 'b', raciones: 8, ingredientes: [ing('patata', 0.3, 'kg'), ing('Limón', 50, 'ml')] },
  ], 8);
  const patatas = lineas.find((l) => l.nombre === 'Patatas');
  assert.deepEqual([patatas.cantidad, patatas.unidad, patatas.platos], [700, 'g', ['a', 'b']]);
  assert.deepEqual(lineas.filter((l) => /lim/i.test(l.nombre)).map((l) => [l.cantidad, l.unidad]), [[4, 'ud'], [50, 'ml']]);
});

test('repasar otra vez propone solo la diferencia, y no toca lo comprado ni lo escrito a mano', () => {
  const hacen = necesidades([{ id: 'a', raciones: 8, ingredientes: [ing('Patatas', 2, 'kg'), ing('Vino', 3, 'botella'), ing('Arroz', 1, 'kg')] }], 8);
  const { anadir, cambiar, sobran } = repasar(hacen, [
    art('1', 'Patatas', { cantidad: 1.5, unidad: 'kg', comprado_en: 'x', origen: 'propuesta' }),
    art('2', 'Vino', { cantidad: 1, unidad: 'botella' }),
    art('3', 'Arroz', { cantidad: 500, unidad: 'g', origen: 'propuesta' }),
    art('4', 'Azafrán', { origen: 'propuesta' }), art('5', 'Hielo'),
  ]);
  assert.deepEqual(anadir.map((l) => [l.nombre, l.cantidad, l.unidad]), [['Patatas', 500, 'g']]);
  assert.deepEqual(cambiar.map((c) => [c.articulo.id, c.cantidad, c.unidad]), [['3', 1, 'kg']]);
  assert.deepEqual(sobran.map((a) => a.id), ['4']);
});

test('el número cuenta General y las comidas de hoy a siete días; la cesta enseña todas las que vienen', () => {
  const datos = {
    eventos: [cena('hoy', HOY), cena('a7', '2026-12-30'), cena('a8', '2026-12-31'), cena('ayer', '2026-12-22'), cena('fuera', '2026-12-24', { activo: 0 })],
    compras: [art('g', 'Leche'), art('gc', 'Pan', { comprado_en: 'x' }),
      ...['hoy', 'a7', 'a8', 'ayer', 'fuera'].map((id) => art(`c-${id}`, 'Vino', { evento_id: id }))],
  };
  assert.equal(numeroDeLaCesta(datos, HOY), 3);
  assert.deepEqual(comidasConCompra(datos, HOY).map((e) => e.id), ['hoy', 'a7', 'a8']);
  assert.equal(numeroDeLaCesta({ compras: [], eventos: [] }, HOY), 0);
});

test('añadir en General: lo pendiente no se repite y lo comprado vuelve', () => {
  const datos = { eventos: [], compras: [art('1', 'Leche'), art('2', 'Huevos', { comprado_en: 'x' })] };
  assert.deepEqual(alAnadir(datos, 'leche', { yo: 'p' }), { id: '1', cambio: null, yaEstaba: true });
  assert.equal(alAnadir(datos, '6 huevos', { yo: 'p' }).cambio.campos.comprado_en, null);
  const nuevo = alAnadir(datos, '2 kg de patatas', { eventoId: 'ev', yo: 'p' }).cambio.campos;
  assert.deepEqual([nuevo.nombre, nuevo.cantidad, nuevo.unidad, nuevo.seccion, nuevo.evento_id], ['Patatas', 2, 'kg', 'frutas', 'ev']);
  assert.equal(alAnadir(datos, '   ', { yo: 'p' }), null);
  assert.deepEqual(alQuitarLoComprado(datos).map((c) => c.id), ['2']);
  assert.equal(alMarcar(datos.compras[1], 'p').campos.comprado_en, null);
});

test('lo de varios platos sale bajo cada uno, y lo que se comparte es solo lo que falta', () => {
  const articulos = [art('1', 'Aceite', { platos: ['a', 'b'] }), art('2', 'Pan', { comprado_en: 'x', platos: ['a'] }), art('3', 'Hielo')];
  const grupos = porPlato(articulos, [plato('a', 'Uno'), plato('b', 'Dos')]);
  assert.deepEqual(grupos.map((g) => [g.nombre, g.articulos.map((a) => a.id)]), [['Uno', ['1', '2']], ['Dos', ['1']], ['Para toda la comida', ['3']]]);
  assert.doesNotMatch(textoParaCompartir('Cena', articulos), /Pan/);
});

test('quién trae un plato se dice por su nombre de ahora, y el escrito queda de reserva', () => {
  const datos = {
    personas: [{ id: 'a', nombre: 'Marta', apellidos: 'Gil' }, { id: 'b', nombre: 'Luis', apodo: 'Lucho' }, { id: 'c', nombre: 'Marta', apellidos: 'Vega', activa: 0 }],
    familias: [{ id: 'f', nombre: 'Los Gil', activo: 1 }],
  };
  const dice = (lo_traen, lo_trae = null) => quienLoTrae(datos, { lo_traen, lo_trae });
  assert.equal(dice(['a']), 'Lo trae Marta');
  assert.equal(dice(['a', 'b', 'casa']), 'Lo traen Marta, Lucho y la casa');
  assert.equal(dice(['familia:f']), 'Lo traen los Gil');
  assert.equal(dice(['casa']), 'Lo pone la casa');
  assert.equal(dice(['c'], 'Marta Vega'), 'Lo trae Marta Vega', 'quien ya no está en Gente');
  assert.equal(dice(null, 'Las primas'), 'Lo trae Las primas');
  assert.equal(dice(null), null);
});

test('aceptar el repaso guarda la receta para invitados, y un segundo repaso ya no propone nada', () => {
  const datos = {
    eventos: [cena('ev', '2026-12-26')], compras: [], recetas: [{ id: 'r', nombre: 'Croquetas', activo: 1 }],
    platos: [plato('p1', 'Cordero asado'), plato('p2', 'Jamón'), plato('p3', 'Croquetas'), plato('p4', 'Tarta', { lo_trae: 'Laura' })],
  };
  const [evento] = datos.eventos;
  assert.deepEqual(platosSinIngredientes(datos, 'ev').map((p) => p.id), ['p1', 'p2', 'p3']);
  const propuestos = new Map([
    ['p1', [ing('Cordero', 3, 'kg', 'carne'), ing('Sal')]], ['p2', [ing('Jamón', 400, 'g', 'carne')]], ['p3', [ing('Harina', 200, 'g'), ing('Leche', 1, 'l')]],
  ]);
  const repaso = componerRepaso(datos, evento, propuestos);
  assert.equal(repaso.lineas.find((l) => l.nombre === 'Sal').marcada, false);
  const lineas = repaso.lineas.filter((l) => l.marcada).map((l) => (l.nombre === 'Leche' ? { ...l, cantidad: 2, corregida: true } : l));
  aplicar(datos, alAceptarElRepaso(datos, evento, { propuestos, lineas, yo: 'p' }));

  const nueva = datos.recetas.find((r) => r.nombre === 'Cordero asado');
  assert.deepEqual([nueva.para_invitados, nueva.raciones, datos.platos[0].receta_id], [1, 8, nueva.id]);
  assert.equal(datos.recetas.some((r) => r.nombre === 'Jamón'), false);
  assert.equal(datos.platos[1].ingredientes_datos.length, 1);
  assert.equal(datos.recetas[0].para_invitados, undefined, 'una receta de diario sigue siendo de diario');
  assert.equal(datos.compras.find((c) => c.nombre === 'Leche').origen, 'mano');
  assert.equal(datos.compras.length, 4);

  const otra = componerRepaso(datos, evento);
  assert.deepEqual(otra.lineas.map((l) => l.nombre), ['Sal']);
  assert.deepEqual([otra.sobran, otra.sinDatos], [[], []]);

  // Son diez y no hay croquetas: crece lo propuesto, no lo corregido, y sobra lo suyo.
  datos.platos[2].activo = 0;
  const mas = componerRepaso(datos, { ...evento, extra: { comensales: 10 } });
  assert.deepEqual(mas.lineas.filter((l) => l.marcada).map((l) => [l.nombre, l.cantidad, l.unidad]), [['Cordero', 3.75, 'kg'], ['Jamón', 500, 'g']]);
  assert.deepEqual(mas.sobran.map((a) => a.nombre), ['Harina']);
});

test('sin ingredientes de un plato, no se dice que sobre lo suyo; y los platos se mueven dentro de su parte', () => {
  const datos = {
    eventos: [cena('ev', '2026-12-26')], recetas: [], platos: [plato('a', 'Uno', { orden: 0 }), plato('b', 'Dos', { orden: 1 })],
    compras: [art('1', 'Arroz', { evento_id: 'ev', origen: 'propuesta', platos: ['a'] })],
  };
  const { sobran, sinDatos } = componerRepaso(datos, datos.eventos[0]);
  assert.deepEqual([sobran.length, sinDatos.length], [0, 2]);
  assert.deepEqual(alMover(datos, datos.platos[1], true).map((c) => [c.id, c.campos.orden]), [['b', 0], ['a', 1]]);
  assert.deepEqual(alMover(datos, datos.platos[0], true), []);
});

test('«Con invitados» enseña la comida que viene aunque no tenga compra', async () => {
  const { comidasDeLaCesta } = await import('../publico/js/compra-reglas.js');
  const evento = (id, inicio, tipo_id = 'comida') => ({ id, inicio, tipo_id, activo: 1 });
  const datos = {
    eventos: [evento('c', '2026-12-30T21:00:00'), evento('a', '2026-12-24'), evento('pasada', '2026-12-01'), evento('otro', '2026-12-28', 'otro')],
    compra: [],
  };
  assert.deepEqual(comidasDeLaCesta(datos, '2026-12-23').map((e) => e.id), ['a', 'c']);
});

test('poner nombre a los comensales gasta los que venían sin él, y quien ya estaba conserva su papel', () => {
  assert.equal(sinNombreAhora(8, 0, 3), 5);
  assert.equal(sinNombreAhora(8, 0, 10), 0);
  assert.equal(sinNombreAhora(2, 36, 35), 2);
  assert.equal(cuentaDeComensales(36, 2), '38 comensales · 36 con nombre y 2 sin él');
  assert.equal(cuentaDeComensales(1, 0), '1 comensal');
  assert.deepEqual(
    participantesCon([{ persona_id: 'a', rol: 'protagonista' }, { persona_id: 'b', rol: 'asistente' }], new Set(['a', 'c'])),
    [{ persona_id: 'a', rol: 'protagonista' }, { persona_id: 'c', rol: 'asistente' }],
  );
});

test('entra en la compra lo que no trae nadie y lo que trae alguien de casa; lo elegido manda', () => {
  const datos = {
    personas: [{ id: 'yo', circulo: 'familia' }, { id: 'ella', circulo: 'familia' }, { id: 'tia', circulo: 'extendida' }],
    familia_miembros: [
      { familia_id: 'nuestra', persona_id: 'yo' }, { familia_id: 'nuestra', persona_id: 'ella' },
      { familia_id: 'suya', persona_id: 'tia' }, { familia_id: 'suya', persona_id: 'yo' },
    ],
  };
  const entra = (campos) => seCompra(datos, campos);
  assert.ok(entra({}));
  assert.ok(entra({ lo_trae: 'Yo', lo_traen: ['yo'] }) && entra({ lo_trae: 'Yo y la tía', lo_traen: ['tia', 'yo'] }));
  assert.ok(entra({ lo_trae: 'Los nuestros', lo_traen: ['familia:nuestra'] }));
  assert.ok(!entra({ lo_trae: 'La tía', lo_traen: ['tia'] }) && !entra({ lo_trae: 'Los suyos', lo_traen: ['familia:suya'] }));
  assert.ok(!entra({ lo_trae: 'La casa', lo_traen: ['casa'] }) && !entra({ lo_trae: 'Pepa' }));
  assert.ok(entra({ lo_trae: 'La tía', lo_traen: ['tia'], se_compra: 1 }) && !entra({ se_compra: 0 }));
});

test('para cuántos: lo corregido, lo que dice el menú si se puede comparar o los comensales', () => {
  const recetas = [
    { id: 'gratinado', raciones: 40, ingredientes: '5 kg de patatas Monalisa\n1,5 l de leche', ingredientes_datos: [ing('Patatas Monalisa', 5, 'kg'), ing('Leche', 1.5, 'l')] },
    { id: 'gambas', raciones: 8, ingredientes: 'x', ingredientes_datos: [ing('Gambas rojas', 1, 'kg'), ing('Whisky', 60, 'ml')] },
    { id: 'solomillo', raciones: 30, ingredientes: '7,5 kg de solomillo\n100 g de mantequilla' },
    { id: 'lasana', raciones: 6, ingredientes: 'x', ingredientes_datos: [ing('Placas de lasaña', 20, 'ud'), ing('Carne picada', 1, 'kg')] },
  ];
  const para = (nombre, receta_id, cantidad, campos = {}) => paraDelPlato(plato('p', nombre, { receta_id, cantidad, ...campos }), { recetas }, 42);
  assert.equal(para('Gratinado', 'gratinado', '5 kg de patata, 2 fuentes'), 40);
  assert.equal(para('Gambas a la sartén', 'gambas', '4 kg (2 cajas de 2 kg)'), 32);
  assert.equal(para('Solomillo al horno', 'solomillo', '3 de unos 2,5 kg'), 30);
  assert.equal(para('Macarrones', null, '12 raciones'), 12);
  for (const nada of ['3', '2 fuentes', '9 a 10 litros', 'Lo que sobre', null]) assert.equal(para('Lasaña', 'lasana', nada), 42);
  assert.equal(para('Gambas', 'gambas', '4 kg', { para: 20 }), 20);
});

test('las piezas del menú se comparan con las de la receta, escritas antes o después del nombre', () => {
  const recetas = [
    { id: 'solomillo', raciones: 38, ingredientes: 'Solomillos enteros, 3 (unos 2,5 kg cada uno)\nSal, 50 g' },
    { id: 'pierna', raciones: 38, ingredientes: 'Sal fina, 36 g\nPiernas de cordero recental, 2 (sin hueso, de 1,9 kg)\nLimón, 1 (zumo)' },
    { id: 'naranjas', raciones: 6, ingredientes: '- 12 naranjas\n- 1,5 l de agua' },
    { id: 'casa', ingredientes: '1 pollo' },
  ];
  const datos = { recetas, personas: [1, 2, 3, 4].map((n) => ({ id: `c${n}`, circulo: 'familia' })) };
  const para = (nombre, receta_id, cantidad, ...resto) => paraDelPlato(plato('p', nombre, { receta_id, cantidad }), datos, 42, ...resto);
  assert.equal(para('Solomillo al horno', 'solomillo', '3 de unos 2,5 kg'), 38);
  assert.equal(para('Solomillo al horno', 'solomillo', '6 piezas de 2,5 kg'), 76);
  assert.equal(para('Pierna de cordero', 'pierna', '2 piernas'), 38);
  assert.equal(para('Pierna de cordero', 'pierna', '2 piernas', { raciones: 38, ingredientes: [ing('Pierna de cordero', 3.8, 'kg')] }), 38);
  assert.equal(para('Naranjas con canela', 'naranjas', '2 cajas de 3 kg'), 42, 'una caja no es una naranja');
  assert.equal(para('Pollo asado', 'casa', '3 pollos'), 12, 'sin decir para cuántos, la receta es para los de casa');
});

test('lo comprado por piezas sale como dice el menú', () => {
  const evento = cena('ev', '2026-12-31', { extra: { comensales: 42 } });
  const datos = {
    eventos: [evento], personas: [], compras: [],
    platos: [plato('p1', 'Pierna de cordero', { receta_id: 'r', cantidad: '2 piernas' })],
    recetas: [{ id: 'r', nombre: 'Pierna', raciones: 38, ingredientes: 'Piernas de cordero, 2 (sin hueso)\nAgua, 300 ml', activo: 1 }],
  };
  const propuestos = new Map([['p1', [ing('Pierna de cordero', 2, 'ud', 'carne'), ing('Agua', 300, 'ml')]]]);
  const { lineas } = componerRepaso(datos, evento, propuestos);
  assert.deepEqual(lineas.map((l) => [l.cantidad, l.unidad]), [[2, 'ud'], [300, 'ml']]);
  aplicar(datos, alAceptarElRepaso(datos, evento, { propuestos, lineas, yo: 'yo' }));
  assert.equal(datos.recetas[0].raciones, 38);
  assert.deepEqual(datos.recetas[0].ingredientes_datos.map((i) => i.cantidad), [2, 300]);
});

test('la compra respeta la cantidad del menú, y solo la de los platos elegidos', () => {
  const evento = cena('ev', '2026-12-31', { extra: { comensales: 42 } });
  const datos = {
    eventos: [evento], personas: [{ id: 'yo', circulo: 'familia' }], compras: [],
    recetas: [{ id: 'g', nombre: 'Gambas', raciones: 8, ingredientes: 'x', ingredientes_datos: [ing('Gambas', 1, 'kg', 'pescado')] },
      { id: 's', nombre: 'Solomillo', raciones: 42, ingredientes: 'x', ingredientes_datos: [ing('Solomillo', 7, 'kg', 'carne')] }],
    platos: [plato('p1', 'Gambas', { receta_id: 'g', cantidad: '5 kg' }), plato('p2', 'Solomillo', { receta_id: 's', lo_trae: 'Yo', lo_traen: ['yo'] }),
      plato('p3', 'Sopa', { lo_trae: 'Pepa' })],
  };
  const hay = () => componerRepaso(datos, evento).lineas.map((l) => [l.nombre, l.cantidad, l.unidad]);
  assert.deepEqual(hay(), [['Gambas', 5, 'kg'], ['Solomillo', 7, 'kg']]);
  datos.platos[1].para = 21;
  datos.platos[0].se_compra = 0;
  assert.deepEqual(hay(), [['Solomillo', 3.5, 'kg']]);
});

test('una receta escrita para ocho sigue siendo para ocho al calcularla para más', () => {
  const evento = cena('ev', '2026-12-31', { extra: { comensales: 40 } });
  const datos = {
    eventos: [evento], personas: [], compras: [], platos: [plato('p1', 'Gambas', { receta_id: 'g' })],
    recetas: [{ id: 'g', nombre: 'Gambas', raciones: 8, ingredientes: '1 kg de gambas', activo: 1 }],
  };
  // La IA copia las cantidades de la receta; a los comensales las lleva el repaso.
  const propuestos = new Map([['p1', [ing('Gambas', 1, 'kg', 'pescado'), ing('Sal')]]]);
  const { lineas } = componerRepaso(datos, evento, propuestos);
  assert.equal(lineas[0].cantidad, 5);
  aplicar(datos, alAceptarElRepaso(datos, evento, { propuestos, lineas, yo: 'yo' }));
  assert.deepEqual([datos.recetas[0].raciones, datos.recetas[0].ingredientes_datos[0].cantidad, datos.recetas[0].ingredientes], [8, 1, '1 kg de gambas']);
  assert.deepEqual(componerRepaso(datos, evento).lineas, []);
});

test('avisa si el menú, los comensales o lo elegido cambian, y no por lo demás', () => {
  const evento = cena('ev', '2026-12-31');
  const datos = { eventos: [evento], personas: [], compras: [], recetas: [], platos: [plato('p1', 'Pan'), plato('p2', 'Sopa', { lo_trae: 'Pepa' })] };
  assert.ok(!compraAntigua(datos, evento), 'una compra de antes no lleva marca');
  evento.extra.compra_de = huellaDeCompra(datos, evento);
  datos.platos[0].nota = 'De leña';
  datos.platos[1].nombre = 'Sopa de ajo';
  assert.ok(!compraAntigua(datos, evento));
  datos.platos[0].para = 4;
  assert.ok(compraAntigua(datos, evento));
  datos.platos[0].para = null;
  evento.extra.comensales = 9;
  assert.ok(compraAntigua(datos, evento));
});

test('la compra no avisa si el cambio no altera nada de la lista', () => {
  const evento = cena('ev', '2026-12-31');
  const datos = {
    eventos: [evento], personas: [], platos: [plato('p1', 'Asado', { receta_id: 'r' })],
    recetas: [{ id: 'r', nombre: 'Asado', raciones: 8, ingredientes: '2 piernas', ingredientes_datos: [ing('Piernas', 2, 'ud'), ing('Sal', 10, 'g')], activo: 1 }],
    compras: [art('a', 'Piernas', { evento_id: 'ev', cantidad: 2, unidad: 'ud', origen: 'propuesta', platos: ['p1'] })],
  };
  evento.extra.compra_de = huellaDeCompra(datos, evento);
  datos.platos[0].para = 7;
  assert.ok(!compraAntigua(datos, evento), 'siguen siendo 2 piernas, y la sal viene sin marcar');
  datos.platos[0].para = 12;
  assert.ok(compraAntigua(datos, evento), 'ahora son 3');
  datos.platos[0].se_compra = 0;
  assert.ok(compraAntigua(datos, evento), 'ahora sobran');
});

test('Los comensales por edades: lo dicho, lo que dicen las fechas y las raciones que hacen', () => {
  assert.equal(edadEn({ fecha_nacimiento: '2015-01-01' }, '2026-12-31'), 'nino');
  assert.equal(edadEn({ fecha_nacimiento: '2014-12-31' }, '2026-12-31'), 'adolescente');
  assert.equal(edadEn({ fecha_nacimiento: '2009-01-01' }, '2026-12-31'), 'adolescente');
  assert.equal(edadEn({ fecha_nacimiento: '2008-12-31' }, '2026-12-31'), null);
  assert.equal(edadEn({}, '2026-12-31'), null);
  assert.equal(edadEn({ edad: 'nino' }, '2026-12-31'), 'nino', 'sin fecha, lo marcado');
  assert.equal(edadEn({ edad: 'nino', fecha_nacimiento: '1980-01-01' }, '2026-12-31'), 'nino', 'lo marcado manda sobre la fecha');
  assert.equal(edadEn({ edad: 'adulto', fecha_nacimiento: '2020-01-01' }, '2026-12-31'), null);
  assert.equal(aniosEn({ fecha_nacimiento: '2018-12-31' }, '2026-12-30'), 7);
  assert.equal(aniosEn({}, '2026-12-30'), null);
  assert.equal(edadEn({ edad: 'otra' }, '2026-12-31'), null);
  const datos = { personas: [{ id: 'a', fecha_nacimiento: '2020-05-01' }, { id: 'b', edad: 'adolescente' }, { id: 'c', edad: 'nino' }] };
  const comida = (extra) => ({ inicio: '2026-12-31', participantes: [{ persona_id: 'a' }, { persona_id: 'b' }], extra });
  assert.equal(racionesDeLaComida(datos, comida({})), null);
  assert.equal(racionesDeLaComida({ personas: [] }, comida({ comensales: 42 })), 42);
  const todas = edadesDe(datos, comida({ comensales: 10 }));
  assert.deepEqual([todas.adultos, todas.ninos, todas.adolescentes], [8, 1, 1], 'solo cuenta quien viene');
  assert.equal(racionesDeLaComida(datos, comida({ comensales: 10 })), 9.8);
  assert.equal(textoDeEdades(todas), '8 adultos, 1 niño y 1 adolescente');
  assert.equal(edadesDe(datos, comida({ comensales: 1 })).adultos, 0);
  assert.deepEqual(acompanantesDe({ extra: { acompanantes: { f1: 2, f2: 0, f3: 'x' } } }), { f1: 2 });
});

test('Quién come un plato vale mientras «para» sean sus raciones', () => {
  const para_edades = { adultos: 26, adolescentes: 10, ninos: 2 };
  assert.equal(paraDeEdades(para_edades), 38);
  assert.deepEqual(edadesDelPlato({ para: 38, para_edades }), para_edades);
  assert.equal(edadesDelPlato({ para: 20, para_edades }), null, 'cambiado después sin decir quién');
  assert.equal(edadesDelPlato({ para: null, para_edades }), null);
  assert.equal(edadesDelPlato({ para: 38, para_edades: { adultos: 38 } }), null);
  assert.equal(edadesDelPlato({ para: 38 }), null);
});

test('Las raciones ajustan lo que el menú no dice, y no lo que sí', () => {
  const receta = { id: 'r', raciones: 4, ingredientes: '1 kg de patatas' };
  const datos = { recetas: [receta], personas: [] };
  assert.equal(paraDelPlato({ nombre: 'Patatas', receta_id: 'r' }, datos, 20, undefined, 17), 17);
  assert.equal(paraDelPlato({ nombre: 'Patatas', receta_id: 'r', cantidad: '5 kg' }, datos, 20, undefined, 17), 20);
  assert.equal(paraDelPlato({ nombre: 'Patatas', receta_id: 'r', para: 9 }, datos, 20, undefined, 17), 9);
  assert.equal(paraDelPlato({ nombre: 'Sopa', cantidad: '2 ollas' }, datos, 20, undefined, 17), 20);
});

test('El repaso por plato pone cada línea una sola vez', () => {
  const grupos = repasoPorPlato(
    [{ nombre: 'Ajo', platos: ['a', 'b'] }, { nombre: 'Leche', platos: ['b'] }, { nombre: 'Pan', platos: [] }],
    [{ id: 'a', nombre: 'Asado' }, { id: 'b', nombre: 'Gratinado' }],
  );
  assert.deepEqual(grupos.map((g) => [g.nombre, g.lineas.length]), [['Gratinado', 1], ['Para varios platos', 1], ['Para toda la comida', 1]]);
});
