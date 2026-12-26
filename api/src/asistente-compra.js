/**
 * La compra y las comidas con invitados desde Claude: ver, añadir, corregir, marcar y quitar.
 *
 * Son las herramientas de `specs/compra-y-comidas-con-invitados.md` §9, con las
 * mismas reglas que la pantalla (`compra-reglas.js`) y la misma manera de
 * trabajar que las demás (`asistente.js`): se lee de la instantánea de quien
 * habla y se escribe por la cola de siempre.
 *
 * Tres cosas las separan de las otras. **Van de varios en varios**, porque una
 * lista de la compra se dicta de un tirón: los artículos que valen se guardan y
 * los que no se cuentan con su motivo. **Se nombran por referencia o por su
 * nombre**, porque «ya he comprado la leche» no puede exigir una consulta antes;
 * y si el nombre encaja con dos líneas, no se toca ninguna y se pregunta. Y **no
 * duplican**: lo que ya está pendiente se devuelve tal como está.
 */

import { Rechazo } from './portero/errores.js';
import {
  LA_CASA, PARTES, SECCIONES, TIPO_COMIDA, TOPE_DE_CUANTO, TOPE_DE_NOMBRE, TOPE_DE_NOTA, TOPE_DE_NOTA_DE_PLATO, UNIDADES,
  articulosDe, claveDeNombre, comensalesDe, comidasConCompra, deFamilia, edadesDe, esComida, estaComprado, ingredientesDelPlato,
  limpiarIngrediente, lineaIgual, menuDe, nombresDeQuienTrae, numeroDe, paraDelPlato, partirArticulo, pendientes, platosDe, porPlato, porSeccion, racionesDeLaComida, textoDeEdades,
  quienLoTrae, seCompra, seccionDe,
  textoDeArticulo, textoDeCantidad, unidadDe,
} from './compra-reglas.js';
import {
  ESCRITURA, LECTURA, SUSTITUYE,
  activo, asiQueda, buscarPersona, cadena, conAnio, conRef, deTipo, enumerar, escribir, firmaDe, listaDe, llega, nombres, normalizar, porRef,
  recetaPorNombre, refDe, referencia, sinNadaQueCambiar, soloDeCasa, textoDe, tituloDe,
} from './asistente.js';

/** Lo más que se añade o se marca de una vez. */
const MAXIMO_DE_UNA_VEZ = 60;

const esRef = (texto, tipo) => new RegExp(`^\\[?${tipo}:`).test(String(texto ?? '').trim());
const nombreDeSeccion = (id) => SECCIONES.find((s) => s.id === id)?.nombre || 'Otros';
const nombreDeParte = (id) => PARTES.find((p) => p.id === id)?.nombre || 'Principal';
const diaDe = (evento) => String(evento.inicio).slice(0, 10);

const nombreDeLista = (evento) => (evento ? `«${evento.titulo}», ${conAnio(diaDe(evento))}` : 'General');

// ------------------------------------------------------ Encontrar las cosas --

/** Las comidas de hoy en adelante, tengan o no compra todavía. */
const comidasPorVenir = (instantanea, hoy) => (instantanea.eventos || [])
  .filter((e) => activo(e) && esComida(instantanea, e) && String(e.fin || e.inicio).slice(0, 10) >= hoy)
  .sort((a, b) => String(a.inicio).localeCompare(String(b.inicio)));

const enumerarComidas = (comidas) => enumerar(comidas.map((e) => conRef(nombreDeLista(e), 'evento', e.id)));

/**
 * La comida que se nombra: por referencia, por su día o por su título. Se busca
 * primero entre las que vienen y, si no hay ninguna, entre las que ya pasaron.
 */
function buscarComida(instantanea, dicho, hoy) {
  if (esRef(dicho, 'evento')) {
    const { fila } = porRef(instantanea, dicho);
    if (!esComida(instantanea, fila)) {
      throw new Rechazo(`«${fila.titulo}» no es una comida con invitados. Si lo es, cámbiale antes el tipo con `
        + 'editar_evento, tipo comida.');
    }
    return fila;
  }
  const buscado = normalizar(dicho);
  const venideras = comidasPorVenir(instantanea, hoy);
  const pasadas = (instantanea.eventos || []).filter((e) => activo(e) && esComida(instantanea, e) && !venideras.includes(e));
  const criterios = [
    (e) => diaDe(e) === String(dicho).trim(),
    (e) => normalizar(e.titulo) === buscado,
    (e) => buscado.split(' ').every((palabra) => normalizar(e.titulo).includes(palabra)),
  ];
  for (const lista of [venideras, pasadas]) {
    for (const criterio of criterios) {
      const halladas = lista.filter(criterio);
      if (halladas.length === 1) return halladas[0];
      if (halladas.length > 1) throw new Rechazo(`«${dicho}» puede ser ${enumerarComidas(halladas)}: pregunta cuál.`);
    }
  }
  throw new Rechazo(venideras.length
    ? `No encuentro ninguna comida «${dicho}». Las que vienen: ${enumerarComidas(venideras)}.`
    : `No encuentro ninguna comida «${dicho}», y no hay ninguna por venir. Se crea con apuntar_evento, tipo comida.`);
}

/** Una lista dicha: `null` es General, y lo demás, la comida que se nombra. */
const listaDicha = (instantanea, dicho, hoy) =>
  (!String(dicho ?? '').trim() || ['general', 'la general', 'lista general'].includes(normalizar(dicho))
    ? null
    : buscarComida(instantanea, dicho, hoy));

/** Todo lo que se puede nombrar por su nombre: General y las comidas que vienen. */
const alcance = (instantanea, hoy) => [
  ...articulosDe(instantanea),
  ...comidasConCompra(instantanea, hoy).flatMap((e) => articulosDe(instantanea, e.id)),
];

/**
 * El artículo que se nombra, entre los que se dan. El nombre exacto gana al que
 * solo lo contiene —«leche» es la leche y no la leche de coco—, y `prefiere`
 * deja delante lo pendiente al marcar y lo comprado al desmarcar.
 */
function buscarArticulo(instantanea, dicho, articulos, prefiere = () => true) {
  if (esRef(dicho, 'compra')) return porRef(instantanea, dicho).fila;
  // «La leche» es la leche.
  const clave = claveDeNombre(String(dicho ?? '').replace(/^\s*(el|la|los|las|un|una|unos|unas)\s+/i, ''));
  if (!clave) throw new Rechazo('falta qué artículo');
  const criterios = [
    (a) => claveDeNombre(a.nombre) === clave,
    (a) => clave.split(' ').every((palabra) => claveDeNombre(a.nombre).split(' ').includes(palabra)),
  ];
  for (const criterio of criterios) {
    const hallados = articulos.filter(criterio);
    const elegidos = hallados.some(prefiere) ? hallados.filter(prefiere) : hallados;
    if (elegidos.length === 1) return elegidos[0];
    if (elegidos.length > 1) {
      throw new Rechazo(`puede ser ${enumerar(elegidos.map((a) => conRef(`${textoDeArticulo(a)} (${nombreDeLista(eventoDe(instantanea, a))})`, 'compra', a.id)))}: pregunta cuál`);
    }
  }
  throw new Rechazo('no está en la compra');
}

