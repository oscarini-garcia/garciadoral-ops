/**
 * La cesta de la cabecera y el bloque de una comida con invitados: su menú, su repaso y su compra.
 *
 * Son tres pantallas (`specs/compra-y-comidas-con-invitados.md` §3 a §7). **La cesta** tiene dos listas: General, que es la de casa de
 * siempre, y la de cada comida que viene. **El bloque de la comida** va dentro
 * del detalle de su evento: comensales, menú y su compra. **Hacer la compra**
 * son dos pasos: qué platos y para cuántos, y el repaso, que enseña los ingredientes antes de añadirlos, porque una lista que se
 * llena sola es una lista que hay que revisar en la tienda.
 *
 * Una pantalla abierta no se repinta con lo que llega solo, así que las listas se
 * repintan solas al cambiar la instantánea, sin tocar la fila de escribir: el
 * que está escribiendo no pierde el foco porque otro marque la leche.
 */

import {
  avisar, botonIcono, campo, conVerbosAlDeslizar, el, enfocarAlAbrir, entrada, filaConFlecha, icono, seleccion,
  subirVerbos, vaciar,
} from '../ui.js';
import { abrirFormulario, abrirPantalla, cerrarFormulario } from '../pantallas.js';
import { compartir, toque } from '../native.js';
import { guardar, guardarVarios, pedirIngredientes, retirar, suscribir } from '../sincronizacion.js';
import { formatearFechaLarga, hoy, iso, parsearMomento } from '../semana.js';
import { leerVistaDeCompra, recordarElegidos, recordarVistaDeCompra } from '../almacen.js';
import { nuevoId } from '../modelo.js';
import {
  PARTES, SECCIONES, TIPO_COMIDA, TOPE_DE_CUANTO, TOPE_DE_NOMBRE, TOPE_DE_NOTA, TOPE_DE_NOTA_DE_PLATO, UNIDADES,
  articulosDe, comensalesDe, comidasDeLaCesta, edadesDe, edadesDelPlato, esComida, estaComprado, losQueTraen, menuDe, paraDeEdades, paraDelPlato, partirArticulo, racionesDeLaComida, repasoPorPlato, textoDeEdades,
  pendientes, platosDe, porPlato, porSeccion, quienLoTrae, seCompra, textoDeCantidad,
  textoParaCompartir,
} from '../compra-reglas.js';
import { filaDePagina } from './invitados.js';
import {
  TOPE_DE_COMENSALES, alAceptarElRepaso, alAnadir, alMarcar, alMover, alQuitarLoComprado, compraAntigua, componerRepaso,
  faltaDelPlato, hayCompra, huellaDeCompra, ordenDelUltimo, platosSinIngredientes,
} from '../compra.js';

import { abrirDetalleEvento, abrirFormularioEvento } from './semana.js';
import { abrirElegirReceta, abrirReceta } from './cenas.js';
import { abrirQuienViene } from './comensales.js';
import { campoDeQuienTrae } from './quien-lo-trae.js';
import { avisoDeOtrosAnios, filaDeComoFue, filaDeOtrosAnios, resumenDeOtrosAnios } from './celebraciones.js';

const cuantos = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;
const diaDe = (evento) => formatearFechaLarga(parsearMomento(evento.inicio));
const eventoPorId = (ctx, id) => (ctx.vista.datos.eventos || []).find((e) => e.id === id) || null;

/** Repinta un trozo de hoja cada vez que cambia la instantánea, mientras siga
 *  en pantalla. La aplicación se suscribe antes, así que `ctx.vista` ya es la nueva. */
function alCambiarLosDatos(nodo, pintar) {
  const dejar = suscribir(() => { if (nodo.isConnected) pintar(); else dejar(); });
  pintar();
}

/** Dos o tres posiciones en un segmentado. */
function segmentado(opciones, puesta, alElegir, etiqueta) {
  const nodo = el('div', { class: 'seg compra-seg', role: 'group', 'aria-label': etiqueta });
  for (const opcion of opciones) {
    nodo.append(el('button', {
      type: 'button', 'aria-pressed': opcion.id === puesta ? 'true' : 'false',
      onclick: () => {
        toque();
        for (const boton of nodo.children) boton.setAttribute('aria-pressed', boton.textContent === opcion.nombre ? 'true' : 'false');
        alElegir(opcion.id);
      },
    }, [opcion.nombre]));
  }
  return nodo;
}

const segmentadoDeVista = (alElegir) => segmentado(
  [{ id: 'plato', nombre: 'Por plato' }, { id: 'seccion', nombre: 'Por sección' }],
  leerVistaDeCompra(), (vista) => { recordarVistaDeCompra(vista); alElegir(); }, 'Cómo se ordena',
);

// ------------------------------------------------------------------- La cesta --

/** En qué lista se abrió la cesta la última vez, para volver a ella. */
let listaDeLaCesta = 'general';

/** La cesta, en General o en las comidas con invitados. */
export function abrirCesta(ctx, donde = listaDeLaCesta) {
  if (!hayCompra(ctx.vista.datos)) return;
  const nueva = botonIcono('mas', {
    etiqueta: 'Nueva comida o cena con invitados',
    onclick: () => { toque(); abrirFormularioEvento(ctx, { tipo: TIPO_COMIDA }); },
  });
  abrirPantalla('La compra', (cuerpo) => {
    const lista = el('div', { class: 'compra-hoja' });
    const elegir = (cual) => {
      listaDeLaCesta = cual;
      nueva.hidden = cual === 'general';
      vaciar(lista);
      if (cual === 'general') pintarGeneral(lista, ctx);
      else pintarConInvitados(lista, ctx);
    };
    cuerpo.append(
      segmentado([{ id: 'general', nombre: 'General' }, { id: 'invitados', nombre: 'Con invitados' }], donde, elegir, 'Qué lista'),
      lista,
    );
    elegir(donde);
  }, [nueva], { clave: 'cesta', otraVez: () => abrirCesta(ctx) });
}

