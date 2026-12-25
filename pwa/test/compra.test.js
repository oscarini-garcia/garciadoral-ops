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
  esBasico, necesidades, numeroDeLaCesta, comidasConCompra, partirArticulo, porPlato, quienLoTrae, repasar, seccionDe,
  textoParaCompartir,
} from '../publico/js/compra-reglas.js';
import {
  alAceptarElRepaso, alAnadir, alMarcar, alMover, alQuitarLoComprado, componerRepaso, platosSinIngredientes,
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
