/**
 * La compra y las comidas con invitados, de la petición a la base
 * (specs/compra-y-comidas-con-invitados.md §8, §9 y §11).
 *
 * Contra SQLite de verdad con todas las migraciones, como `mcp.test.js`: lo que
 * se prueba es que quien no ve una comida no recibe ni escribe su compra, que
 * Claude puede llevar la lista entera hablando, y que nada se marca ni se duplica
 * por adivinar.
 */

import test from 'node:test';
import assert from 'node:assert/strict';

import worker from '../src/index.js';
import { emitirSesion } from '../src/portero/sesion.js';
import {
  componerMaterialDeCena, componerMaterialDeIngredientes, interpretarIngredientes,
} from '../src/redaccion.js';
import { baseDeVerdad } from './apoyo/d1.js';

const SECRETO = 'secreto-de-pruebas';
const PERSONAS = [
  { id: 'p-oscar', nombre: 'Óscar', rol: 'administrador', circulo: 'familia', tiene_cuenta: 1 },
  { id: 'p-ana', nombre: 'Ana', rol: 'administrador', circulo: 'familia', tiene_cuenta: 1 },
  { id: 'p-marta', nombre: 'Marta', rol: 'miembro', circulo: 'familia', tiene_cuenta: 1 },
  { id: 'p-tia', nombre: 'Carmen', rol: 'miembro', circulo: 'extendida', tiene_cuenta: 1 },
];

function casa() {
  const db = baseDeVerdad();
  for (const p of PERSONAS) {
    db.sqlite.prepare('INSERT INTO persona (id, nombre, tiene_cuenta, rol, circulo) VALUES (?, ?, ?, ?, ?)')
      .run(p.id, p.nombre, p.tiene_cuenta, p.rol, p.circulo);
  }
  return { SESION_SECRETO: SECRETO, DB: db };
}

async function pedir(env, metodo, camino, { token, cuerpo } = {}) {
  const pendientes = [];
  const respuesta = await worker.fetch(new Request(`https://api.example${camino}`, {
    method: metodo,
    headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}), 'content-type': 'application/json' },
    ...(cuerpo !== undefined ? { body: JSON.stringify(cuerpo) } : {}),
  }), env, { waitUntil: (promesa) => pendientes.push(promesa) });
  await Promise.all(pendientes);
  const texto = await respuesta.text();
  return { estado: respuesta.status, cuerpo: texto ? JSON.parse(texto) : null };
}

const sesionDe = (id) => emitirSesion(SECRETO, PERSONAS.find((p) => p.id === id), 'web');

/** Un lote de cambios como los manda el teléfono. */
async function cambiar(env, quien, ...cambios) {
  const { estado, cuerpo } = await pedir(env, 'POST', '/api/cambios', {
    token: await sesionDe(quien),
    cuerpo: { cambios: cambios.map(([tipo, id, campos]) => ({ tipo, id, campos, actualizado_en: new Date().toISOString() })) },
  });
  assert.equal(estado, 200, JSON.stringify(cuerpo));
  return cuerpo;
}

/** Claude con la cuenta de alguien: una función que llama a una herramienta. */
async function claude(env, quien) {
  const { cuerpo } = await pedir(env, 'POST', '/api/mcp/enlace', { token: await sesionDe(quien) });
  const camino = new URL(cuerpo.enlace.url).pathname;
  return async (nombre, argumentos = {}) => {
    const respuesta = await pedir(env, 'POST', camino, {
      cuerpo: { jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name: nombre, arguments: argumentos } },
    });
    assert.ok(respuesta.cuerpo.result, JSON.stringify(respuesta.cuerpo));
    return { texto: respuesta.cuerpo.result.content[0].text, error: Boolean(respuesta.cuerpo.result.isError) };
  };
}

const refsDe = (texto, tipo) => [...texto.matchAll(new RegExp(`\\[(${tipo}:[\\w-]+)\\]`, 'g'))].map((m) => m[1]);
const hoy = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Madrid' }).format(new Date());
const dentroDe = (dias) => new Date(Date.parse(`${hoy()}T12:00:00Z`) + dias * 86400000).toISOString().slice(0, 10);