function pintarGeneral(nodo, ctx) {
  const lista = el('div', { class: 'compra-lista' });
  nodo.append(filaDeEscribir(ctx, null, lista), lista);
  alCambiarLosDatos(lista, () => {
    const articulos = articulosDe(ctx.vista.datos);
    vaciar(lista);
    if (!articulos.length) lista.append(el('p', { class: 'vacio', texto: 'No hay nada apuntado.' }));
    pintarGrupos(lista, ctx, porSeccion(articulos));
    const verbos = [
      pendientes(articulos).length ? botonDeCompartir('La compra', () => articulosDe(ctx.vista.datos)) : null,
      articulos.some(estaComprado) ? el('button', {
        class: 'boton-mini', type: 'button',
        onclick: async () => {
          const cambios = alQuitarLoComprado(ctx.vista.datos);
          toque('media');
          await guardarVarios(cambios);
          avisar(cuantos(cambios.length, 'artículo quitado', 'artículos quitados'));
        },
      }, ['Quitar lo comprado']) : null,
    ].filter(Boolean);
    if (verbos.length) lista.append(el('div', { class: 'compra-verbos' }, verbos));
  });
}

function pintarConInvitados(nodo, ctx) {
  const lista = el('div', { class: 'compra-lista' });
  const vista = segmentadoDeVista(() => pintar());
  const pintar = () => {
    const datos = ctx.vista.datos;
    const comidas = comidasDeLaCesta(datos, iso(hoy()));
    vista.hidden = !comidas.some((e) => articulosDe(datos, e.id).length);
    vaciar(lista);
    if (!comidas.length) {
      lista.append(el('p', {
        class: 'vacio', texto: 'No hay ninguna comida con invitados por venir. Añade una y prepara aquí su compra.',
      }));
      return;
    }
    for (const evento of comidas) {
      const articulos = articulosDe(datos, evento.id);
      lista.append(el('div', { class: 'compra-comida' }, [
        el('button', {
          class: 'compra-comida-nombre', type: 'button',
          onclick: () => { toque(); abrirDe(evento, articulos); },
        }, [
          el('span', { class: 'cena-plato', texto: evento.titulo }),
          el('span', { class: 'cena-ninas', texto: `${diaDe(evento)} · ${articulos.length ? resumenDe(articulos) : sinCompraDe(datos, evento)}` }),
        ]),
        pendientes(articulos).length ? botonIcono('compartir', {
          etiqueta: `Compartir la compra de ${evento.titulo}`, tono: 'discreto',
          onclick: () => compartirCompra(evento.titulo, articulosDe(ctx.vista.datos, evento.id)),
        }) : null,
      ]));
      if (!articulos.length || compraAntigua(datos, evento)) lista.append(...verboDeCompra(ctx, evento, { mini: true }));
      if (articulos.length) pintarGrupos(lista, ctx, gruposDe(datos, evento.id));
    }
  };
  // Sin compra todavía se va a la hoja del evento, que es donde está el menú.
  const abrirDe = (evento, articulos) => (articulos.length
    ? abrirCompraDeComida(ctx, evento.id)
    : abrirDetalleEvento(evento.id, ctx));
  nodo.append(vista, lista);
  alCambiarLosDatos(lista, pintar);
}

const sinCompraDe = (datos, evento) => (menuDe(datos, evento.id).length ? 'sin compra todavía' : 'sin menú todavía');

/**
 * «Hacer la compra» o, si ya la hay, «Actualizar la compra», con el aviso de que
 * algo ha cambiado. Se llama igual en la cesta, en la comida y en su compra
 * (`specs/propuesta-compra-desde-la-comida.html`, A1). Sin platos no hay de qué.
 */
function verboDeCompra(ctx, evento, { mini = false } = {}) {
  const datos = ctx.vista.datos;
  if (!menuDe(datos, evento.id).length) return [];
  const hecha = articulosDe(datos, evento.id).length > 0;
  const boton = el('button', {
    class: mini ? 'boton-mini' : 'boton crecer', type: 'button', onclick: () => { toque(); hacerLaCompra(ctx, evento.id); },
  }, [hecha ? 'Actualizar la compra' : 'Hacer la compra']);
  return [
    hecha && compraAntigua(datos, evento)
      ? el('p', { class: 'pista compra-antigua', 'data-tono': 'aviso', texto: 'Con el menú y los comensales de ahora, hay cosas de la compra por ajustar.' }) : null,
    el('div', { class: mini ? 'compra-verbos compra-hacer' : 'acciones en-su-sitio comida-verbos' }, [boton]),
  ].filter(Boolean);
}

const resumenDe = (articulos) => (pendientes(articulos).length
  ? `${pendientes(articulos).length} por comprar` : 'todo comprado');

function gruposDe(datos, eventoId) {
  const articulos = articulosDe(datos, eventoId);
  return leerVistaDeCompra() === 'seccion' ? porSeccion(articulos) : porPlato(articulos, menuDe(datos, eventoId));
}

/** La compra de una sola comida, que es a donde se llega desde su evento. */
export function abrirCompraDeComida(ctx, eventoId) {
  const evento = eventoPorId(ctx, eventoId);
  if (!evento) return;
  abrirPantalla(evento.titulo, (cuerpo) => {
    const lista = el('div', { class: 'compra-lista' });
    const pie = el('p', { class: 'pista' });
    const pintar = () => {
      const articulos = articulosDe(ctx.vista.datos, eventoId);
      const fresco = eventoPorId(ctx, eventoId) || evento;
      const antigua = compraAntigua(ctx.vista.datos, fresco);
      pie.textContent = `${diaDe(evento)}${articulos.length ? ` · ${resumenDe(articulos)}` : ''}`;
      vaciar(lista);
      if (!articulos.length) lista.append(el('p', { class: 'vacio', texto: 'No hay nada apuntado para esta comida.' }));
      if (!articulos.length || antigua) lista.append(...verboDeCompra(ctx, fresco, { mini: antigua }));
      pintarGrupos(lista, ctx, gruposDe(ctx.vista.datos, eventoId));
      if (pendientes(articulos).length) {
        lista.append(el('div', { class: 'compra-verbos' }, [
          botonDeCompartir(evento.titulo, () => articulosDe(ctx.vista.datos, eventoId)),
        ]));
      }
      if (articulos.length && !antigua) lista.append(...verboDeCompra(ctx, fresco, { mini: true }));
    };
    // Desde la cesta se entra aquí, y el menú está en la pantalla de la comida.
    const alMenu = el('div', { class: 'grupo' }, [
      filaConFlecha('Menú y comensales', () => { toque(); abrirDetalleEvento(eventoId, ctx); }),
    ]);
    cuerpo.append(pie, alMenu, segmentadoDeVista(pintar), filaDeEscribir(ctx, eventoId, lista), lista);
    alCambiarLosDatos(lista, pintar);
  }, [], { clave: `compra:${eventoId}`, otraVez: () => abrirCompraDeComida(ctx, eventoId) });
}