const eventoDe = (instantanea, articulo) =>
  (articulo.evento_id ? (instantanea.eventos || []).find((e) => e.id === articulo.evento_id) || null : null);

/** Los platos del menú que se nombran, por referencia o por nombre. */
function platosDichos(instantanea, evento, dichos) {
  const lista = (Array.isArray(dichos) ? dichos : [dichos]).filter((x) => String(x ?? '').trim());
  if (!lista.length) return [];
  if (!evento) throw new Rechazo('en General no hay platos: di a qué comida va');
  const menu = menuDe(instantanea, evento.id);
  return [...new Set(lista.map((dicho) => {
    const ref = String(dicho).trim().replace(/^\[|\]$/g, '');
    const halla = (criterio) => menu.filter(criterio);
    const hallados = [
      halla((p) => refDe('plato', p.id) === ref),
      halla((p) => normalizar(p.nombre) === normalizar(dicho)),
      halla((p) => normalizar(p.nombre).includes(normalizar(dicho))),
    ].find((x) => x.length) || [];
    if (hallados.length !== 1) {
      throw new Rechazo(`el plato «${dicho}» ${hallados.length ? 'puede ser varios' : 'no está en el menú'}; `
        + `están: ${menu.map((p) => p.nombre).join(', ') || 'ninguno'}`);
    }
    return hallados[0].id;
  }))];
}

// ---------------------------------------------------------- Lo que se cuenta --

/** «[ ] Patatas, 2 kg — Frutas y verduras · para Tortilla [compra:…]». */
function lineaDeArticulo(instantanea, articulo, { conSeccion = true } = {}) {
  const platos = platosDe(articulo)
    .map((id) => (instantanea.platos || []).find((p) => p.id === id && activo(p))?.nombre)
    .filter(Boolean);
  const detras = [conSeccion ? nombreDeSeccion(articulo.seccion) : null, platos.length ? `para ${enumerar(platos)}` : null]
    .filter(Boolean).join(' · ');
  return conRef(`[${estaComprado(articulo) ? 'x' : ' '}] ${textoDeArticulo(articulo)}${detras ? ` — ${detras}` : ''}`, 'compra', articulo.id);
}

function cuantoFalta(instantanea, evento) {
  const faltan = pendientes(articulosDe(instantanea, evento?.id)).length;
  const donde = evento ? `para ${nombreDeLista(evento)}` : 'en General';
  return faltan ? `${faltan === 1 ? 'Queda 1 artículo' : `Quedan ${faltan} artículos`} por comprar ${donde}.` : `No queda nada por comprar ${donde}.`;
}

function contarLista(instantanea, evento, { porPlatos, conComprado }) {
  const todos = articulosDe(instantanea, evento?.id);
  const articulos = conComprado ? todos : pendientes(todos);
  const comprados = todos.length - pendientes(todos).length;
  const grupos = porPlatos && evento ? porPlato(articulos, menuDe(instantanea, evento.id)) : porSeccion(articulos);
  return [
    `${evento ? conRef(nombreDeLista(evento), 'evento', evento.id) : 'General'}: `
      + `${pendientes(todos).length} por comprar${comprados ? `, ${comprados} ya ${comprados === 1 ? 'comprado' : 'comprados'}` : ''}.`,
    ...grupos.flatMap((g) => [`  ${g.nombre}:`,
      ...g.articulos.map((a) => `    ${lineaDeArticulo(instantanea, a, { conSeccion: Boolean(porPlatos && evento) })}`)]),
  ];
}

/** El plato en una línea, con lo que se sabe de él. */
function lineaDePlato(instantanea, plato) {
  const receta = plato.receta_id ? (instantanea.recetas || []).find((r) => r.id === plato.receta_id) : null;
  return conRef([
    plato.nombre,
    plato.cantidad || null,
    quienLoTrae(instantanea, plato)?.replace(/^L/, 'l'),
    receta ? 'del recetario' : null,
  ].filter(Boolean).join(' · '), 'plato', plato.id);
}

/** «Comensales: 42 (30 adultos, 8 niños y 4 adolescentes: unas 40 raciones de adulto).» */
function lineaDeComensales(instantanea, evento) {
  const edades = comensalesDe(evento) ? textoDeEdades(edadesDe(instantanea, evento)) : null;
  return `Comensales: ${comensalesDe(evento) || 'sin decir'}${edades
    ? ` (${edades}: unas ${Math.round(racionesDeLaComida(instantanea, evento))} raciones de adulto)` : ''}.`;
}

/** Lo que una comida añade a su detalle: los comensales, el menú y la compra. */
export function detalleDeComida(evento, instantanea) {
  if (!instantanea.platos || !esComida(instantanea, evento)) return [];
  const menu = menuDe(instantanea, evento.id);
  return [
    lineaDeComensales(instantanea, evento),
    menu.length ? 'Menú:' : 'Menú: sin platos todavía.',
    ...menu.map((p) => `  ${nombreDeParte(p.parte)}: ${lineaDePlato(instantanea, p)}`),
    cuantoFalta(instantanea, evento),
  ];
}

export function detalleDePlato(plato, instantanea) {
  const evento = (instantanea.eventos || []).find((e) => e.id === plato.evento_id);
  const sabidos = ingredientesDelPlato(plato, instantanea.recetas);
  const firma = firmaDe(instantanea, plato);
  return [
    `Plato ${lineaDePlato(instantanea, plato)}`,
    `En: ${nombreDeLista(evento)}, ${nombreDeParte(plato.parte).toLowerCase()}.`,
    plato.nota ? `Nota: ${plato.nota}` : null,
    sabidos
      ? `Ingredientes${sabidos.raciones ? ` para ${sabidos.raciones}` : ''}: ${sabidos.ingredientes.map(textoDeArticulo).join('; ')}.`
      : null,
    firma ? `Apuntado por ${firma}.` : null,
  ];
}

export function detalleDeArticulo(articulo, instantanea) {
  const firma = firmaDe(instantanea, articulo);
  const quien = articulo.comprado_por_id
    ? (instantanea.personas || []).find((p) => p.id === articulo.comprado_por_id) : null;
  return [
    lineaDeArticulo(instantanea, articulo),
    `En: ${nombreDeLista(eventoDe(instantanea, articulo))}.`,
    estaComprado(articulo) ? `Comprado${quien ? ` por ${quien.apodo || quien.nombre}` : ''}.` : 'Por comprar.',
    articulo.origen === 'propuesta' ? 'Sale del repaso de los ingredientes.' : null,
    firma ? `Apuntado por ${firma}.` : null,
  ];
}

// ------------------------------------------------------------------ La lista --

const TODO = ['todo', 'todas', 'todos', ''];