const comida = (id, titulo, dias, campos = {}) => ['evento', id, {
  titulo, tipo_id: 'comida', inicio: dentroDe(dias), jornada_completa: 1, origen: 'manual', repeticion: 'ninguna',
  autor_id: 'p-oscar', activo: 1, extra: { comensales: 8 }, ...campos,
}];
const articulo = (id, nombre, campos = {}) => ['compra', id, { nombre, seccion: 'otros', origen: 'mano', autor_id: 'p-oscar', activo: 1, ...campos }];
const plato = (id, eventoId, nombre, campos = {}) => ['plato', id, { evento_id: eventoId, nombre, parte: 'principal', orden: 0, autor_id: 'p-oscar', activo: 1, ...campos }];

// ------------------------------------------------------------ Quién lo ve --

test('la compra llega a los de casa con su forma, y fuera ni se recibe ni se escribe', async () => {
  const env = casa();
  const { resultados, instantanea } = await cambiar(env, 'p-oscar',
    comida('ev-1', 'Comida con los Ruiz', 3), plato('pl-1', 'ev-1', 'Paella'),
    articulo('c-1', 'Leche'), articulo('c-2', 'Arroz', { evento_id: 'ev-1', cantidad: 800, unidad: 'g', seccion: 'despensa', platos: ['pl-1'] }));
  assert.ok(resultados.every((r) => r.aplicado), JSON.stringify(resultados));
  assert.equal(instantanea.tipos_evento.find((t) => t.id === 'comida').nombre, 'Comida o cena');
  assert.deepEqual(instantanea.compras.find((c) => c.id === 'c-2').platos, ['pl-1']);
  assert.equal(instantanea.eventos.find((e) => e.id === 'ev-1').extra.comensales, 8);

  const fuera = await cambiar(env, 'p-tia', articulo('c-3', 'Pan'), ['compra', 'c-1', { comprado_en: 'ya' }]);
  assert.ok(fuera.resultados.every((r) => !r.aplicado && /vive en casa/.test(r.motivo)));
  assert.equal(fuera.instantanea.compras, undefined);
  assert.equal(fuera.instantanea.platos, undefined);
});

test('una comida reservada no enseña su menú ni su compra a quien no la ve, y tampoco le deja escribir', async () => {
  const env = casa();
  env.DB.sqlite.prepare("INSERT INTO categoria (id, nombre, regla, orden, activa) VALUES ('cat-x', 'Sorpresas', 'privada', 9, 1)").run();
  await cambiar(env, 'p-oscar', comida('ev-s', 'Cena sorpresa', 2, { categoria_id: 'cat-x' }),
    plato('pl-s', 'ev-s', 'Tarta'), articulo('c-s', 'Velas', { evento_id: 'ev-s' }), articulo('c-g', 'Leche'));

  const { resultados, instantanea } = await cambiar(env, 'p-marta',
    ['compra', 'c-s', { comprado_en: new Date().toISOString() }],
    articulo('c-n', 'Globos', { evento_id: 'ev-s' }),
    ['compra', 'c-g', { evento_id: 'ev-s' }],
    ['plato', 'pl-s', { nombre: 'Otra' }]);
  assert.ok(resultados.every((r) => !r.aplicado), JSON.stringify(resultados));
  assert.deepEqual(instantanea.compras.map((c) => c.id), ['c-g']);
  assert.deepEqual(instantanea.platos, []);

  const usar = await claude(env, 'p-marta');
  assert.doesNotMatch((await usar('ver_compra')).texto, /Velas|sorpresa/i);
  for (const [herramienta, argumentos] of [
    ['ver_menu', { comida: 'Cena sorpresa' }], ['ver_menu', { comida: 'evento:ev-s' }],
    ['marcar_compra', { articulos: ['velas'] }], ['marcar_compra', { articulos: ['compra:c-s'] }],
    ['apuntar_compra', { lista: 'evento:ev-s', articulos: [{ nombre: 'Globos' }] }], ['borrar', { ref: 'compra:c-s' }],
  ]) assert.ok((await usar(herramienta, argumentos)).error, `${herramienta} ${JSON.stringify(argumentos)}`);
});