const compartirCompra = async (titulo, articulos) => {
  toque();
  await compartir({ titulo, texto: textoParaCompartir(titulo, articulos) });
};

const botonDeCompartir = (titulo, articulos) => el('button', {
  class: 'boton-mini adjuntos-boton', type: 'button', onclick: () => compartirCompra(titulo, articulos()),
}, [icono('compartir'), 'Compartir lo que falta']);

/** Se escribe, Intro y a por el siguiente. Lo que ya estaba no se repite: se
 *  señala su línea. */
function filaDeEscribir(ctx, eventoId, lista) {
  const input = entrada({
    placeholder: 'Añadir a la compra…', maxlength: TOPE_DE_NOMBRE, enterkeyhint: 'done', autocomplete: 'off',
    'aria-label': 'Añadir a la compra',
  });
  const confirmar = el('button', { class: 'fila-confirmar', type: 'button', 'aria-label': 'Añadir', hidden: true }, ['+']);
  const anadir = async () => {
    const hecho = alAnadir(ctx.vista.datos, input.value, { eventoId, yo: ctx.vista.yo.id });
    if (!hecho) return;
    input.value = '';
    confirmar.hidden = true;
    toque();
    if (hecho.cambio) await guardar(hecho.cambio.tipo, hecho.cambio.id, hecho.cambio.campos);
    if (hecho.yaEstaba) avisar('Ya estaba en la lista');
    senalar(lista, hecho.id);
    input.focus({ preventScroll: true });
  };
  confirmar.onclick = anadir;
  input.addEventListener('input', () => { confirmar.hidden = !input.value.trim(); });
  input.addEventListener('keydown', (evento) => {
    if (evento.key === 'Enter') { evento.preventDefault(); anadir(); }
  });
  return el('div', { class: 'fila-escribir compra-escribir', 'data-clase': 'llevar' }, [
    input, el('div', { class: 'fila-escribir-verbos' }, [confirmar]),
  ]);
}

function senalar(lista, id) {
  const fila = lista.querySelector(`[data-articulo="${id}"]`);
  if (!fila) return;
  fila.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  fila.dataset.senalada = 'si';
  setTimeout(() => { delete fila.dataset.senalada; }, 1600);
}

function pintarGrupos(nodo, ctx, grupos) {
  for (const grupo of grupos) {
    nodo.append(el('div', { class: 'grupo compra-grupo' }, [
      el('p', { class: 'grupo-titulo', texto: grupo.nombre }),
      el('div', { class: 'acordeon-lista' }, grupo.articulos.map((a) => filaDeArticulo(a, ctx))),
    ]));
  }
}

function filaDeArticulo(articulo, ctx) {
  const comprado = estaComprado(articulo);
  const cantidad = textoDeCantidad(articulo.cantidad, articulo.unidad);
  const fila = el('div', { class: 'llevar compra-articulo', 'data-hecho': comprado ? 'si' : null, 'data-articulo': articulo.id }, [
    el('div', { class: 'llevar-cuerpo' }, [
      el('button', {
        class: 'llevar-casilla', type: 'button', role: 'checkbox', 'aria-checked': comprado ? 'true' : 'false',
        'aria-label': `${articulo.nombre}, comprado`,
        onclick: () => {
          toque();
          const cambio = alMarcar(articulo, ctx.vista.yo.id);
          guardar(cambio.tipo, cambio.id, cambio.campos);
        },
      }, [comprado ? icono('visto') : null]),
      el('button', {
        class: 'compra-texto', type: 'button', onclick: () => { toque(); abrirArticulo(ctx, articulo.id); },
      }, [
        el('span', { class: 'llevar-titulo', texto: articulo.nombre }),
        articulo.nota ? el('span', { class: 'compra-nota', texto: articulo.nota }) : null,
      ]),
    ]),
    cantidad ? el('span', { class: 'compra-cantidad', texto: cantidad }) : null,
  ]);
  return conVerbosAlDeslizar(fila, [quitarArticulo(articulo.id)]);
}

const quitarArticulo = (id, despues = () => {}) => botonIcono('borrar', {
  etiqueta: 'Quitar de la compra', tono: 'peligro',
  onclick: async () => {
    await retirar('compra', id);
    toque('media');
    avisar('Quitado de la compra');
    despues();
  },
});

// ---------------------------------------------------------------- El artículo --

/** Un artículo abierto: todo lo suyo, y quitarlo. */
function abrirArticulo(ctx, id) {
  const articulo = (ctx.vista.datos.compras || []).find((a) => a.id === id);
  if (!articulo) return;
  abrirFormulario(articulo.nombre, (cuerpo) => {
    const nombre = entrada({ value: articulo.nombre, maxlength: TOPE_DE_NOMBRE });
    const cantidad = entrada({
      value: articulo.cantidad === null || articulo.cantidad === undefined ? '' : String(articulo.cantidad).replace('.', ','),
      inputmode: 'decimal',
    });
    const unidad = seleccion(UNIDADES.map((u) => ({ valor: u.id, texto: u.nombre })), articulo.unidad || 'ud');
    const seccion = seleccion(SECCIONES.map((s) => ({ valor: s.id, texto: s.nombre })), articulo.seccion || 'otros');
    const nota = entrada({ value: articulo.nota || '', maxlength: TOPE_DE_NOTA });
    cuerpo.append(
      campo('Nombre', nombre),
      el('div', { class: 'compra-medida' }, [campo('Cantidad', cantidad), campo('Unidad', unidad)]),
      campo('Sección', seccion),
      campo('Nota', nota),
    );

    // Para qué platos es, solo en una comida que los tenga.
    const menu = articulo.evento_id ? menuDe(ctx.vista.datos, articulo.evento_id) : [];
    const elegidos = new Set(platosDe(articulo).filter((p) => menu.some((m) => m.id === p)));
    if (menu.length) {
      cuerpo.append(campo('Para', el('div', { class: 'opciones', role: 'group', 'aria-label': 'Para qué platos' }, menu.map((p) => {
        const boton = el('button', {
          class: 'opcion', type: 'button', 'aria-pressed': elegidos.has(p.id) ? 'true' : 'false',
          onclick: () => {
            if (!elegidos.delete(p.id)) elegidos.add(p.id);
            boton.setAttribute('aria-pressed', elegidos.has(p.id) ? 'true' : 'false');
          },
        }, [p.nombre]);
        return boton;
      }))));
    }

    cuerpo.append(el('div', { class: 'acciones' }, [
      el('button', {
        class: 'boton crecer', type: 'button',
        onclick: async () => {
          if (!nombre.value.trim()) { avisar('Ponle un nombre'); return; }
          const cuanto = cantidad.value.trim() ? numeroDe(cantidad.value) : null;
          if (cantidad.value.trim() && !(cuanto > 0)) { avisar('La cantidad es un número'); return; }
          const campos = {
            nombre: nombre.value.trim(), cantidad: cuanto, unidad: cuanto === null ? null : unidad.value,
            seccion: seccion.value, nota: nota.value.trim() || null, platos: [...elegidos],
          };
          // Lo corregido a mano deja de ser del repaso, que ya no lo toca.
          if (campos.nombre !== articulo.nombre || campos.cantidad !== (articulo.cantidad ?? null)
            || campos.unidad !== (articulo.unidad ?? null)) campos.origen = 'mano';
          await guardar('compra', id, campos);
          toque('media');
          cerrarFormulario();
        },
      }, ['Guardar']),
    ]));
  }, [quitarArticulo(id, cerrarFormulario)]);
}