async function verCompra(argumentos, { leer, lector, hoy }) {
  soloDeCasa(lector, 'La compra');
  const instantanea = await leer();
  const como = { porPlatos: argumentos.agrupar === 'plato', conComprado: argumentos.con_lo_comprado === true };
  if (!TODO.includes(normalizar(argumentos.lista))) {
    return contarLista(instantanea, listaDicha(instantanea, argumentos.lista, hoy), como).join('\n');
  }
  return [null, ...comidasConCompra(instantanea, hoy)]
    .map((evento) => contarLista(instantanea, evento, como).join('\n')).join('\n\n');
}

/** La cantidad y la unidad que se dicen, comprobadas. */
function medidaDe({ cantidad, unidad }) {
  const hay = cantidad !== undefined && cantidad !== null && cantidad !== '';
  if (!hay) {
    if (unidad) throw new Rechazo('una unidad necesita su cantidad');
    return { cantidad: null, unidad: null };
  }
  const numero = numeroDe(cantidad);
  if (!(numero > 0)) throw new Rechazo('la cantidad es un número mayor que cero');
  const conocida = unidad ? unidadDe(unidad) : 'ud';
  if (!conocida) throw new Rechazo(`la unidad es una de: ${UNIDADES.map((u) => u.id).join(', ')}`);
  return { cantidad: numero, unidad: conocida };
}

function seccionDicha(dicha, nombre) {
  if (!dicha) return seccionDe(nombre);
  const seccion = SECCIONES.find((s) => s.id === normalizar(dicha) || normalizar(s.nombre) === normalizar(dicha));
  if (!seccion) throw new Rechazo(`la sección es una de: ${SECCIONES.map((s) => s.id).join(', ')}`);
  return seccion.id;
}

/** Escribe lo que valga de varios y separa lo que no ha entrado, con su motivo. */
async function escribirVarios(contexto, tareas) {
  const porEscribir = tareas.filter((t) => t.cambio);
  if (!porEscribir.length) return;
  const marca = new Date().toISOString();
  const { resultados } = await contexto.escribir(porEscribir.map((t) => ({ ...t.cambio, actualizado_en: marca })));
  porEscribir.forEach((tarea, i) => {
    if (!resultados[i]?.aplicado) tarea.error = resultados[i]?.motivo || 'el servidor no lo ha aceptado';
  });
}

const deUnaVez = (lista, campo) => {
  if (!Array.isArray(lista) || !lista.length) throw new Rechazo(`falta «${campo}»`);
  if (lista.length > MAXIMO_DE_UNA_VEZ) throw new Rechazo(`como mucho ${MAXIMO_DE_UNA_VEZ} de una vez`);
  return lista;
};

/** Lo que no se ha hecho, línea a línea. Si no ha valido nada, es un error. */
function conLosFallos(tareas, lineas) {
  const fallos = tareas.filter((t) => t.error).map((t) => `  «${t.dicho}»: ${t.error}`);
  if (fallos.length === tareas.length) throw new Rechazo(`No se ha hecho nada:\n${fallos.join('\n')}`);
  return fallos.length ? [...lineas, 'Esto no se ha hecho:', ...fallos] : lineas;
}

async function apuntarCompra(argumentos, contexto) {
  const { leer, lector, hoy } = contexto;
  soloDeCasa(lector, 'La compra');
  const pedidos = deUnaVez(argumentos.articulos, 'articulos');
  const antes = await leer();
  const evento = listaDicha(antes, argumentos.lista, hoy);
  // Se va completando con lo que se añade, para que dos iguales en la misma
  // petición tampoco se dupliquen.
  const enLista = [...articulosDe(antes, evento?.id)];

  const tareas = pedidos.map((pedido) => {
    const dado = typeof pedido === 'string' ? { nombre: pedido } : pedido || {};
    const tarea = { dicho: String(dado.nombre ?? '') };
    try {
      const partido = llega(dado, 'cantidad') ? { nombre: dado.nombre } : partirArticulo(dado.nombre);
      const nombre = tituloDe(partido.nombre, 'nombre', TOPE_DE_NOMBRE);
      const medida = medidaDe({ cantidad: dado.cantidad ?? partido.cantidad, unidad: dado.unidad ?? partido.unidad });
      const platos = platosDichos(antes, evento, dado.platos ?? []);
      const nota = textoDe(dado.nota, 'nota', TOPE_DE_NOTA) || null;
      const seccion = seccionDicha(dado.seccion, nombre);
      const igual = lineaIgual(enLista, nombre);
      tarea.id = igual?.id || crypto.randomUUID();
      if (igual && !estaComprado(igual)) {
        tarea.hecho = 'ya estaba, y no lo he repetido ni he cambiado la cantidad';
        return tarea;
      }
      const campos = igual
        // Lo que ya se compró vuelve a hacer falta, con lo que se diga ahora.
        ? {
          comprado_en: null,
          ...(medida.cantidad !== null ? { ...medida, origen: 'mano' } : {}),
          ...(nota ? { nota } : {}),
          ...(platos.length ? { platos: [...new Set([...platosDe(igual), ...platos])] } : {}),
        }
        : {
          evento_id: evento?.id || null, nombre, ...medida, seccion, nota, platos,
          origen: 'mano', comprado_en: null, autor_id: lector.id, activo: 1,
        };
      tarea.hecho = igual ? 'estaba comprado y vuelve a estar pendiente' : null;
      tarea.cambio = { tipo: 'compra', id: tarea.id, campos };
      if (igual) enLista.splice(enLista.indexOf(igual), 1);
      enLista.push({ ...(igual || {}), id: tarea.id, nombre, activo: 1, comprado_en: null });
    } catch (error) {
      if (!(error instanceof Rechazo)) throw error;
      tarea.error = error.message;
    }
    return tarea;
  });
  await escribirVarios(contexto, tareas);

  const despues = await leer();
  const buenas = tareas.filter((t) => !t.error).map((t) => {
    const fila = (despues.compras || []).find((a) => a.id === t.id);
    return fila ? `  ${lineaDeArticulo(despues, fila)}${t.hecho ? ` (${t.hecho})` : ''}` : null;
  }).filter(Boolean);
  return conLosFallos(tareas, [`En ${nombreDeLista(evento)}:`, ...buenas, cuantoFalta(despues, evento)]).join('\n');
}