test('el Worker rechaza lo que no vale y apunta quién compró, diga lo que diga el teléfono', async () => {
  const env = casa();
  const { resultados } = await cambiar(env, 'p-oscar',
    articulo('c-1', '  '), articulo('c-2', 'Pan', { seccion: 'jardin' }), articulo('c-3', 'Pan', { cantidad: -1, unidad: 'ud' }),
    articulo('c-4', 'Pan', { cantidad: 1, unidad: 'fanegas' }), articulo('c-5', 'Pan', { evento_id: 'no-existe' }), articulo('c-6', 'Pan'));
  assert.deepEqual(resultados.map((r) => r.aplicado), [false, false, false, false, false, true]);
  const { instantanea } = await cambiar(env, 'p-marta', ['compra', 'c-6', { comprado_en: '2026-12-23T10:00:00Z', comprado_por_id: 'p-ana' }]);
  assert.equal(instantanea.compras[0].comprado_por_id, 'p-marta');
});

test('borrar la comida se lleva su compra de la vista, y corregir los ingredientes escritos vacía los calculados', async () => {
  const env = casa();
  await cambiar(env, 'p-oscar', comida('ev-1', 'Comida', 3), articulo('c-1', 'Arroz', { evento_id: 'ev-1' }),
    ['receta', 'r-1', { nombre: 'Paella', ingredientes: 'Arroz', para_invitados: 1, raciones: 8, ingredientes_datos: [{ nombre: 'Arroz', cantidad: 800, unidad: 'g', seccion: 'despensa' }], activo: 1 }]);
  let { instantanea } = await cambiar(env, 'p-ana', ['evento', 'ev-1', { activo: 0 }], ['receta', 'r-1', { nombre: 'Paella mixta', ingredientes: 'Arroz' }]);
  assert.deepEqual(instantanea.compras, []);
  assert.equal(instantanea.recetas[0].para_invitados, true);
  assert.equal(instantanea.recetas[0].ingredientes_datos.length, 1);
  ({ instantanea } = await cambiar(env, 'p-ana', ['receta', 'r-1', { ingredientes: 'Arroz bomba\nPollo' }]));
  assert.equal(instantanea.recetas[0].ingredientes_datos, null);
});

// ----------------------------------------------------------------- La IA --

test('el encargo de ingredientes no lleva la dieta de casa, ni platos que no se piden', () => {
  const instantanea = {
    personas: [], eventos: [{ id: 'ev', titulo: 'Cena', extra: { comensales: 10 } }],
    cenas_casa: { cocina: 'Horno', dieta: 'Poca grasa', dieta_ninas: 'Sin picante' },
    recetas: [{ id: 'r', nombre: 'Lasaña', ingredientes: 'Pasta\nCarne', raciones: 4 }],
    platos: [
      { id: 'a', evento_id: 'ev', nombre: 'Lasaña', receta_id: 'r' },
      { id: 'b', evento_id: 'ev', nombre: 'Tiramisú', lo_trae: 'Laura' },
      { id: 'c', evento_id: 'otro', nombre: 'Gazpacho' },
    ],
  };
  const material = componerMaterialDeIngredientes(instantanea, 'ev', ['a', 'c']);
  const texto = material.lineas.join('\n');
  assert.match(texto, /Son 10 personas/);
  assert.match(texto, /para 4 personas: Pasta; Carne/);
  assert.doesNotMatch(texto, /grasa|picante|Tiramisú|Gazpacho/);
  assert.deepEqual(material.platos.map((p) => p.id), ['a']);
  assert.doesNotMatch(texto, /como están escritas/, 'un teléfono sin actualizar las espera ajustadas');
  const talCual = componerMaterialDeIngredientes(instantanea, 'ev', ['a'], { talCual: true }).lineas.join('\n');
  assert.match(talCual, /Del plato 1 copia cada cantidad y su unidad como están escritas/);
});

test('se leen los ingredientes por plato y se descarta lo que no tiene su forma', () => {
  const leidos = interpretarIngredientes('Aquí tienes:\n**PLATO 1**\n- Arroz | 1,2 | kg | despensa\n- Sal | | | despensa\nBuen provecho\nPLATO 2\n- Jamón | 200 | gramos | charcutería');
  assert.deepEqual(leidos.get(1), [
    { nombre: 'Arroz', cantidad: 1.2, unidad: 'kg', seccion: 'despensa' },
    { nombre: 'Sal', cantidad: null, unidad: null, seccion: 'despensa' },
  ]);
  assert.deepEqual(leidos.get(2), [{ nombre: 'Jamón', cantidad: 200, unidad: 'g', seccion: 'carne' }]);
});