// ------------------------------------------------------- La comida en su evento --

/** ¿Lleva la hoja de este evento el bloque de la comida? */
export const llevaBloqueDeComida = (datos, evento) => hayCompra(datos) && evento.origen === 'manual' && esComida(datos, evento);

export function bloqueDeComida(evento, ctx) {
  const nodo = el('div', { class: 'comida' });
  alCambiarLosDatos(nodo, () => {
    const datos = ctx.vista.datos;
    const fresco = eventoPorId(ctx, evento.id) || evento;
    const menu = menuDe(datos, evento.id);
    const articulos = articulosDe(datos, evento.id);
    vaciar(nodo);

    const comoFue = filaDeComoFue(ctx, fresco);
    if (comoFue) nodo.append(comoFue);
    nodo.append(el('div', { class: 'grupo' }, [
      filaConFlecha('Quién viene', () => { toque(); abrirQuienViene(ctx, evento.id); }, { nota: notaDeQuienViene(ctx, fresco) }),
      filaConFlecha('Compra', () => abrirCompraDeComida(ctx, evento.id), { nota: articulos.length ? resumenDe(articulos) : 'Sin hacer' }),
      filaDePagina(fresco, ctx),
      filaDeOtrosAnios(ctx, fresco),
    ]), ...verboDeCompra(ctx, fresco, { mini: true }));

    const partes = PARTES.map((p) => ({ ...p, platos: menu.filter((m) => m.parte === p.id) })).filter((p) => p.platos.length);
    nodo.append(el('div', { class: 'grupo' }, [
      el('p', { class: 'grupo-titulo', texto: 'Menú' }),
      ...partes.map((parte) => el('div', { class: 'comida-parte' }, [
        el('p', { class: 'comida-parte-nombre', texto: parte.nombre }),
        el('div', { class: 'acordeon-lista' }, parte.platos.map((p) => filaDePlato(p, ctx))),
      ])),
      el('button', {
        class: 'fila-nueva', type: 'button', onclick: () => { toque(); abrirPlato(ctx, evento.id, null); },
      }, ['+ Un plato']),
    ]));
  });
  return nodo;
}

/** Cuántos son, contando a quien viene sin nombre. Se cambia dentro. */
function notaDeQuienViene(ctx, evento) {
  const son = comensalesDe(evento) || ctx.vista.participantes(evento).length;
  return son ? `${son} ${son === 1 ? 'comensal' : 'comensales'}` : 'Elegir';
}

function filaDePlato(plato, ctx) {
  const faltan = faltaDelPlato(ctx.vista.datos, plato).length;
  const pie = [plato.cantidad, quienLoTrae(ctx.vista.datos, plato), faltan ? `${faltan} por comprar` : null].filter(Boolean).join(' · ');
  const antes = resumenDeOtrosAnios(ctx.vista.datos, plato);
  return el('button', {
    class: 'comida-plato', type: 'button', onclick: () => { toque(); abrirPlato(ctx, plato.evento_id, plato.id); },
  }, [
    el('span', { class: 'cena-plato', texto: plato.nombre }),
    pie ? el('span', { class: 'cena-ninas', texto: pie }) : null,
    antes ? el('span', { class: 'cena-ninas otros-anios', texto: antes }) : null,
  ]);
}

/** La parte con la que se abre un plato nuevo: la del último que se añadió. */
let ultimaParte = 'principal';