async function editarCompra(argumentos, contexto) {
  const { leer, lector, hoy } = contexto;
  soloDeCasa(lector, 'La compra');
  const instantanea = await leer();
  sinNadaQueCambiar(argumentos, ['nombre', 'cantidad', 'unidad', 'seccion', 'nota', 'platos', 'lista']);
  let articulo;
  try {
    articulo = buscarArticulo(instantanea, argumentos.articulo, alcance(instantanea, hoy), (a) => !estaComprado(a));
  } catch (error) {
    if (esRef(argumentos.articulo, 'compra') || !(error instanceof Rechazo)) throw error;
    throw new Rechazo(`«${argumentos.articulo}» ${error.message}.`);
  }

  const campos = {};
  if (llega(argumentos, 'nombre')) campos.nombre = tituloDe(argumentos.nombre, 'nombre', TOPE_DE_NOMBRE);
  if (llega(argumentos, 'cantidad') || llega(argumentos, 'unidad')) {
    const cantidad = llega(argumentos, 'cantidad') ? argumentos.cantidad : articulo.cantidad;
    // Quitar la cantidad quita también su unidad, que sola no dice nada.
    const sinCantidad = cantidad === null || cantidad === undefined || cantidad === '';
    const unidad = llega(argumentos, 'unidad') ? argumentos.unidad : sinCantidad ? null : articulo.unidad;
    Object.assign(campos, medidaDe({ cantidad, unidad }));
  }
  // Lo que se corrige pasa a ser de quien lo corrige, y ningún repaso lo toca.
  if (Object.keys(campos).length) campos.origen = 'mano';
  if (llega(argumentos, 'seccion')) campos.seccion = seccionDicha(argumentos.seccion || null, campos.nombre || articulo.nombre);
  if (llega(argumentos, 'nota')) campos.nota = textoDe(argumentos.nota, 'nota', TOPE_DE_NOTA) || null;

  let evento = eventoDe(instantanea, articulo);
  if (llega(argumentos, 'lista')) {
    const destino = listaDicha(instantanea, argumentos.lista, hoy);
    if ((destino?.id || null) !== (articulo.evento_id || null)) {
      const igual = lineaIgual(articulosDe(instantanea, destino?.id), campos.nombre || articulo.nombre);
      if (igual) {
        throw new Rechazo(`En ${nombreDeLista(destino)} ya está: ${lineaDeArticulo(instantanea, igual)}. `
          + 'Corrige esa línea y borra la otra.');
      }
      evento = destino;
      // Los platos eran los de la otra comida.
      Object.assign(campos, { evento_id: destino?.id || null, platos: [], origen: 'mano' });
    }
  }
  if (llega(argumentos, 'platos')) campos.platos = platosDichos(instantanea, evento, argumentos.platos || []);

  await escribir(contexto, [{ tipo: 'compra', id: articulo.id, campos }]);
  const despues = await leer();
  return [...(await asiQueda(contexto, 'compra', articulo.id)), cuantoFalta(despues, evento)].join('\n');
}

async function marcarCompra(argumentos, contexto) {
  const { leer, lector, hoy } = contexto;
  soloDeCasa(lector, 'La compra');
  const dichos = deUnaVez(argumentos.articulos, 'articulos');
  const comprado = argumentos.comprado !== false;
  const antes = await leer();
  const acotado = String(argumentos.lista ?? '').trim() && !TODO.includes(normalizar(argumentos.lista));
  const articulos = acotado
    ? articulosDe(antes, listaDicha(antes, argumentos.lista, hoy)?.id)
    : alcance(antes, hoy);

  const vistos = new Set();
  const ahora = new Date().toISOString();
  const tareas = dichos.map((dicho) => {
    const tarea = { dicho: String(dicho) };
    try {
      const articulo = buscarArticulo(antes, dicho, articulos, (a) => estaComprado(a) !== comprado);
      tarea.id = articulo.id;
      if (estaComprado(articulo) === comprado || vistos.has(articulo.id)) {
        tarea.hecho = comprado ? 'ya constaba comprado' : 'ya estaba pendiente';
      } else {
        tarea.cambio = { tipo: 'compra', id: articulo.id, campos: { comprado_en: comprado ? ahora : null } };
      }
      vistos.add(articulo.id);
    } catch (error) {
      if (!(error instanceof Rechazo)) throw error;
      tarea.error = error.message;
    }
    return tarea;
  });
  await escribirVarios(contexto, tareas);

  const despues = await leer();
  const filas = tareas.filter((t) => !t.error).map((t) => ({ ...t, fila: (despues.compras || []).find((a) => a.id === t.id) }))
    .filter((t) => t.fila);
  const listas = [...new Set(filas.map((t) => t.fila.evento_id || null))].map((id) => eventoDe(despues, { evento_id: id }));
  return conLosFallos(tareas, [
    comprado ? 'Comprado:' : 'Otra vez por comprar:',
    ...filas.map((t) => `  ${lineaDeArticulo(despues, t.fila)}${t.hecho ? ` (${t.hecho})` : ''}`),
    ...listas.map((evento) => cuantoFalta(despues, evento)),
  ]).join('\n');
}

async function quitarComprado(argumentos, contexto) {
  const { leer, lector } = contexto;
  soloDeCasa(lector, 'La compra');
  const comprados = articulosDe(await leer()).filter(estaComprado);
  if (!comprados.length) return 'En General no hay nada comprado que quitar.';
  if (argumentos.confirmado !== true) {
    throw new Rechazo(`Se quitarían de General ${comprados.length}: ${comprados.map((a) => a.nombre).join(', ')}. `
      + 'Pregúntalo antes y llama con confirmado: true.');
  }
  await escribir(contexto, comprados.map((a) => ({ tipo: 'compra', id: a.id, campos: { activo: 0 } })));
  return `Quitado de General lo comprado: ${enumerar(comprados.map((a) => a.nombre))}. ${cuantoFalta(await leer(), null)}`;
}

// ------------------------------------------------------------------- El menú --

async function verMenu(argumentos, { leer, lector, hoy }) {
  soloDeCasa(lector, 'La compra');
  const instantanea = await leer();
  let evento;
  if (String(argumentos.comida ?? '').trim()) evento = buscarComida(instantanea, argumentos.comida, hoy);
  else {
    const venideras = comidasPorVenir(instantanea, hoy);
    if (!venideras.length) return 'No hay ninguna comida con invitados por venir. Se crea con apuntar_evento, tipo comida.';
    if (venideras.length > 1) {
      return ['Comidas con invitados por venir:', ...venideras.map((e) =>
        `  ${conRef(`${nombreDeLista(e)} · ${menuDe(instantanea, e.id).length} platos · ${pendientes(articulosDe(instantanea, e.id)).length} por comprar`, 'evento', e.id)}`)].join('\n');
    }
    [evento] = venideras;
  }

  const menu = menuDe(instantanea, evento.id);
  const comensales = comensalesDe(evento);
  const compra = articulosDe(instantanea, evento.id);
  const lineas = [conRef(nombreDeLista(evento), 'evento', evento.id), lineaDeComensales(instantanea, evento)];
  if (!menu.length) lineas.push('Sin platos todavía.');
  for (const plato of menu) {
    lineas.push(`${nombreDeParte(plato.parte)}: ${lineaDePlato(instantanea, plato)}`);
    if (plato.nota) lineas.push(`  Nota: ${plato.nota}`);
    if (!seCompra(instantanea, plato)) {
      if (!plato.lo_trae) lineas.push('  No se compra.');
      continue;
    }
    if (comensales) lineas.push(`  Se compra para ${Math.round(paraDelPlato(plato, instantanea, comensales, undefined, racionesDeLaComida(instantanea, evento)))}.`);
    const sabidos = ingredientesDelPlato(plato, instantanea.recetas);
    const receta = plato.receta_id ? (instantanea.recetas || []).find((r) => r.id === plato.receta_id) : null;
    if (sabidos) {
      lineas.push(`  Ingredientes${sabidos.raciones ? ` para ${sabidos.raciones}` : ''}: ${sabidos.ingredientes.map(textoDeArticulo).join('; ')}`);
    } else if (receta?.ingredientes) {
      lineas.push(`  Ingredientes escritos: ${String(receta.ingredientes).split('\n').join('; ')}`);
    }
    const suyos = pendientes(compra.filter((a) => platosDe(a).includes(plato.id)));
    if (suyos.length) lineas.push(`  Por comprar: ${suyos.map(textoDeArticulo).join('; ')}`);
  }
  lineas.push(cuantoFalta(instantanea, evento));
  return lineas.join('\n');
}