test('la ruta devuelve los ingredientes de esos platos y no guarda nada', async (t) => {
  const env = casa();
  env.DB.sqlite.prepare("INSERT OR REPLACE INTO configuracion (clave, valor) VALUES ('ia.clave', 'sk-de-prueba')").run();
  await cambiar(env, 'p-oscar', comida('ev-1', 'Comida', 3), plato('pl-1', 'ev-1', 'Paella'));
  const antes = globalThis.fetch;
  t.after(() => { globalThis.fetch = antes; });
  globalThis.fetch = async () => Response.json({ content: [{ type: 'text', text: 'PLATO 1\n- Arroz | 800 | g | despensa' }], stop_reason: 'end_turn' });
  const cuerpo = { evento_id: 'ev-1', platos: ['pl-1'] };
  const { estado, cuerpo: dicho } = await pedir(env, 'POST', '/api/comida/ingredientes', { token: await sesionDe('p-marta'), cuerpo });
  assert.equal(estado, 200, JSON.stringify(dicho));
  assert.deepEqual(dicho.platos, [{ plato_id: 'pl-1', ingredientes: [{ nombre: 'Arroz', cantidad: 800, unidad: 'g', seccion: 'despensa' }] }]);
  assert.equal(env.DB.sqlite.prepare('SELECT COUNT(*) AS n FROM compra').get().n, 0);
  const fuera = await pedir(env, 'POST', '/api/comida/ingredientes', { token: await sesionDe('p-tia'), cuerpo });
  assert.equal(fuera.estado, 403);
});

test('una receta para invitados no llega a las propuestas de diario', () => {
  const instantanea = {
    personas: [], cenas_casa: {}, eventos: [],
    cenas: ['a', 'b'].map((id) => ({ id: `cena:${id}`, fecha: '2020-01-01', receta_id: id, veredicto: 'repetir', activo: true })),
    recetas: [{ id: 'a', nombre: 'Lentejas', activo: true }, { id: 'b', nombre: 'Cochinillo asado', activo: true, para_invitados: true }],
  };
  const { lineas } = componerMaterialDeCena(instantanea, { fechas: [hoy()], hoy: hoy() });
  assert.match(lineas.join('\n'), /Lentejas/);
  assert.doesNotMatch(lineas.join('\n'), /Cochinillo/);
});

// ------------------------------------------------------------ Desde Claude --

test('añadir varios de una vez: los que valen entran, y los demás se cuentan con su motivo', async () => {
  const usar = await claude(casa(), 'p-oscar');
  const { texto, error } = await usar('apuntar_compra', {
    articulos: [
      { nombre: 'Leche', cantidad: 6 }, { nombre: '2 kg de patatas' }, { nombre: 'leches' },
      { nombre: 'Harina', cantidad: 1, unidad: 'celemín' }, { nombre: 'Servilletas', nota: 'las grandes' },
      { nombre: 'Arroz', platos: ['Paella'] },
    ],
  });
  assert.equal(error, false, texto);
  assert.match(texto, /\[ \] Leche, 6 — Lácteos y huevos/);
  assert.match(texto, /\[ \] patatas, 2 kg — Frutas y verduras/);
  assert.match(texto, /Servilletas \(las grandes\) — Otros/);
  assert.match(texto, /ya estaba, y no lo he repetido/);
  assert.match(texto, /«Harina»: la unidad es una de/);
  assert.match(texto, /«Arroz»: en General no hay platos/);
  assert.match(texto, /Quedan 3 artículos por comprar en General/);

  const nada = await usar('apuntar_compra', { articulos: [{ nombre: ' ' }] });
  assert.ok(nada.error);
});