function abrirPlato(ctx, eventoId, id) {
  const datos = ctx.vista.datos;
  const plato = id ? (datos.platos || []).find((p) => p.id === id) : null;
  const recetas = (datos.recetas || []).filter((r) => r.activo !== false && r.activo !== 0);

  abrirFormulario(plato ? plato.nombre : 'Un plato', (cuerpo, capa) => {
    const lista = el('datalist', { id: 'platosDelRecetario' },
      [...new Set(recetas.map((r) => r.nombre))].sort((a, b) => a.localeCompare(b, 'es')).map((n) => el('option', { value: n })));
    const nombre = entrada({ value: plato?.nombre || '', maxlength: TOPE_DE_NOMBRE, list: 'platosDelRecetario', autocomplete: 'off' });
    if (!plato) enfocarAlAbrir(nombre);
    const loTrae = campoDeQuienTrae(ctx, { eventoId, elegidos: losQueTraen(plato), escrito: plato?.lo_trae });
    const cantidad = entrada({ value: plato?.cantidad || '', maxlength: TOPE_DE_CUANTO, placeholder: '2 kg, 3 bandejas' });
    const nota = el('textarea', { rows: '2', maxlength: TOPE_DE_NOTA_DE_PLATO });
    nota.value = plato?.nota || '';

    let parte = plato?.parte || ultimaParte;
    const partes = el('div', { class: 'opciones', role: 'group', 'aria-label': 'Parte del menú' });
    const pintarPartes = () => {
      vaciar(partes);
      for (const p of PARTES) {
        partes.append(el('button', {
          class: 'opcion', type: 'button', 'aria-pressed': p.id === parte ? 'true' : 'false',
          onclick: () => { parte = p.id; pintarPartes(); },
        }, [p.nombre]));
      }
    };
    pintarPartes();

    cuerpo.append(lista, campo('Qué', nombre), campo('Cantidad', cantidad), campo('Parte', partes),
      loTrae.nodo, campo('Nota', nota), avisoDeOtrosAnios(ctx, nombre));

    // La receta se abre encima, y al volver sigue aquí lo que estuviera a medias.
    // Sin ella la fila es la misma y dice «Añadir»
    // (`specs/propuesta-receta-en-un-plato.html`, A1).
    let enlazada = false;
    let otraCompra = false;
    // Lo que la receta enseña y corrige de este plato: arranca de lo que haya
    // escrito aquí, y al guardarla lo deja también en estos campos.
    const delPlato = {
      plato: {
        id, nombre: nombre.value.trim() || plato?.nombre, dia: String(eventoPorId(ctx, eventoId)?.inicio || '').slice(0, 10),
        leer: () => ({ cantidad: cantidad.value.trim(), nota: nota.value.trim() }),
        alGuardar: async (nuevo) => {
          if (nuevo.cantidad !== cantidad.value.trim() || nuevo.nota !== nota.value.trim()) {
            cantidad.value = nuevo.cantidad;
            nota.value = nuevo.nota;
            await guardar('plato', id, { cantidad: nuevo.cantidad || null, nota: nuevo.nota || null });
          }
          // La compra no cambia sola: si ya estaba hecha, se ofrece repasarla.
          otraCompra ||= nuevo.otrasCantidades && articulosDe(ctx.vista.datos, eventoId).length > 0;
          pintarReceta();
        },
      },
      comensales: comensalesDe(eventoPorId(ctx, eventoId)),
    };
    const deReceta = el('div', { class: 'grupo' });
    const pintarReceta = () => {
      const fresco = (ctx.vista.datos.platos || []).find((p) => p.id === id);
      const suya = (ctx.vista.datos.recetas || [])
        .find((r) => r.id === fresco?.receta_id && r.activo !== false && r.activo !== 0);
      const enlazar = async (recetaId) => {
        enlazada = true;
        await guardar('plato', id, { receta_id: recetaId, raciones: null, ingredientes_datos: null });
        pintarReceta();
        avisar(recetaId ? 'Receta añadida al plato' : 'El plato se queda sin receta');
      };
      vaciar(deReceta);
      if (suya) {
        deReceta.append(
          filaConFlecha('Receta', () => {
            // Pudo quitarse del recetario desde aquí mismo.
            if ((ctx.vista.datos.recetas || []).some((r) => r.id === suya.id && r.activo !== false && r.activo !== 0)) abrirReceta(ctx, suya.id, delPlato);
            else pintarReceta();
          }, { nota: suya.nombre }),
          filaConFlecha('Cambiar de receta', () => abrirElegirReceta(ctx, { actual: suya.id, alElegir: enlazar })),
        );
      } else {
        deReceta.append(filaConFlecha('Receta', () => {
          toque();
          abrirReceta(ctx, null, {
            ...delPlato, plato: { ...delPlato.plato, nombre: nombre.value.trim() }, alElegir: enlazar,
          });
        }, { nota: 'Añadir' }));
      }
      if (otraCompra) {
        deReceta.append(
          filaConFlecha('Actualizar la compra', () => { toque(); otraCompra = false; pintarReceta(); hacerLaCompra(ctx, eventoId); }),
          el('p', { class: 'pista', texto: 'La receta ha cambiado, y la compra de esta comida ya estaba hecha.' }),
        );
      }
    };
    if (plato) {
      pintarReceta();
      cuerpo.append(deReceta);
    }

    if (plato) {
      const hermanos = menuDe(datos, eventoId).filter((p) => p.parte === plato.parte);
      const puesto = hermanos.findIndex((p) => p.id === id);
      // Lo cambiado en el formulario se guarda antes, que moverlo lo cierra.
      const mover = (haciaArriba) => async () => {
        toque();
        if (!(await guardarPlato())) return;
        const fresco = (ctx.vista.datos.platos || []).find((p) => p.id === id) || plato;
        await guardarVarios(alMover(ctx.vista.datos, fresco, haciaArriba));
        cerrarFormulario();
      };
      if (hermanos.length > 1) {
        cuerpo.append(el('div', { class: 'compra-verbos' }, [
          el('button', { class: 'boton-mini', type: 'button', disabled: puesto === 0, onclick: mover(true) }, ['Subir']),
          el('button', { class: 'boton-mini', type: 'button', disabled: puesto === hermanos.length - 1, onclick: mover(false) }, ['Bajar']),
        ]));
      }
    }

    const guardarPlato = async () => {
      const texto = nombre.value.trim();
      if (!texto) { avisar('Ponle un nombre'); nombre.focus(); return false; }
      const campos = {
        nombre: texto, parte, ...loTrae.campos(),
        cantidad: cantidad.value.trim() || null, nota: nota.value.trim() || null,
      };
      if (!plato || (texto !== plato.nombre && !enlazada)) {
        // Otro nombre es otro plato: su receta es la que se llame igual, si la hay.
        campos.receta_id = recetas.find((r) => r.nombre.trim().toLocaleLowerCase('es') === texto.toLocaleLowerCase('es'))?.id || null;
        campos.raciones = null;
        campos.ingredientes_datos = null;
      }
      // Si cambia quién lo trae, lo elegido para el de antes ya no vale.
      if (plato && (campos.lo_trae || null) !== (plato.lo_trae || null)) campos.se_compra = null;
      if (!plato || parte !== plato.parte) campos.orden = ordenDelUltimo(ctx.vista.datos, eventoId, parte);
      if (!plato) Object.assign(campos, { evento_id: eventoId, autor_id: ctx.vista.yo.id, activo: 1 });
      ultimaParte = parte;
      await guardar('plato', id || nuevoId(), campos);
      recordarElegidos('plato', loTrae.ids());
      toque('media');
      return true;
    };

    cuerpo.append(el('div', { class: 'acciones' }, [
      el('button', { class: 'boton crecer', type: 'button', onclick: async () => { if (await guardarPlato()) cerrarFormulario(); } }, [plato ? 'Guardar' : 'Añadir']),
      plato ? null : el('button', {
        class: 'boton', 'data-tono': 'discreto', type: 'button',
        onclick: async () => {
          if (!(await guardarPlato())) return;
          avisar(`Añadido: ${nombre.value.trim()}`);
          nombre.value = '';
          nombre.dispatchEvent(new Event('input'));
          for (const otro of [cantidad, nota]) otro.value = '';
          loTrae.vaciar();
          capa.antes = null;
          nombre.focus();
        },
      }, ['Y otro']),
    ]));
  }, [plato ? botonIcono('borrar', {
    etiqueta: 'Quitar del menú', tono: 'peligro',
    onclick: async () => {
      const suyos = faltaDelPlato(ctx.vista.datos, plato).length;
      await retirar('plato', id);
      toque('media');
      avisar(suyos ? 'Quitado del menú; actualiza la compra para ajustarla' : 'Quitado del menú');
      cerrarFormulario();
    },
  }) : null]);
}