function parteDicha(dicha) {
  const parte = PARTES.find((p) => p.id === normalizar(dicha) || normalizar(p.nombre) === normalizar(dicha));
  if (!parte) throw new Rechazo(`«parte» es una de: ${PARTES.map((p) => p.id).join(', ')}`);
  return parte.id;
}

/** Los cambios de orden para dejar un plato en su puesto dentro de su parte. */
function ordenar(instantanea, eventoId, id, parte, puesto) {
  const otros = menuDe(instantanea, eventoId).filter((p) => p.parte === parte && p.id !== id);
  const donde = puesto ? Math.min(Math.max(1, Math.trunc(puesto)), otros.length + 1) - 1 : otros.length;
  const cola = [...otros.slice(0, donde), { id }, ...otros.slice(donde)];
  return {
    orden: donde,
    otros: cola.map((p, i) => ({ p, i })).filter(({ p, i }) => p.id !== id && p.orden !== i)
      .map(({ p, i }) => ({ tipo: 'plato', id: p.id, campos: { orden: i } })),
  };
}

/** «lo_trae» como se guarda: a quién, por su identificador, y sus nombres. Un
 *  nombre que no esté en Gente se rechaza, en vez de quedarse en texto suelto. */
function quienesTraen(instantanea, argumento, lector) {
  const ids = [...new Set(listaDe(argumento).map((dicho) => {
    const buscado = normalizar(dicho);
    if (/^(la )?casa( donde se come)?$/.test(buscado)) return LA_CASA;
    const apellido = (texto) => normalizar(texto).replace(/^(la familia|familia|los|las) /, '');
    const familia = (instantanea.familias || []).filter((f) => activo(f) && apellido(f.nombre) === apellido(dicho));
    if (familia.length > 1) throw new Rechazo(`Hay ${familia.length} familias «${dicho}»: nombra a las personas.`);
    return familia.length ? deFamilia(familia[0].id) : buscarPersona(instantanea, dicho, lector.id).id;
  }))];
  return ids.length
    ? { lo_traen: ids, lo_trae: nombresDeQuienTrae(instantanea, ids).join(', ') }
    : { lo_traen: null, lo_trae: null };
}

/** Si el plato entra en la compra y para cuántos, tal como se han dicho. */
function comoSeCompra(argumentos) {
  const campos = {};
  if (typeof argumentos.lo_compramos === 'boolean') campos.se_compra = argumentos.lo_compramos ? 1 : 0;
  if (llega(argumentos, 'para')) {
    const para = Number(argumentos.para);
    if (!Number.isInteger(para) || para < 0 || para > 200) throw new Rechazo('«para» es un número de personas, de 1 a 200; 0 para volver a los comensales.');
    campos.para = para || null;
  }
  return campos;
}

async function apuntarPlato(argumentos, contexto) {
  const { leer, lector, hoy } = contexto;
  soloDeCasa(lector, 'La compra');
  const instantanea = await leer();
  const evento = buscarComida(instantanea, tituloDe(argumentos.comida, 'comida'), hoy);
  const nombre = tituloDe(argumentos.nombre, 'nombre', TOPE_DE_NOMBRE);
  const parte = argumentos.parte ? parteDicha(argumentos.parte) : 'principal';
  const repetido = menuDe(instantanea, evento.id).find((p) => normalizar(p.nombre) === normalizar(nombre));
  if (repetido) return `Ya estaba en el menú, y no lo he repetido: ${lineaDePlato(instantanea, repetido)}`;

  const id = crypto.randomUUID();
  const receta = recetaPorNombre(instantanea, argumentos.receta || nombre);
  if (argumentos.receta && !receta) throw new Rechazo(`No hay ninguna receta «${argumentos.receta}» en el recetario.`);
  const { orden, otros } = ordenar(instantanea, evento.id, id, parte, argumentos.orden);
  await escribir(contexto, [{
    tipo: 'plato',
    id,
    campos: {
      evento_id: evento.id, nombre, parte, orden, receta_id: receta?.id || null,
      ...quienesTraen(instantanea, argumentos.lo_trae, lector),
      ...comoSeCompra(argumentos),
      cantidad: textoDe(argumentos.cantidad, 'cantidad', TOPE_DE_CUANTO) || null,
      nota: textoDe(argumentos.nota, 'nota', TOPE_DE_NOTA_DE_PLATO) || null,
      autor_id: lector.id, activo: 1,
    },
  }, ...otros]);
  const despues = await leer();
  return [`Añadido al menú de ${nombreDeLista(evento)}:`, ...detalleDeComida(evento, despues), `Referencia: ${refDe('plato', id)}`].join('\n');
}