test('marcar por el nombre: el exacto gana, y si encaja con varios no se toca ninguno', async () => {
  const env = casa();
  await cambiar(env, 'p-oscar', comida('ev-1', 'Cena con Laura', 4), articulo('c-1', 'Leche'), articulo('c-2', 'Leche de coco'),
    articulo('c-3', 'Queso manchego'), articulo('c-4', 'Queso fresco'), articulo('c-5', 'Pan'), articulo('c-6', 'Pan', { evento_id: 'ev-1' }));
  const usar = await claude(env, 'p-ana');
  const { texto } = await usar('marcar_compra', { articulos: ['la leche', 'leche', 'queso', 'pan', 'caviar'] });
  assert.match(texto, /\[x\] Leche — .*compra:c-1/);
  assert.match(texto, /compra:c-1\][^\n]*\n.*compra:c-1\] \(ya constaba comprado\)/);
  assert.match(texto, /«queso»: puede ser Queso manchego/);
  assert.match(texto, /«pan»: puede ser .*General.*Cena con Laura/);
  assert.match(texto, /«caviar»: no está en la compra/);
  const marcados = () => env.DB.sqlite.prepare('SELECT id FROM compra WHERE comprado_en IS NOT NULL ORDER BY id').all().map((f) => f.id);
  assert.deepEqual(marcados(), ['c-1']);

  await usar('marcar_compra', { articulos: ['pan'], lista: 'Cena con Laura' });
  assert.deepEqual(marcados(), ['c-1', 'c-6']);
  assert.match((await usar('marcar_compra', { articulos: ['leche'], comprado: false })).texto, /Otra vez por comprar/);
  assert.deepEqual(marcados(), ['c-6']);
  assert.ok((await usar('marcar_compra', { articulos: ['compra:no-existe'] })).error);
  assert.match((await usar('marcar_hecho', { ref: 'compra:c-1' })).texto, /marcar_compra/);
});

test('lo comprado vuelve a hacer falta al apuntarlo otra vez, y «quitar_comprado» pide confirmación', async () => {
  const env = casa();
  const usar = await claude(env, 'p-oscar');
  await usar('apuntar_compra', { articulos: [{ nombre: 'Huevos', cantidad: 12 }, { nombre: 'Pan' }] });
  await usar('marcar_compra', { articulos: ['huevos', 'pan'] });
  const vuelta = await usar('apuntar_compra', { articulos: [{ nombre: 'huevos', cantidad: 6 }] });
  assert.match(vuelta.texto, /\[ \] Huevos, 6 .*vuelve a estar pendiente/);
  assert.equal(env.DB.sqlite.prepare('SELECT COUNT(*) AS n FROM compra').get().n, 2);
  const sin = await usar('quitar_comprado');
  assert.ok(sin.error);
  assert.match(sin.texto, /Pan/);
  assert.match((await usar('quitar_comprado', { confirmado: true })).texto, /Quitado de General lo comprado: Pan\. Queda 1/);
});