// ----------------------------------------------------------- Hacer la compra --

const QUE_COMPRAIS = 'que-comprais';

/**
 * El primer paso: qué platos entran y para cuántos
 * (`specs/propuesta-compra-desde-la-comida.html`, B1 y C1).
 *
 * Cada toque se guarda en su plato, así que la próxima vez viene como se dejó y
 * salir no pregunta nada. Vienen marcados los que no trae nadie y los de casa.
 */
function hacerLaCompra(ctx, eventoId) {
  if (!eventoPorId(ctx, eventoId)) return;
  abrirFormulario('Qué compráis', (cuerpo) => {
    const nodo = el('div', { class: 'compra-hoja compra-platos' });
    let guardando = null;
    // Delante, lo que viene marcado; y el orden no se mueve mientras se elige.
    const alAbrir = menuDe(ctx.vista.datos, eventoId);
    const orden = [true, false].flatMap((entra) => alAbrir.filter((p) => seCompra(ctx.vista.datos, p) === entra)).map((p) => p.id);
    const cambiar = (id, campos) => { guardando = guardar('plato', id, campos); return guardando; };

    const filaDeQue = (plato, evento, datos, comensales, sinSaber) => {
      const entra = seCompra(datos, plato);
      const para = entra && comensales ? quienLoCome(datos, evento, plato) : null;
      const pie = [
        plato.cantidad ? `Menú: ${plato.cantidad}` : null, quienLoTrae(datos, plato),
        entra && sinSaber.has(plato.id) ? 'Lo calcula la IA' : null,
      ].filter(Boolean).join(' · ');
      const alternar = () => { toque(); cambiar(plato.id, { se_compra: entra ? 0 : 1 }); };
      return el('div', { class: 'llevar compra-articulo compra-repaso', 'data-marcada': entra ? 'si' : 'no' }, [
        el('div', { class: 'llevar-cuerpo' }, [
          el('button', {
            class: 'llevar-casilla', type: 'button', role: 'checkbox', 'aria-checked': entra ? 'true' : 'false',
            'aria-label': `Comprar ${plato.nombre}`, onclick: alternar,
          }, [entra ? icono('visto') : null]),
          el('button', { class: 'compra-texto', type: 'button', tabindex: '-1', onclick: alternar }, [
            el('span', { class: 'llevar-titulo', texto: plato.nombre }),
            pie ? el('span', { class: 'compra-nota', texto: pie }) : null,
            para?.texto ? el('span', { class: 'compra-nota', texto: para.texto }) : null,
          ]),
        ]),
        para ? el('button', {
          class: 'compra-cuantos', type: 'button', 'aria-label': `Quién come ${plato.nombre}: ${para.texto || para.total}`,
          onclick: () => { toque(); abrirQuienLoCome(ctx, eventoId, plato.id); },
        }, [String(para.total)]) : null,
      ]);
    };

    const pintar = () => {
      if (!nodo.isConnected && nodo.childNodes.length) return;
      const datos = ctx.vista.datos;
      const evento = eventoPorId(ctx, eventoId);
      if (!evento) return;
      const comensales = comensalesDe(evento);
      const sinSaber = new Set(platosSinIngredientes(datos, eventoId).map((p) => p.id));
      vaciar(nodo).append(
        el('div', { class: 'grupo' }, [
          filaConFlecha('Quién viene', () => { toque(); abrirQuienViene(ctx, eventoId); }, { nota: notaDeQuienViene(ctx, evento) }),
        ]),
        el('p', { class: 'pista', texto: 'Marca los platos que compráis. Toca la cifra para decir quién come cada uno.' }),
        el('div', { class: 'grupo compra-grupo' }, [
          el('div', { class: 'acordeon-lista' }, menuDe(datos, eventoId)
            .sort((a, b) => orden.indexOf(a.id) - orden.indexOf(b.id)).map((p) => filaDeQue(p, evento, datos, comensales, sinSaber))),
        ]),
      );
    };

    cuerpo.append(nodo, el('div', { class: 'acciones' }, [
      el('button', {
        class: 'boton crecer', type: 'button',
        onclick: async () => {
          await guardando;
          const evento = eventoPorId(ctx, eventoId);
          if (!comensalesDe(evento)) {
            // Con gente elegida y sin cifra, son los que tienen nombre.
            const conNombre = ctx.vista.participantes(evento).length;
            if (!conNombre) { avisar('Di antes quién viene'); return; }
            await guardar('evento', eventoId, { extra: { ...(evento.extra || {}), comensales: conNombre } });
          }
          toque();
          abrirRepaso(ctx, eventoId);
        },
      }, ['Seguir']),
    ]));
    alCambiarLosDatos(nodo, pintar);
  }, [], { clave: QUE_COMPRAIS, guardaSolo: true });
}

/** Para quién es un plato en la compra: lo dicho en él, las raciones puestas a
 *  mano antes de la 2.21.0 o desde Claude, o los de la comida. */
function quienLoCome(datos, evento, plato) {
  const suyo = edadesDelPlato(plato);
  if (!suyo && Number(plato.para) > 0) return { total: Number(plato.para), texto: `Puesto a mano: ${cuantos(Number(plato.para), 'ración', 'raciones')} de adulto` };
  const reparto = suyo || edadesDe(datos, evento);
  return { total: reparto.adultos + reparto.adolescentes + reparto.ninos, texto: textoDeEdades(reparto) };
}