async function editarPlato(argumentos, contexto) {
  const { leer, lector } = contexto;
  soloDeCasa(lector, 'La compra');
  const instantanea = await leer();
  const { fila: plato, id } = deTipo(porRef(instantanea, argumentos.ref), 'plato');
  sinNadaQueCambiar(argumentos, ['nombre', 'parte', 'orden', 'receta', 'lo_trae', 'cantidad', 'nota', 'lo_compramos', 'para']);

  const campos = {};
  if (llega(argumentos, 'nombre')) {
    campos.nombre = tituloDe(argumentos.nombre, 'nombre', TOPE_DE_NOMBRE);
    // Otro plato tiene otros ingredientes, y puede ser otra receta.
    if (normalizar(campos.nombre) !== normalizar(plato.nombre)) {
      Object.assign(campos, { receta_id: recetaPorNombre(instantanea, campos.nombre)?.id || null, ingredientes_datos: null, raciones: null });
    }
  }
  if (llega(argumentos, 'receta')) {
    const receta = argumentos.receta ? recetaPorNombre(instantanea, argumentos.receta) : null;
    if (argumentos.receta && !receta) throw new Rechazo(`No hay ninguna receta «${argumentos.receta}» en el recetario.`);
    campos.receta_id = receta?.id || null;
  }
  if (llega(argumentos, 'lo_trae')) {
    Object.assign(campos, quienesTraen(instantanea, argumentos.lo_trae, lector));
    // Si cambia quién lo trae, lo elegido para el de antes ya no vale.
    if (campos.lo_trae !== (plato.lo_trae || null)) campos.se_compra = null;
  }
  Object.assign(campos, comoSeCompra(argumentos));
  if (llega(argumentos, 'cantidad')) campos.cantidad = textoDe(argumentos.cantidad, 'cantidad', TOPE_DE_CUANTO) || null;
  if (llega(argumentos, 'nota')) campos.nota = textoDe(argumentos.nota, 'nota', TOPE_DE_NOTA_DE_PLATO) || null;
  let otros = [];
  if (llega(argumentos, 'parte') || llega(argumentos, 'orden')) {
    campos.parte = llega(argumentos, 'parte') ? parteDicha(argumentos.parte) : plato.parte;
    const puesto = ordenar(instantanea, plato.evento_id, id, campos.parte, argumentos.orden);
    campos.orden = puesto.orden;
    otros = puesto.otros;
  }

  await escribir(contexto, [{ tipo: 'plato', id, campos }, ...otros]);
  const despues = await leer();
  const suyos = pendientes(articulosDe(despues, plato.evento_id)).filter((a) => platosDe(a).includes(id));
  return [
    ...(await asiQueda(contexto, 'plato', id)),
    suyos.length && seCompra(instantanea, plato) && !seCompra(despues, { ...plato, ...campos })
      ? `Ojo: en la compra siguen ${suyos.length === 1 ? 'un artículo suyo' : `${suyos.length} artículos suyos`} por comprar: ${suyos.map((a) => lineaDeArticulo(despues, a)).join('; ')}. `
        + 'Pregunta si se quitan.'
      : null,
  ].filter(Boolean).join('\n');
}

// ------------------------------------------------------------- El recetario --

const TOPE_DE_RECETA = 4000;

function detalleDeReceta(receta) {
  const lineas = (texto) => String(texto || '').split('\n').filter(Boolean);
  const ingredientes = lineas(receta.ingredientes);
  const pasos = lineas(receta.pasos);
  return [
    `Receta «${receta.nombre}»${receta.para_invitados ? ', para invitados' : ''}.`,
    [receta.como, receta.tiempo ? `${receta.tiempo} min` : null, receta.etiquetas].filter(Boolean).join(' · ') || null,
    ingredientes.length ? `Ingredientes${receta.raciones ? ` para ${receta.raciones}` : ''}:` : 'Ingredientes: sin escribir.',
    ...ingredientes.map((i) => `  - ${i}`),
    pasos.length ? 'Pasos:' : null,
    ...pasos.map((p, i) => `  ${i + 1}. ${p}`),
    receta.cuando ? `Cuándo se hace: ${receta.cuando}` : null,
    receta.nota ? `Nota: ${receta.nota}` : null,
  ].filter(Boolean).join('\n');
}

async function verRecetas(argumentos, { leer, lector }) {
  soloDeCasa(lector, 'El recetario');
  const instantanea = await leer();
  const recetas = (instantanea.recetas || []).filter(activo);
  const dicha = normalizar(argumentos.receta);
  if (!dicha) {
    if (!recetas.length) return 'El recetario está vacío.';
    return ['Recetario:', ...recetas.map((r) => `  ${[r.nombre, r.para_invitados ? 'para invitados' : null,
      r.ingredientes ? null : 'sin ingredientes escritos'].filter(Boolean).join(' · ')}`)].join('\n');
  }
  const exacta = recetaPorNombre(instantanea, argumentos.receta);
  const halladas = exacta ? [exacta] : recetas.filter((r) => normalizar(r.nombre).includes(dicha));
  if (!halladas.length) throw new Rechazo(`No hay ninguna receta «${argumentos.receta}» en el recetario.`);
  if (halladas.length > 1) throw new Rechazo(`«${argumentos.receta}» puede ser ${enumerar(halladas.map((r) => `«${r.nombre}»`))}: pregunta cuál.`);
  return detalleDeReceta(halladas[0]);
}

/**
 * Una receta entera, con sus cantidades. El texto que se lee y las cantidades
 * con que se cuenta la compra salen de la misma lista, para que no se separen;
 * la nota de un ingrediente va solo en el texto.
 */
async function apuntarReceta(argumentos, contexto) {
  const { leer, lector } = contexto;
  soloDeCasa(lector, 'El recetario');
  const instantanea = await leer();
  const nombre = tituloDe(argumentos.nombre, 'nombre', TOPE_DE_NOMBRE);
  const hay = recetaPorNombre(instantanea, nombre);
  if (hay && argumentos.reemplazar !== true) {
    throw new Rechazo(`Ya hay una receta «${hay.nombre}». Pregunta si se cambia y, si es que sí, vuelve a llamar con reemplazar: true.`);
  }

  const ingredientes = deUnaVez(argumentos.ingredientes, 'ingredientes').map((dado) => {
    const uno = typeof dado === 'string' ? { nombre: dado } : dado || {};
    try {
      const limpio = limpiarIngrediente({ ...uno, nombre: tituloDe(uno.nombre, 'nombre', TOPE_DE_NOMBRE), ...medidaDe(uno), seccion: seccionDicha(uno.seccion, uno.nombre) });
      return { limpio, texto: textoDeArticulo({ ...limpio, nota: textoDe(uno.nota, 'nota', TOPE_DE_NOTA) || null }) };
    } catch (error) {
      if (!(error instanceof Rechazo)) throw error;
      throw new Rechazo(`«${uno.nombre || ''}»: ${error.message}`);
    }
  });
  const entero = (campo, tope) => {
    if (!llega(argumentos, campo) || argumentos[campo] === null) return null;
    const n = Number(argumentos[campo]);
    if (!Number.isInteger(n) || n < 1 || n > tope) throw new Rechazo(`«${campo}» es un número entero`);
    return n;
  };
  const enTexto = (lista, campo) => textoDe(
    (Array.isArray(lista) ? lista : []).map((l) => String(l ?? '').replace(/\s+/g, ' ').trim()).filter(Boolean).join('\n'),
    campo, TOPE_DE_RECETA,
  ) || null;

  const id = hay?.id || crypto.randomUUID();
  await escribir(contexto, [{
    tipo: 'receta',
    id,
    campos: {
      nombre: hay?.nombre || nombre,
      raciones: entero('raciones', 200),
      ingredientes: enTexto(ingredientes.map((i) => i.texto), 'ingredientes'),
      ingredientes_datos: ingredientes.map((i) => i.limpio),
      pasos: enTexto(argumentos.pasos, 'pasos'),
      tiempo: entero('minutos', 10000),
      ...(llega(argumentos, 'cuando') ? { cuando: textoDe(argumentos.cuando, 'cuando', 200) || null } : {}),
      como: textoDe(argumentos.como, 'como', TOPE_DE_NOMBRE) || null,
      nota: textoDe(argumentos.nota, 'nota') || null,
      para_invitados: argumentos.para_invitados === true ? 1 : 0,
      autor_id: hay?.autor_id || lector.id,
      activo: 1,
    },
  }]);
  const despues = await leer();
  const escrita = (despues.recetas || []).find((r) => r.id === id);
  return [hay ? 'Receta cambiada:' : 'Añadida al recetario:', detalleDeReceta(escrita)].join('\n');
}