test('una conversación entera: la comida, su menú, su compra, marcar y corregir', async () => {
  const env = casa();
  env.DB.sqlite.prepare("INSERT INTO persona (id, nombre, circulo) VALUES ('p-laura', 'Laura', 'amigos')").run();
  const usar = await claude(env, 'p-oscar');
  const bien = async (...llamada) => {
    const { texto, error } = await usar(...llamada);
    assert.equal(error, false, texto);
    return texto;
  };
  const dia = dentroDe(5);
  assert.match(await bien('apuntar_evento', { titulo: 'Cena con los Ruiz', fecha: dia, hora: '21:00', tipo: 'comida', comensales: 8 }), /Comensales: 8/);
  await bien('apuntar_plato', { comida: 'los Ruiz', nombre: 'Cordero al horno' });
  await bien('apuntar_plato', { comida: dia, nombre: 'Ensalada', parte: 'entrante' });
  await bien('apuntar_plato', { comida: 'ruiz', nombre: 'Croquetas', parte: 'entrante', orden: 1 });
  const menu = await bien('apuntar_plato', { comida: 'ruiz', nombre: 'Tiramisú', parte: 'postre', lo_trae: 'Laura' });
  assert.match(menu, /Entrante: Croquetas[\s\S]*Entrante: Ensalada[\s\S]*Principal: Cordero[\s\S]*Postre: Tiramisú · lo trae Laura/);

  const compra = await bien('apuntar_compra', {
    lista: 'Cena con los Ruiz',
    articulos: [
      { nombre: 'Pierna de cordero', cantidad: 3, unidad: 'kg', platos: ['Cordero al horno'] },
      { nombre: 'Aceite', platos: ['Ensalada', 'Croquetas'] }, { nombre: 'Lechuga', cantidad: 2, platos: ['ensalada'] },
    ],
  });
  assert.match(compra, /Pierna de cordero, 3 kg — Carne · para Cordero al horno/);
  assert.match(await bien('ver_compra', { lista: 'ruiz', agrupar: 'plato' }), /Croquetas:\n.*Aceite[\s\S]*Ensalada:\n.*Aceite/);
  await bien('marcar_compra', { articulos: ['aceite', 'lechuga'] });
  assert.match(await bien('editar_compra', { articulo: 'cordero', cantidad: 3.5 }), /3,5 kg/);
  const visto = await bien('ver_menu');
  assert.match(visto, /Comensales: 8[\s\S]*Por comprar: Pierna de cordero, 3,5 kg/);
  assert.match(visto, /Queda 1 artículo/);

  const [lechuga] = refsDe(await bien('ver_compra', { con_lo_comprado: true }), 'compra').slice(-1);
  assert.match(await bien('ver_detalle', { ref: lechuga }), /Cena con los Ruiz/);
  assert.match(await bien('editar_compra', { articulo: 'pierna de cordero', lista: 'general' }), /En: General/);
  const [tiramisu] = refsDe(menu, 'plato').slice(-1);
  await bien('editar_plato', { ref: tiramisu, lo_trae: '', nombre: 'Tarta de queso' });
  assert.match(await bien('borrar', { ref: tiramisu }), /Quitado del menú: «Tarta de queso»/);
  const evento = refsDe(visto, 'evento')[0];
  assert.match(await bien('editar_evento', { ref: evento, comensales: 10 }), /Comensales: 10/);
  assert.match(await bien('borrar', { ref: evento }), /Su compra sale también de la cesta/);
  assert.match(await bien('ver_compra'), /^General: 1 por comprar/);
});

test('quién trae un plato es gente, una familia o la casa, y no un texto suelto', async () => {
  const env = casa();
  const poner = (sql) => env.DB.sqlite.prepare(sql).run();
  poner("INSERT INTO persona (id, nombre, apellidos, circulo) VALUES ('p-luis', 'Luis', 'Vega', 'amigos'), ('p-luis2', 'Luis', 'Gil', 'amigos')");
  poner("INSERT INTO familia (id, nombre, circulo) VALUES ('f-gil', 'Gil', 'amigos')");
  await cambiar(env, 'p-ana',
    ['evento', 'ev', { titulo: 'Cena', inicio: `${dentroDe(5)}T21:00:00`, tipo_id: 'comida', extra: { comensales: 8 } }],
    ['plato', 'pl', { evento_id: 'ev', nombre: 'Sopa', parte: 'entrante', lo_trae: 'Los de siempre', activo: 1 }]);
  const fila = () => ({ ...env.DB.sqlite.prepare("SELECT lo_trae, lo_traen FROM plato WHERE id = 'pl'").get() });
  const usar = await claude(env, 'p-ana');
  const editar = (lo_trae) => usar('editar_plato', { ref: 'plato:pl', lo_trae });

  // Lo escrito antes se sigue leyendo tal cual.
  assert.match((await usar('ver_menu')).texto, /Sopa · lo trae Los de siempre/);

  assert.match((await editar(['Carmen', 'los Gil'])).texto, /lo traen Carmen y los Gil/);
  assert.deepEqual(fila(), { lo_trae: 'Carmen, Los Gil', lo_traen: '["p-tia","familia:f-gil"]' });
  assert.match((await editar(['Luis Vega'])).texto, /lo trae Luis Vega/, 'con dos que se llaman igual, los apellidos');
  assert.match((await editar(['la casa'])).texto, /lo pone la casa/);

  const antes = fila();
  assert.ok((await editar(['Luis'])).error, 'dos se llaman así: se pregunta');
  assert.ok((await editar(['Las primas'])).error, 'no está en Gente');
  assert.deepEqual(fila(), antes);

  // Un teléfono sin actualizar manda solo el nombre: si no lo cambia, no se pierde nada.
  await cambiar(env, 'p-ana', ['plato', 'pl', { lo_trae: antes.lo_trae, nota: 'Caliente' }]);
  assert.deepEqual(fila(), antes);
  await cambiar(env, 'p-ana', ['plato', 'pl', { lo_trae: 'Pepa' }]);
  assert.deepEqual(fila(), { lo_trae: 'Pepa', lo_traen: null });

  await editar([]);
  assert.deepEqual(fila(), { lo_trae: null, lo_traen: null });
});