/** Quién come un plato, por edades. Se guarda en el plato a cada toque
 *  (`specs/propuesta-quien-viene-aspecto.html`, D3). */
function abrirQuienLoCome(ctx, eventoId, platoId) {
  const platoAhora = () => (ctx.vista.datos.platos || []).find((p) => p.id === platoId);
  if (!platoAhora()) return;
  abrirFormulario(platoAhora().nombre, (cuerpo) => {
    const nodo = el('div', { class: 'compra-hoja' });
    cuerpo.append(nodo);
    alCambiarLosDatos(nodo, () => {
      const datos = ctx.vista.datos;
      const plato = platoAhora();
      const evento = eventoPorId(ctx, eventoId);
      if (!plato || !evento) return;
      const aMano = Number(plato.para) > 0;
      const reparto = edadesDelPlato(plato) || edadesDe(datos, evento);
      const son = reparto.adultos + reparto.adolescentes + reparto.ninos;
      const fila = (clave, nombre) => {
        const poner = (n) => {
          toque();
          const nuevo = { adultos: reparto.adultos, adolescentes: reparto.adolescentes, ninos: reparto.ninos, [clave]: n };
          guardar('plato', platoId, { para: paraDeEdades(nuevo), para_edades: nuevo });
        };
        return el('div', { class: 'fila-ajuste fila-quieta' }, [
          el('span', { class: 'fila-ajuste-nombre', texto: nombre }),
          el('div', { class: 'paso comida-paso' }, [
            el('button', { type: 'button', 'aria-label': `${nombre}: uno menos`, disabled: !reparto[clave] || son <= 1, onclick: () => poner(reparto[clave] - 1) }, ['−']),
            el('span', { class: 'comida-cuantos', texto: String(reparto[clave]) }),
            el('button', { type: 'button', 'aria-label': `${nombre}: uno más`, disabled: son >= TOPE_DE_COMENSALES, onclick: () => poner(reparto[clave] + 1) }, ['+']),
          ]),
        ]);
      };
      const raciones = Math.max(1, Math.round(paraDelPlato(plato, datos, comensalesDe(evento), undefined, racionesDeLaComida(datos, evento) || undefined)));
      vaciar(nodo).append(...[
        el('div', { class: 'grupo' }, [fila('adultos', 'Adultos'), fila('adolescentes', 'Adolescentes'), fila('ninos', 'Niños')]),
        el('p', { class: 'pista', texto: `Se compra para ${cuantos(raciones, 'ración', 'raciones')} de adulto.${
          plato.cantidad ? (aMano ? ` El menú dice «${plato.cantidad}», pero manda lo que pongas aquí.`
            : ` Sale de lo que dice el menú, «${plato.cantidad}»; si cambias quién lo come, manda lo que pongas aquí.`) : ''}` }),
        aMano ? el('button', {
          class: 'enlace-discreto', type: 'button',
          onclick: () => { toque(); guardar('plato', platoId, { para: null, para_edades: null }); },
        }, ['Volver a los de la comida']) : null,
      ].filter(Boolean));
    });
  }, [], { guardaSolo: true });
}

/** Lo que ha calculado la IA y aún no se ha aceptado, por lo que se le pidió:
 *  salir del repaso a medias no obliga a pedirlo otra vez. */
const calculado = new Map();
const claveDeCalculo = (datos, evento, plato) => JSON.stringify([
  plato.id, plato.nombre, plato.cantidad || null, plato.receta_id || null,
  (datos.recetas || []).find((r) => r.id === plato.receta_id)?.ingredientes || null, comensalesDe(evento),
]);

function abrirRepaso(ctx, eventoId) {
  if (!eventoPorId(ctx, eventoId)) return;
  abrirFormulario('Repasar la compra', (cuerpo, capa) => {
    const nodo = el('div', { class: 'compra-hoja' });
    cuerpo.append(nodo);
    const preparar = async () => {
      const propuestos = new Map();
      const claves = new Map();
      const faltan = platosSinIngredientes(ctx.vista.datos, eventoId).filter((p) => {
        const clave = claveDeCalculo(ctx.vista.datos, eventoPorId(ctx, eventoId), p);
        claves.set(p.id, clave);
        if (calculado.has(clave)) propuestos.set(p.id, calculado.get(clave));
        return !calculado.has(clave);
      });
      let motivo = null;
      if (faltan.length) {
        vaciar(nodo).append(el('p', { class: 'vacio', role: 'status', texto: 'Calculando los ingredientes…' }));
        try {
          for (const p of await pedirIngredientes(eventoId, faltan.map((x) => x.id))) {
            if (!p.ingredientes.length) continue;
            propuestos.set(p.plato_id, p.ingredientes);
            calculado.set(claves.get(p.plato_id), p.ingredientes);
          }
        } catch (error) {
          motivo = navigator.onLine === false ? 'no hay conexión' : (error.message || String(error));
        }
        if (!nodo.isConnected) return;
      }
      pintarRepaso(nodo, ctx, eventoId, {
        propuestos, motivo, volver: () => cerrarFormulario({ y: QUE_COMPRAIS }), otraVez: preparar,
        // Cambiar el orden no es cambiar la compra.
        alOrdenar: (cambiado) => { capa.antes = cambiado ? '' : null; },
      });
      // Las líneas llegan más tarde que la barra, y su verbo sube cuando están.
      subirVerbos(nodo, capa.nodo.querySelector('.barra-derecha'));
      // Lo que acaba de llegar no lo ha escrito nadie: salir ahora no pregunta.
      capa.antes = null;
    };
    preparar();
  });
}