// ---------------------------------------------------------- Las herramientas --

const LISTA = '«general», o una comida con invitados por su título, su día AAAA-MM-DD o su referencia evento:…';
const enumerado = (lista) => ({ type: 'string', enum: lista.map((x) => x.id) });
const cantidadEn = (descripcion) => ({ type: ['number', 'null'], exclusiveMinimum: 0, description: descripcion });

const COMO_SE_COMPRA = {
  lo_compramos: { type: 'boolean', description: 'Si entra en la compra de la comida. Sin decirlo, entra lo que no trae nadie o trae alguien de casa.' },
  para: { type: 'integer', minimum: 0, maximum: 200, description: 'Para cuántos se compra este plato, si no es para todos; 0 para volver a los comensales.' },
};

export function herramientasDeCompra(con) {
  return [
    {
      nombre: 'ver_compra',
      titulo: 'Ver la compra',
      descripcion: 'La lista de la compra: la General de la casa y la de cada comida con invitados que está por venir. Cada '
        + 'artículo lleva su referencia [compra:…], [ ] si falta y [x] si ya está comprado. Por defecto, todas las '
        + 'listas, por secciones y solo lo que falta. Solo para quien vive en casa.',
      entrada: {
        type: 'object',
        properties: {
          lista: cadena(`Qué lista: ${LISTA}. Sin ella, todas.`),
          agrupar: { type: 'string', enum: ['seccion', 'plato'], description: 'En una comida, por sección (por defecto) o por plato.' },
          con_lo_comprado: { type: 'boolean', description: 'true para ver también lo ya comprado.' },
        },
        additionalProperties: false,
      },
      anotaciones: LECTURA,
      hacer: con(verCompra),
    },
    {
      nombre: 'apuntar_compra',
      titulo: 'Añadir a la compra',
      descripcion: 'Añade uno o varios artículos a la compra, de una sola llamada. Ejemplo: «apunta leche y dos kilos de '
        + 'patatas» → articulos [{"nombre": "Leche"}, {"nombre": "Patatas", "cantidad": 2, "unidad": "kg"}]. Sin «lista» van '
        + 'a General. Lo que ya está pendiente no se duplica ni se le suma nada: vuelve la línea que hay, y la cantidad se '
        + 'cambia con editar_compra. Lo que constaba comprado vuelve a estar pendiente. Los artículos que no valen se '
        + 'cuentan aparte con su motivo. Para la compra de una comida, mira antes ver_menu, propón los ingredientes para sus '
        + 'comensales y añádelos solo cuando te digan que sí, cada uno con sus platos. Solo para quien vive en casa.',
      entrada: {
        type: 'object',
        properties: {
          articulos: {
            type: 'array',
            minItems: 1,
            maxItems: MAXIMO_DE_UNA_VEZ,
            description: 'Los artículos.',
            items: {
              type: 'object',
              properties: {
                nombre: cadena('Qué comprar, sin la cantidad: «Patatas».'),
                cantidad: cantidadEn('Cuánto, si se sabe.'),
                unidad: { ...enumerado(UNIDADES), description: 'La unidad de esa cantidad. Por defecto, ud (unidades).' },
                seccion: { ...enumerado(SECCIONES), description: 'La sección de la tienda. Sin ella se deduce del nombre.' },
                nota: cadena('Una nota corta: marca, corte, para qué.'),
                platos: { type: 'array', items: { type: 'string' }, description: 'En una comida, los platos de su menú para los que es.' },
              },
              required: ['nombre'],
              additionalProperties: false,
            },
          },
          lista: cadena(`A qué lista: ${LISTA}. Sin ella, General.`),
        },
        required: ['articulos'],
        additionalProperties: false,
      },
      anotaciones: ESCRITURA,
      hacer: con(apuntarCompra),
    },
    {
      nombre: 'editar_compra',
      titulo: 'Corregir un artículo de la compra',
      descripcion: 'Cambia un artículo de la compra: nombre, cantidad, unidad, sección, nota, platos o la lista en la que '
        + 'está. Solo se toca lo que se pasa. Se nombra por referencia o por su nombre; si el nombre encaja con varios, '
        + 'los devuelve para que preguntes. Solo para quien vive en casa.',
      entrada: {
        type: 'object',
        properties: {
          articulo: cadena('El artículo: su referencia compra:… o su nombre.'),
          nombre: cadena('El nombre nuevo.'),
          cantidad: cantidadEn('La cantidad nueva; null para quitarla.'),
          unidad: { ...enumerado(UNIDADES), description: 'La unidad nueva.' },
          seccion: { ...enumerado(SECCIONES), description: 'La sección nueva.' },
          nota: cadena('La nota entera; vacío para quitarla.'),
          platos: { type: 'array', items: { type: 'string' }, description: 'Los platos para los que es: la lista entera, que sustituye a la que había.' },
          lista: cadena(`Pasarlo a otra lista: ${LISTA}.`),
        },
        required: ['articulo'],
        additionalProperties: false,
      },
      anotaciones: SUSTITUYE,
      hacer: con(editarCompra),
    },
    {
      nombre: 'marcar_compra',
      titulo: 'Marcar como comprado',
      descripcion: 'Marca como comprados uno o varios artículos, o los desmarca con comprado: false. Se nombran por '
        + 'referencia o por su nombre: «ya he comprado la leche y el pan» → articulos ["leche", "pan"], sin consultar antes. '
        + 'Si un nombre encaja con varias líneas, esa no se marca y se devuelven para que preguntes cuál; las demás sí. '
        + 'Solo para quien vive en casa.',
      entrada: {
        type: 'object',
        properties: {
          articulos: {
            type: 'array', minItems: 1, maxItems: MAXIMO_DE_UNA_VEZ, items: { type: 'string' },
            description: 'Los artículos, por referencia compra:… o por nombre.',
          },
          comprado: { type: 'boolean', description: 'false para volver a dejarlos por comprar. Por defecto, true.' },
          lista: cadena(`Buscarlos solo en una lista: ${LISTA}. Sin ella, en General y en las comidas por venir.`),
        },
        required: ['articulos'],
        additionalProperties: false,
      },
      anotaciones: SUSTITUYE,
      hacer: con(marcarCompra),
    },
    {
      nombre: 'quitar_comprado',
      titulo: 'Quitar lo comprado de General',
      descripcion: 'Quita de la lista General todo lo que ya está comprado, como «Quitar lo comprado» en la aplicación. No '
        + 'toca lo que falta ni las listas de las comidas. Pregunta antes y llama con confirmado: true. Solo para quien '
        + 'vive en casa.',
      entrada: {
        type: 'object',
        properties: { confirmado: { type: 'boolean', description: 'true solo cuando quien habla ya ha dicho que sí.' } },
        additionalProperties: false,
      },
      anotaciones: SUSTITUYE,
      hacer: con(quitarComprado),
    },
    {
      nombre: 'ver_menu',
      titulo: 'Ver el menú de una comida',
      descripcion: 'El menú de una comida con invitados: los comensales, los platos por parte, quién trae cada uno, sus '
        + 'ingredientes si se saben y lo que falta por comprar. Es lo que hay que mirar antes de proponer su compra. Sin '
        + '«comida», la única que venga o la lista de las que vienen. Solo para quien vive en casa.',
      entrada: {
        type: 'object',
        properties: { comida: cadena('La comida: su título, su día AAAA-MM-DD o su referencia evento:….') },
        additionalProperties: false,
      },
      anotaciones: LECTURA,
      hacer: con(verMenu),
    },
    {
      nombre: 'apuntar_plato',
      titulo: 'Añadir un plato al menú',
      descripcion: 'Añade un plato al menú de una comida con invitados. Si se llama como una receta del recetario, se enlaza '
        + 'con ella. Con «lo_trae», si quien lo trae no es de casa no se compra nada para él, salvo que lo diga «lo_compramos». No añade ingredientes a la compra: eso '
        + 'es apuntar_compra. La comida se crea antes con apuntar_evento, tipo comida. Solo para quien vive en casa.',
      entrada: {
        type: 'object',
        properties: {
          comida: cadena('La comida: su título, su día AAAA-MM-DD o su referencia evento:….'),
          nombre: cadena('El plato: «Cordero al horno».'),
          parte: { ...enumerado(PARTES), description: 'La parte del menú. Por defecto, principal.' },
          orden: { type: 'integer', minimum: 1, description: 'En qué puesto va dentro de su parte. Por defecto, el último.' },
          receta: cadena('La receta del recetario, si no se llama igual que el plato.'),
          lo_trae: nombres('Quién lo trae, si no se hace en casa: nombres de Gente, una familia entera («los Ruiz») o «la casa», que es la casa donde se come.'),
          cantidad: cadena('Cuánto hay, como se diría: «2 kg», «3 bandejas». No añade nada a la compra.'),
          nota: cadena('Lo que haya que recordar de este plato.'),
          ...COMO_SE_COMPRA,
        },
        required: ['comida', 'nombre'],
        additionalProperties: false,
      },
      anotaciones: ESCRITURA,
      hacer: con(apuntarPlato),
    },
    {
      nombre: 'editar_plato',
      titulo: 'Cambiar un plato del menú',
      descripcion: 'Cambia un plato del menú de una comida: el nombre, la parte, el puesto, la receta enlazada, quién lo '
        + 'trae, cuánto hay, su nota, si entra en la compra o para cuántos. Solo se toca lo que se pasa. Para quitarlo del menú, borrar. Solo para quien vive en casa.',
      entrada: {
        type: 'object',
        properties: {
          ref: referencia('plato:…, que sale en ver_menu'),
          nombre: cadena('El nombre nuevo.'),
          parte: { ...enumerado(PARTES), description: 'La parte del menú.' },
          orden: { type: 'integer', minimum: 1, description: 'El puesto dentro de su parte.' },
          receta: cadena('La receta del recetario con la que se enlaza; vacío para soltarla.'),
          lo_trae: nombres('Quién lo trae, como en apuntar_plato y sustituyendo a los que hubiera; lista vacía si se hace en casa.'),
          cantidad: cadena('Cuánto hay; vacío para quitarlo.'),
          nota: cadena('La nota entera; vacía para quitarla.'),
          ...COMO_SE_COMPRA,
        },
        required: ['ref'],
        additionalProperties: false,
      },
      anotaciones: SUSTITUYE,
      hacer: con(editarPlato),
    },
    {
      nombre: 'ver_recetas',
      titulo: 'Ver el recetario',
      descripcion: 'El recetario de casa, el de Cenas y el de las comidas con invitados. Sin «receta», la lista; con ella, '
        + 'sus ingredientes, sus pasos y su nota. Solo para quien vive en casa.',
      entrada: {
        type: 'object',
        properties: { receta: cadena('El nombre de la receta.') },
        additionalProperties: false,
      },
      anotaciones: LECTURA,
      hacer: con(verRecetas),
    },
    {
      nombre: 'apuntar_receta',
      titulo: 'Escribir una receta',
      descripcion: 'Escribe una receta entera en el recetario: ingredientes con cantidades, pasos y nota. Con las raciones, '
        + 'la compra de una comida se ajusta a sus comensales. Si ya hay una con ese nombre no la cambia: pregunta y '
        + 'vuelve a llamar con reemplazar: true, que la sustituye entera. Para que un plato la use, receta en apuntar_plato '
        + 'o editar_plato. Solo para quien vive en casa.',
      entrada: {
        type: 'object',
        properties: {
          nombre: cadena('Cómo se llama.'),
          raciones: { type: 'integer', minimum: 1, description: 'Para cuántos son esas cantidades.' },
          ingredientes: {
            type: 'array',
            minItems: 1,
            maxItems: MAXIMO_DE_UNA_VEZ,
            description: 'Los ingredientes.',
            items: {
              type: 'object',
              properties: {
                nombre: cadena('Qué es, sin la cantidad: «Patatas».'),
                cantidad: cantidadEn('Cuánto, si se sabe.'),
                unidad: { ...enumerado(UNIDADES), description: 'La unidad. Por defecto, ud (unidades).' },
                seccion: { ...enumerado(SECCIONES), description: 'La sección de la tienda. Sin ella se deduce.' },
                nota: cadena('Cómo va: «picado fino». Se lee en la receta y no llega a la compra.'),
              },
              required: ['nombre'],
              additionalProperties: false,
            },
          },
          pasos: { type: 'array', items: { type: 'string' }, description: 'Los pasos, uno por elemento.' },
          cuando: cadena('Qué se hace cada día, si no se hace todo el mismo: «Hornear la víspera, regenerar el mismo día».'),
          minutos: { type: 'integer', minimum: 1, description: 'Lo que se tarda.' },
          como: cadena('Cómo se cocina, en una palabra: «Horno».'),
          nota: cadena('Una nota.'),
          para_invitados: { type: 'boolean', description: 'true si es de comidas con invitados: no se propone para las cenas de diario.' },
          reemplazar: { type: 'boolean', description: 'true para sustituir la que haya con ese nombre. Pregunta antes.' },
        },
        required: ['nombre', 'ingredientes'],
        additionalProperties: false,
      },
      anotaciones: SUSTITUYE,
      hacer: con(apuntarReceta),
    },
  ];
}

/** Los comensales que se dicen al apuntar o cambiar una comida. */
export function comensalesDichos(valor, tipoId) {
  if (valor === null || valor === '') return null;
  if (tipoId !== TIPO_COMIDA) throw new Rechazo('«comensales» es de una comida con invitados: tipo comida');
  const numero = Number(valor);
  if (!Number.isInteger(numero) || numero < 1 || numero > 200) throw new Rechazo('«comensales» es un número de personas');
  return numero;
}