test('desde Claude se elige qué platos se compran y para cuántos', async () => {
  const env = casa();
  await cambiar(env, 'p-ana',
    ['evento', 'ev', { titulo: 'Cena', inicio: `${dentroDe(5)}T21:00:00`, tipo_id: 'comida', extra: { comensales: 8 } }],
    ['plato', 'pl', { evento_id: 'ev', nombre: 'Sopa', parte: 'entrante', lo_trae: 'Pepa', activo: 1 }]);
  const usar = await claude(env, 'p-ana');
  const fila = () => ({ ...env.DB.sqlite.prepare("SELECT se_compra, para FROM plato WHERE id = 'pl'").get() });
  assert.doesNotMatch((await usar('ver_menu')).texto, /Se compra para/);
  await usar('editar_plato', { ref: 'plato:pl', lo_compramos: true, para: 5 });
  assert.deepEqual(fila(), { se_compra: 1, para: 5 });
  assert.match((await usar('ver_menu')).texto, /Se compra para 5/);
  assert.ok((await usar('editar_plato', { ref: 'plato:pl', para: 500 })).error);
  await usar('editar_plato', { ref: 'plato:pl', lo_trae: [], para: 0 });
  assert.deepEqual(fila(), { se_compra: null, para: null }, 'si cambia quién lo trae, vuelve la regla');
});

test('con dos comidas posibles se pregunta, y los comensales son de una comida', async () => {
  const env = casa();
  await cambiar(env, 'p-oscar', comida('ev-1', 'Cena con Laura', 2), comida('ev-2', 'Comida con Laura', 6));
  const usar = await claude(env, 'p-oscar');
  const duda = await usar('apuntar_compra', { lista: 'laura', articulos: [{ nombre: 'Vino' }] });
  assert.ok(duda.error);
  assert.match(duda.texto, /evento:ev-1.*evento:ev-2.*pregunta cuál/);
  assert.match((await usar('ver_menu')).texto, /por venir:[\s\S]*Cena con Laura[\s\S]*Comida con Laura/);
  assert.ok((await usar('apuntar_evento', { titulo: 'Dentista', fecha: hoy(), tipo: 'cita_medica', comensales: 3 })).error);
  assert.ok((await (await claude(env, 'p-tia'))('ver_compra')).error);
});

// ------------------------------------------- La cantidad y las recetas --

test('un plato lleva cuánto hay y su nota, y se corrigen sin tocar lo demás', async () => {
  const env = casa();
  const usar = await claude(env, 'p-oscar');
  await usar('apuntar_evento', { titulo: 'Cena con los Ruiz', fecha: dentroDe(4), tipo: 'comida', comensales: 8 });
  await usar('apuntar_plato', { comida: 'ruiz', nombre: 'Cordero', cantidad: '3 kg', nota: 'Al horno a las siete.' });
  const menu = await usar('ver_menu', { comida: 'ruiz' });
  assert.match(menu.texto, /Cordero · 3 kg[\s\S]*Nota: Al horno a las siete\./);

  const [ref] = refsDe(menu.texto, 'plato');
  await usar('editar_plato', { ref, cantidad: '4 kg' });
  assert.match((await usar('ver_menu', { comida: 'ruiz' })).texto, /Cordero · 4 kg[\s\S]*Nota: Al horno/);
  await usar('editar_plato', { ref, cantidad: '', nota: '' });
  assert.doesNotMatch((await usar('ver_menu', { comida: 'ruiz' })).texto, /4 kg|Nota:/);

  assert.ok((await usar('editar_plato', { ref, cantidad: 'x'.repeat(61) })).error);
  const { resultados } = await cambiar(env, 'p-oscar', ['plato', ref.slice(6), { nota: 'x'.repeat(501) }]);
  assert.equal(resultados[0].aplicado, false);
});