function pintarRepaso(nodo, ctx, eventoId, { propuestos, motivo, volver, otraVez, alOrdenar }) {
  const evento = eventoPorId(ctx, eventoId);
  const { lineas, sobran, sinDatos } = componerRepaso(ctx.vista.datos, evento, propuestos);
  const marcas = [];
  vaciar(nodo);
  nodo.append(el('p', { class: 'pista', texto: 'Desmarca lo que ya tengas en casa y corrige las cantidades.' }));

  if (sinDatos.length) {
    nodo.append(el('div', { class: 'compra-aviso' }, [
      el('p', { class: 'pista', 'data-tono': 'aviso', texto: `No se han podido calcular: ${sinDatos.map((p) => p.nombre).join(', ')}${motivo ? ` (${motivo})` : ''}.` }),
      el('button', { class: 'boton-mini', type: 'button', onclick: () => { toque(); otraVez(); } }, ['Volver a intentarlo']),
    ]));
  }

  const fila = (texto, marcada, detras, pie = null) => {
    const estado = { marcada };
    const casilla = el('button', {
      class: 'llevar-casilla', type: 'button', role: 'checkbox', 'aria-label': texto,
      onclick: () => { toque(); estado.marcada = !estado.marcada; pintar(); contar(); },
    });
    const titulo = el('span', { class: 'llevar-titulo', texto });
    const nombre = pie ? el('div', { class: 'compra-texto' }, [titulo, el('span', { class: 'compra-nota', texto: pie })]) : titulo;
    const raiz = el('div', { class: 'llevar compra-articulo compra-repaso' }, [
      el('div', { class: 'llevar-cuerpo' }, [casilla, nombre]), detras,
    ]);
    const pintar = () => {
      casilla.setAttribute('aria-checked', estado.marcada ? 'true' : 'false');
      raiz.dataset.marcada = estado.marcada ? 'si' : 'no';
      vaciar(casilla);
      if (estado.marcada) casilla.append(icono('visto'));
    };
    pintar();
    return { estado, raiz };
  };

  const menu = menuDe(ctx.vista.datos, eventoId);
  const filas = new Map();
  for (const linea of [...lineas].sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'))) {
    const antes = textoDeCantidad(linea.cantidad, linea.unidad);
    const cantidad = entrada({
      class: 'compra-cantidad-editar', value: antes, 'aria-label': `Cantidad de ${linea.nombre}`, autocomplete: 'off',
    });
    const suyos = menu.filter((p) => (linea.platos || []).includes(p.id));
    const { estado, raiz } = fila(linea.nombre, linea.marcada, cantidad, suyos.length > 1 ? suyos.map((p) => p.nombre).join(' · ') : null);
    marcas.push({ linea, estado, cantidad, antes });
    filas.set(linea, raiz);
  }
  // Al cambiar de orden se mueven las mismas filas, con lo que se haya tocado.
  const grupos = el('div', { class: 'compra-repaso-grupos' });
  const ordenar = () => {
    const ordenadas = marcas.map((m) => m.linea);
    const partes = leerVistaDeCompra() === 'seccion'
      ? SECCIONES.map((s) => ({ nombre: s.nombre, lineas: ordenadas.filter((l) => l.seccion === s.id) })).filter((g) => g.lineas.length)
      : repasoPorPlato(ordenadas, menu);
    vaciar(grupos).append(...partes.map((g) => el('div', { class: 'grupo compra-grupo' }, [
      el('p', { class: 'grupo-titulo', texto: g.nombre }),
      el('div', { class: 'acordeon-lista' }, g.lineas.map((l) => filas.get(l))),
    ])));
  };
  if (lineas.length) {
    nodo.append(segmentadoDeVista(() => {
      ordenar();
      alOrdenar(marcas.some((m) => m.estado.marcada !== m.linea.marcada || m.cantidad.value.trim() !== m.antes)
        || quitadas.some((q) => !q.estado.marcada));
    }), grupos);
    ordenar();
  }

  const quitadas = sobran.map((articulo) => {
    const { estado, raiz } = fila(articulo.nombre, true, el('span', { class: 'compra-cantidad', texto: textoDeCantidad(articulo.cantidad, articulo.unidad) }));
    return { articulo, estado, raiz };
  });
  if (quitadas.length) {
    nodo.append(el('div', { class: 'grupo compra-grupo' }, [
      el('p', { class: 'grupo-titulo', texto: 'Quitar: ya no hace falta' }),
      el('div', { class: 'acordeon-lista' }, quitadas.map((q) => q.raiz)),
    ]));
  }
  if (!lineas.length && !quitadas.length && !sinDatos.length) {
    nodo.append(el('p', { class: 'vacio', texto: 'La compra ya tiene todo lo que hace falta.' }));
  }

  const aceptar = el('button', {
    class: 'boton crecer', type: 'button',
    onclick: async () => {
      const elegidas = [];
      for (const { linea, estado, cantidad, antes } of marcas) {
        if (!estado.marcada) continue;
        const escrita = cantidad.value.trim();
        if (escrita === antes) { elegidas.push(linea); continue; }
        // «3 kg», «6» o nada: lo mismo que se escribe en la lista.
        const leida = escrita ? partirArticulo(`${escrita} x`) : { cantidad: null, unidad: null };
        if (escrita && (leida.nombre !== 'x' || !leida.cantidad)) {
          avisar(`No entiendo la cantidad de ${linea.nombre}`);
          cantidad.focus();
          return;
        }
        elegidas.push({ ...linea, cantidad: leida.cantidad, unidad: leida.unidad, corregida: true });
      }
      const quitar = quitadas.filter((q) => q.estado.marcada).map((q) => q.articulo);
      aceptar.disabled = true;
      await guardarVarios(alAceptarElRepaso(ctx.vista.datos, eventoPorId(ctx, eventoId), {
        propuestos, lineas: elegidas, quitar, yo: ctx.vista.yo.id,
      }));
      // Con qué se ha hecho, para avisar si luego cambia. Con platos sin calcular no está hecha.
      const hecho = eventoPorId(ctx, eventoId);
      if (hecho && !sinDatos.length) {
        await guardar('evento', eventoId, { extra: { ...hecho.extra, compra_de: huellaDeCompra(ctx.vista.datos, hecho) } });
      }
      toque('media');
      if (elegidas.length || quitar.length) {
        avisar('Compra actualizada');
        volver();
        abrirCompraDeComida(ctx, eventoId);
      } else volver();
    },
  });
  function contar() {
    const nuevas = marcas.filter((m) => m.estado.marcada).length;
    const fuera = quitadas.filter((q) => q.estado.marcada).length;
    if (nuevas) aceptar.textContent = `Añadir ${nuevas}`;
    else aceptar.textContent = fuera ? `Quitar ${fuera}` : 'Hecho';
  }
  contar();
  nodo.append(el('div', { class: 'acciones' }, [
    aceptar,
  ]));
}