test('Claude escribe una receta entera, el plato la usa y no se pisa sin permiso', async () => {
  const env = casa();
  const usar = await claude(env, 'p-oscar');
  const receta = {
    nombre: 'Cordero al horno', raciones: 4, minutos: 90, como: 'Horno', para_invitados: true, nota: 'Sale mejor de víspera.',
    ingredientes: [
      { nombre: 'Pierna de cordero', cantidad: 2, unidad: 'kg', seccion: 'carne' },
      { nombre: 'Patatas', cantidad: 1.5, unidad: 'kg', nota: 'en rodajas' }, { nombre: 'Sal' },
    ],
    pasos: ['Salar.', 'Hornear 90 minutos.'], cuando: 'Salar la víspera',
  };
  const dada = await usar('apuntar_receta', receta);
  assert.equal(dada.error, false, dada.texto);
  assert.match(dada.texto, /Ingredientes para 4:[\s\S]*Pierna de cordero, 2 kg[\s\S]*Patatas, 1,5 kg \(en rodajas\)[\s\S]*2\. Hornear/);

  const { instantanea } = await cambiar(env, 'p-ana');
  const [fila] = instantanea.recetas;
  assert.equal(fila.raciones, 4);
  assert.equal(fila.ingredientes_datos.length, 3);
  assert.equal(fila.pasos, 'Salar.\nHornear 90 minutos.');
  assert.ok(fila.para_invitados);
  assert.equal(fila.cuando, 'Salar la víspera');
  assert.match(dada.texto, /Cuándo se hace: Salar la víspera/);

  await usar('apuntar_evento', { titulo: 'Cena con los Ruiz', fecha: dentroDe(4), tipo: 'comida', comensales: 8 });
  await usar('apuntar_plato', { comida: 'ruiz', nombre: 'Pierna del domingo', receta: 'cordero al horno' });
  assert.match((await usar('ver_menu', { comida: 'ruiz' })).texto, /del recetario[\s\S]*Ingredientes para 4: Pierna de cordero, 2 kg/);

  const otra = await usar('apuntar_receta', { ...receta, raciones: 6 });
  assert.ok(otra.error);
  assert.match(otra.texto, /reemplazar: true/);
  await usar('apuntar_receta', { ...receta, raciones: 6, reemplazar: true });
  assert.match((await usar('ver_recetas', { receta: 'cordero' })).texto, /Ingredientes para 6/);
  assert.match((await usar('ver_recetas')).texto, /Cordero al horno · para invitados/);
  assert.equal((await cambiar(env, 'p-ana')).instantanea.recetas.length, 1);

  assert.ok((await usar('apuntar_receta', { nombre: 'Nada', ingredientes: [] })).error);
  assert.ok((await (await claude(env, 'p-tia'))('ver_recetas')).error);
});

test('quién come un plato va y vuelve por edades, y Claude manda si cambia para cuántos', async () => {
  const env = casa();
  const para_edades = { adultos: 5, adolescentes: 1, ninos: 2 };
  await cambiar(env, 'p-ana',
    ['evento', 'ev', { titulo: 'Cena', inicio: `${dentroDe(5)}T21:00:00`, tipo_id: 'comida', extra: { comensales: 12 } }],
    ['plato', 'pl', { evento_id: 'ev', nombre: 'Sopa', parte: 'entrante', cantidad: '12 raciones', activo: 1, para: 8, para_edades }]);
  const fila = () => ({ ...env.DB.sqlite.prepare("SELECT para, para_edades FROM plato WHERE id = 'pl'").get() });
  assert.deepEqual(JSON.parse(fila().para_edades), para_edades);
  const usar = await claude(env, 'p-ana');
  assert.match((await usar('ver_menu')).texto, /Se compra para 8\./);
  await usar('editar_plato', { ref: 'plato:pl', para: 4 });
  assert.equal(fila().para, 4);
  await cambiar(env, 'p-ana', ['plato', 'pl', { para_edades: { adultos: -1 } }]);
  assert.equal(fila().para_edades, null, 'un reparto que no se entiende no se guarda');
});
