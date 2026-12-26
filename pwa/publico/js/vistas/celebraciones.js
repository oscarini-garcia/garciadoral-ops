/**
 * El cuaderno de celebraciones: los años, las notas de cada una y lo que vuelve al preparar la siguiente.
 *
 * Cuatro cosas (`specs/celebraciones.md` §4 a §6). **El listado**, que es la
 * pestaña: las que vienen y las que ya pasaron. **«¿Cómo fue?»**, donde se valora
 * plato a plato y se escribe lo demás. **Una celebración**, con sus años en el conmutador, las notas por lo que
 * hay que hacer con ellas y, debajo, el texto como se escribió. Y **las piezas
 * que se enseñan fuera**: la nota de un plato en su menú y las de los regalos en
 * su ocasión, que es lo que hace que apuntar sirva de algo.
 *
 * Solo existe si la instantánea lo trae, que es para quien administra la casa.
 */

import {
  abrirHoja, avisar, botonIcono, campo, cerrarHoja, crecerConTexto, el, enfocarAlAbrir, entrada, filaConFlecha, icono, seleccion,
  vaciar,
} from '../ui.js';
import { abrirFormulario, abrirMenu, abrirPantalla, cerrarFormulario, repintarLaCima } from '../pantallas.js';
import { toque } from '../native.js';
import { guardar, guardarVarios, repartirEnNotas, retirar } from '../sincronizacion.js';
import { nuevoId } from '../modelo.js';
import { TIPO_COMIDA, claveDeNombre, menuDe } from '../compra-reglas.js';
import { formatearFechaLarga, hoy, iso, parsearMomento } from '../semana.js';
import { abrirDetalleEvento, abrirFormularioEvento } from './semana.js';
import {
  TEMAS, TOPE_DE_CELEBRACION, TOPE_DE_CUADERNO, TOPE_DE_DETALLE, TOPE_DE_TITULO_DE_NOTA, VERBOS,
  aniosDe, cambiosDeComoFue, claveDeCelebracion, comidaDeFicha, enElCuaderno, faltaValorar, fichaDe, fichasDe, fichasDelTitulo,
  fraseDeNota, listadoDeCelebraciones, notaDePlato, notaIgual, notasDelPlato, notasDeRegalos, porVerbo, sinAnio, yaPaso,
} from '../celebraciones-reglas.js';

/** El cuaderno solo está si el servidor lo manda. */
export const hayCuaderno = (datos) => Array.isArray(datos?.celebraciones);

const cuantasNotas = (n) => (n ? `${n} ${n === 1 ? 'nota' : 'notas'}` : 'Sin notas');
const HABITUALES = ['Nochebuena', 'Navidad', 'Nochevieja', 'Año Nuevo', 'Reyes'];
const esteAnio = () => new Date().getFullYear();

/** Lo contado y sin guardar de cada celebración, para que salir no lo pierda. */
const aMedias = new Map();
const llaveDe = ({ nombre, anio }) => `${claveDeCelebracion(nombre)}|${anio}`;
const borradorDe = (cual) => aMedias.get(llaveDe(cual)) || { platos: {}, sueltas: [], area: '', repartido: '' };
const hayBorrador = (cual) => {
  const b = aMedias.get(llaveDe(cual));
  return Boolean(b && (Object.keys(b.platos).length || b.sueltas.length || b.area.trim() || b.repartido));
};

function segmentado(opciones, puesta, alElegir, etiqueta, clase = '') {
  const nodo = el('div', { class: `seg ${clase}`, role: 'group', 'aria-label': etiqueta });
  for (const opcion of opciones) {
    nodo.append(el('button', {
      type: 'button', 'aria-pressed': opcion.id === puesta ? 'true' : 'false',
      onclick: (evento) => {
        toque();
        for (const boton of nodo.children) boton.setAttribute('aria-pressed', boton === evento.currentTarget ? 'true' : 'false');
        alElegir(opcion.id);
      },
    }, [opcion.nombre]));
  }
  return nodo;
}

// ------------------------------------------------------------------ El listado --

const hoyIso = () => iso(hoy());

/** Lo que ofrece el «+», y también la última fila de cada grupo. */
const anadirUnaQueViene = (ctx) => { toque(); abrirFormularioEvento(ctx, { tipo: TIPO_COMIDA }); };
const anadirUnaPasada = (ctx) => { toque(); abrirFormularioDeCelebracion(ctx, { anio: esteAnio() }); };

export const nuevoEnCelebraciones = (ctx) => (hayCuaderno(ctx.vista.datos) ? [
  { texto: 'Una que viene', emoji: '🍽️', accion: () => anadirUnaQueViene(ctx) },
  { texto: 'Una que ya pasó', emoji: '📓', accion: () => anadirUnaPasada(ctx) },
] : []);

export function pintarCelebraciones(pantalla, subcabecera, ctx) {
  vaciar(pantalla);
  vaciar(subcabecera);
  const { datos } = ctx.vista;
  if (!hayCuaderno(datos)) return;
  const { porVenir, pasadas } = listadoDeCelebraciones(datos, hoyIso());

  pantalla.append(el('div', { class: 'grupo' }, [
    el('p', { class: 'grupo-titulo', texto: 'Por venir' }),
    ...porVenir.map(({ evento }) => filaDeCelebracion(evento.titulo, () => abrirDetalleEvento(evento.id, ctx), {
      nota: cuantosPlatos(menuDe(datos, evento.id).length), debajo: formatearFechaLarga(parsearMomento(evento.inicio)),
    })),
    el('button', { class: 'fila-nueva', type: 'button', onclick: () => anadirUnaQueViene(ctx) }, ['+ Una que viene']),
  ]));

  const grupos = pasadas.length ? pasadas : [{ anio: esteAnio(), entradas: [] }];
  grupos.forEach(({ anio, entradas }, i) => {
    pantalla.append(el('div', { class: 'grupo' }, [
      el('p', { class: 'grupo-titulo', texto: String(anio) }),
      ...entradas.map((c) => filaDeCelebracion(c.nombre, () => (c.ficha
        ? abrirCelebracion(ctx, c.ficha.clave, c.anio)
        : abrirComoFue(ctx, { nombre: c.nombre, anio: c.anio, eventoId: c.evento.id })), {
        nota: faltaValorar(c.ficha) ? '¿Cómo fue?' : (c.ficha.notas.length || !c.ficha.texto ? cuantasNotas(c.ficha.notas.length) : 'Solo el texto'),
        viva: faltaValorar(c.ficha),
        debajo: c.evento ? formatearFechaLarga(parsearMomento(c.evento.inicio)) : null,
      })),
      i === 0 ? el('button', { class: 'fila-nueva', type: 'button', onclick: () => anadirUnaPasada(ctx) }, ['+ Una que ya pasó']) : null,
    ]));
  });
  pantalla.append(el('p', { class: 'pista cuaderno-quien', texto: 'Las notas solo las veis quienes administráis la casa.' }));
}

const cuantosPlatos = (n) => (n ? `${n} ${n === 1 ? 'plato' : 'platos'}` : 'Sin menú');

/** Una celebración en el listado: su nombre, el día si se sabe y lo que falta. */
function filaDeCelebracion(nombre, abrir, { nota, debajo = null, viva = false }) {
  const fila = filaConFlecha(nombre, () => { toque(); abrir(); }, { nota, viva });
  if (debajo) fila.querySelector('.fila-ajuste-nombre').append(el('span', { class: 'fila-relacion', texto: debajo }));
  return fila;
}

/** Crear una celebración en un año, o corregir su nombre y su año. */
function abrirFormularioDeCelebracion(ctx, { ficha = null, nombre: propuesto = '', anio }) {
  abrirFormulario(ficha ? 'Editar' : 'Una celebración', (cuerpo) => {
    const nombres = [...new Set([...fichasDe(ctx.vista.datos).map((f) => f.nombre), ...HABITUALES])];
    const lista = el('datalist', { id: 'celebracionesConocidas' }, nombres.map((n) => el('option', { value: n })));
    const nombre = entrada({
      value: ficha?.nombre || propuesto, maxlength: TOPE_DE_CELEBRACION, list: 'celebracionesConocidas', autocomplete: 'off',
    });
    if (!ficha && !propuesto) enfocarAlAbrir(nombre);
    const puesto = ficha?.anio || anio;
    const anios = [];
    for (let a = Math.max(esteAnio(), puesto); a >= Math.min(esteAnio() - 40, puesto); a -= 1) anios.push({ valor: String(a), texto: String(a) });
    const cual = seleccion(anios, String(puesto));

    cuerpo.append(lista, campo('Cuál', nombre), campo('Año', cual));
    cuerpo.append(el('div', { class: 'acciones' }, [
      el('button', {
        class: 'boton crecer', type: 'button',
        onclick: async () => {
          const texto = sinAnio(nombre.value);
          if (!claveDeCelebracion(texto)) { avisar('Ponle un nombre'); nombre.focus(); return; }
          const elegido = Number(cual.value);
          const ya = fichaDe(ctx.vista.datos, texto, elegido);
          if (ficha && ya && ya.id !== ficha.id) { avisar(`${ya.nombre} ${ya.anio} ya está en el cuaderno`); return; }
          if (ficha) {
            await guardarVarios(ficha.filas.map((f) => ({ tipo: 'celebracion', id: f.id, campos: { nombre: texto, anio: elegido } })));
          } else if (!ya) {
            await guardar('celebracion', nuevoId(), { nombre: texto, anio: elegido, texto: null, autor_id: ctx.vista.yo.id, activo: 1 });
          }
          toque('media');
          cerrarFormulario();
          abrirCelebracion(ctx, claveDeCelebracion(texto), elegido);
        },
      }, [ficha ? 'Guardar' : 'Añadir']),
    ]));
  }, [ficha ? botonIcono('borrar', {
    etiqueta: `Quitar ${ficha.nombre} ${ficha.anio}`, tono: 'peligro', onclick: () => confirmarQuitar(ctx, ficha),
  }) : null]);
}

function confirmarQuitar(ctx, ficha) {
  const nombre = `${ficha.nombre} ${ficha.anio}`;
  const lleva = [ficha.notas.length ? cuantasNotas(ficha.notas.length) : null, ficha.texto ? 'el texto' : null].filter(Boolean);
  abrirHoja(`Quitar ${nombre}`, (cuerpo) => {
    cuerpo.append(
      el('p', { class: 'pista', texto: lleva.length ? `Se quita con ${lleva.join(' y ')}, para los dos.` : 'Todavía no tiene nada escrito.' }),
      el('div', { class: 'acciones' }, [
        el('button', {
          class: 'boton crecer', 'data-tono': 'peligro', type: 'button',
          onclick: async () => {
            aMedias.delete(llaveDe(ficha));
            await guardarVarios(ficha.filas.map((f) => ({ tipo: 'celebracion', id: f.id, campos: { activo: 0 } })));
            toque('media');
            cerrarHoja();
            cerrarFormulario();
            avisar(`${nombre}, quitada`);
          },
        }, ['Quitar']),
        el('button', { class: 'boton', 'data-tono': 'discreto', type: 'button', onclick: cerrarHoja }, ['Cancelar']),
      ]),
    );
  });
}

// ------------------------------------------------------------- Una celebración --

export function abrirCelebracion(ctx, clave, anio) {
  if (!hayCuaderno(ctx.vista.datos)) return;
  const fichas = aniosDe(ctx.vista.datos, clave);
  const ficha = fichas.find((f) => f.anio === Number(anio)) || fichas[0];
  if (!ficha) return;

  abrirPantalla(ficha.nombre, (cuerpo) => {
    cuerpo.append(segmentado(
      fichas.map((f) => ({ id: f.anio, nombre: String(f.anio) })), ficha.anio, (a) => abrirCelebracion(ctx, clave, a), 'Qué año', 'cuaderno-anios',
    ));

    const comida = comidaDeFicha(ctx.vista.datos, ficha);
    const contar = () => { toque(); abrirComoFue(ctx, { nombre: ficha.nombre, anio: ficha.anio, eventoId: comida?.id }); };
    const pasada = !comida || yaPaso(comida, hoyIso());
    cuerpo.append(el('div', { class: 'grupo' }, [
      pasada && (faltaValorar(ficha) || hayBorrador(ficha))
        ? filaConFlecha('¿Cómo fue?', contar, { nota: hayBorrador(ficha) ? 'A medias' : null, viva: true }) : null,
      comida ? filaConFlecha('Menú', () => { toque(); abrirDetalleEvento(comida.id, ctx); }, { nota: cuantosPlatos(menuDe(ctx.vista.datos, comida.id).length) }) : null,
    ]));

    for (const verbo of porVerbo(ficha.notas)) {
      cuerpo.append(el('div', { class: 'grupo' }, [
        el('p', { class: 'grupo-titulo', texto: verbo.nombre }),
        el('div', { class: 'acordeon-lista' }, verbo.notas.map((nota) => filaDeNota(nota, () => { toque(); abrirNota(ctx, ficha, nota); }))),
      ]));
    }
    if (!ficha.notas.length) {
      cuerpo.append(el('p', { class: 'vacio', texto: `Todavía no hay notas de ${ficha.anio}.` }));
    }

    cuerpo.append(el('div', { class: 'grupo cuaderno-verbos' }, [
      el('button', { class: 'fila-nueva', type: 'button', onclick: contar }, [comida ? '+ Contar más, plato a plato o con un texto' : '+ Contar más, o pegar un texto']),
      el('button', { class: 'fila-nueva', type: 'button', onclick: () => { toque(); abrirNota(ctx, ficha, null); } }, ['+ Una nota']),
    ]));

    if (ficha.texto) {
      cuerpo.append(el('div', { class: 'grupo' }, [
        el('p', { class: 'grupo-titulo', texto: 'Como lo escribisteis' }),
        el('button', {
          class: 'cuaderno-texto', type: 'button', 'aria-label': 'Editar el texto', onclick: () => { toque(); abrirTexto(ctx, ficha); },
        }, [ficha.texto]),
      ]));
    }
  }, [
    botonIcono('editar', { etiqueta: 'Nombre y año', onclick: () => { toque(); abrirFormularioDeCelebracion(ctx, { ficha }); } }),
    botonIcono('mas', {
      etiqueta: 'Añadir',
      onclick: (evento) => {
        toque();
        abrirMenu(evento.currentTarget, [
          { texto: 'Una nota', accion: () => abrirNota(ctx, ficha, null) },
          {
            texto: 'Contar cómo fue',
            accion: () => abrirComoFue(ctx, { nombre: ficha.nombre, anio: ficha.anio, eventoId: comidaDeFicha(ctx.vista.datos, ficha)?.id }),
          },
          {
            texto: 'Otro año',
            accion: () => abrirFormularioDeCelebracion(ctx, { nombre: ficha.nombre, anio: fichas[fichas.length - 1].anio - 1 }),
          },
        ]);
      },
    }),
  ], { clave: `celebracion:${clave}`, viva: true, otraVez: () => abrirCelebracion(ctx, clave, ficha.anio) });
}

const signoDe = (verbo) => el('span', {
  class: 'nota-signo', 'data-verbo': verbo, 'aria-hidden': 'true', texto: VERBOS.find((v) => v.id === verbo)?.signo || '?',
});

/** Una nota: su signo, de qué habla y el matiz. Quién la escribió se lee al abrirla. */
function filaDeNota(nota, abrir) {
  return el('button', { class: 'nota-fila', type: 'button', onclick: abrir }, [
    signoDe(nota.verbo),
    el('span', { class: 'nota-cuerpo' }, [
      el('span', { class: 'nota-titulo', texto: nota.titulo }),
      nota.detalle ? el('span', { class: 'nota-detalle', texto: nota.detalle }) : null,
    ]),
  ]);
}

/** El formulario de una nota, sirva para el cuaderno o para una propuesta. */
function formularioDeNota(titulo, valores, { guardarla, quitar = null, pie = null, clave = titulo }) {
  abrirFormulario(titulo, (cuerpo) => {
    let { verbo = 'repetir', tema = 'comida' } = valores;
    const que = entrada({ value: valores.titulo || '', maxlength: TOPE_DE_TITULO_DE_NOTA, autocomplete: 'off' });
    const detalle = el('textarea', { maxlength: TOPE_DE_DETALLE, rows: 3 });
    detalle.value = valores.detalle || '';
    if (!valores.titulo) enfocarAlAbrir(que);
    cuerpo.append(
      campo('Qué hacer', segmentado(VERBOS, verbo, (v) => { verbo = v; }, 'Qué hacer')),
      campo('De qué', que),
      campo('Detalle', detalle),
      campo('Tema', segmentado(TEMAS, tema, (t) => { tema = t; }, 'Tema'),
        'Lo de comida vuelve al escribir el menú; lo de regalos, en su ocasión.'),
    );
    if (pie) cuerpo.append(el('p', { class: 'pista', texto: pie }));
    cuerpo.append(el('div', { class: 'acciones' }, [
      el('button', {
        class: 'boton crecer', type: 'button',
        onclick: () => {
          const texto = que.value.trim();
          if (!texto) { avisar('Escribe de qué se trata'); que.focus(); return; }
          guardarla({ verbo, tema, titulo: texto, detalle: detalle.value.trim() || null });
        },
      }, [valores.titulo ? 'Guardar' : 'Añadir']),
    ]));
  }, [quitar ? botonIcono('borrar', { etiqueta: 'Quitar la nota', tono: 'peligro', onclick: quitar }) : null], { clave });
}

function abrirNota(ctx, ficha, nota) {
  const autor = nota?.autor_id && ctx.vista.persona(nota.autor_id);
  formularioDeNota(nota ? 'Una nota' : `${ficha.nombre} ${ficha.anio}`, nota || {}, {
    pie: autor ? `La escribió ${autor.nombre}.` : null,
    guardarla: async (campos) => {
      await guardar('nota_celebracion', nota?.id || nuevoId(),
        nota ? campos : { ...campos, celebracion_id: ficha.id, autor_id: ctx.vista.yo.id, activo: 1 });
      toque('media');
      cerrarFormulario();
    },
    quitar: nota ? async () => {
      await retirar('nota_celebracion', nota.id);
      toque('media');
      cerrarFormulario();
      avisar('Nota quitada');
    } : null,
  });
}

// ------------------------------------------------------------- ¿Cómo fue? --

const areaDeTexto = (valor, filas = 9) => {
  const area = el('textarea', { maxlength: TOPE_DE_CUADERNO, rows: filas, class: 'cuaderno-area' });
  area.value = valor;
  return area;
};

/** La ficha tal como está ahora: puede haber llegado algo mientras se escribía. */
const fresca = (ctx, ficha) => fichasDe(ctx.vista.datos).find((f) => f.filas.some((x) => x.id === ficha.id)) || ficha;

const VALORES = VERBOS.filter((v) => v.id !== 'organizar');

/**
 * Contar cómo fue una celebración (`specs/celebraciones.md` §5): el menú plato a
 * plato, si lo hubo; comentarios que no son de ningún plato; y un texto que la IA
 * reparte en notas. Nada se guarda hasta tocar «Guardar», y lo que quede a medias
 * espera mientras la aplicación siga abierta.
 */
export function abrirComoFue(ctx, { nombre, anio, eventoId = null, repartirYa = false }) {
  if (!hayCuaderno(ctx.vista.datos)) return;
  const cual = { nombre, anio };
  const borrador = borradorDe(cual);
  aMedias.set(llaveDe(cual), borrador);
  const menu = eventoId ? menuDe(ctx.vista.datos, eventoId) : [];
  const ficha = fichaDe(ctx.vista.datos, nombre, anio);

  abrirFormulario(`${nombre} ${anio}`, (cuerpo) => {
    const guardarlo = el('button', { class: 'boton crecer', type: 'button', onclick: () => guardarComoFue(guardarlo) });
    const cambios = () => cambiosDeComoFue(ctx.vista.datos, {
      nombre, anio, eventoId, platos: borrador.platos, sueltas: borrador.sueltas,
      texto: [borrador.repartido, borrador.area].map((t) => t.trim()).filter(Boolean).join('\n'),
      autorId: ctx.vista.yo.id, nuevoId,
    });
    const contar = () => {
      const hechos = cambios();
      const notas = hechos.filter((c) => c.tipo === 'nota_celebracion').length;
      const conTexto = Boolean(borrador.area.trim() || borrador.repartido);
      guardarlo.hidden = !notas && !conTexto;
      guardarlo.textContent = notas ? `Guardar ${cuantasNotas(notas)}` : 'Guardar el texto';
    };

    // --- El menú, plato a plato.
    const platos = el('div', { class: 'acordeon-lista' });
    const pintarPlatos = () => {
      vaciar(platos).append(...menu.map((plato) => {
        const dicho = () => borrador.platos[plato.id] || notaDePlato(ficha, plato) || { verbo: null, detalle: '' };
        const comentario = el('textarea', {
          rows: 1, maxlength: TOPE_DE_DETALLE, placeholder: 'Un comentario, si quieres', 'aria-label': `Comentario de ${plato.nombre}`,
        });
        comentario.value = dicho().detalle || '';
        crecerConTexto(comentario);
        const poner = (campos) => { borrador.platos[plato.id] = { verbo: dicho().verbo, detalle: dicho().detalle || '', ...campos }; contar(); };
        comentario.addEventListener('input', () => poner({ detalle: comentario.value }));
        const fila = el('div', { class: 'fue-plato' });
        const mostrar = () => {
          const { verbo } = dicho();
          comentario.hidden = !verbo;
          for (const b of botones.children) b.setAttribute('aria-pressed', b.dataset.verbo === verbo ? 'true' : 'false');
        };
        const botones = el('div', { class: 'fue-verbos', role: 'group', 'aria-label': plato.nombre }, VALORES.map((v) => el('button', {
          type: 'button', 'data-verbo': v.id, 'aria-label': v.nombre, title: v.nombre,
          onclick: () => { toque(); poner({ verbo: dicho().verbo === v.id ? null : v.id }); mostrar(); },
        }, [el('span', { class: 'nota-signo', 'data-verbo': v.id, 'aria-hidden': 'true', texto: v.signo })])));
        fila.append(el('span', { class: 'nota-titulo', texto: plato.nombre }), botones, comentario);
        mostrar();
        return fila;
      }));
    };

    // --- Lo que no es de un plato.
    const sueltas = el('div', { class: 'acordeon-lista' });
    const pintarSueltas = () => {
      const orden = [...borrador.sueltas].sort((a, b) => Number(Boolean(b.duda)) - Number(Boolean(a.duda)));
      vaciar(sueltas).append(...orden.map((nota) => filaDeNota(
        nota.duda ? { ...nota, verbo: 'duda', detalle: nota.duda.pregunta } : nota,
        () => { toque(); if (nota.duda) abrirDuda(nota, { poner: cambiar(nota), corregir: () => corregir(nota, 'Aclarar') }); else corregir(nota); },
      )));
      sueltas.hidden = !orden.length;
      contar();
    };
    const cambiar = (nota) => (campos) => {
      borrador.sueltas[borrador.sueltas.indexOf(nota)] = campos;
      cerrarFormulario();
      pintarSueltas();
    };
    const corregir = (nota, clave = 'Corregir') => formularioDeNota('Corregir', nota, {
      clave,
      guardarla: cambiar(nota),
      quitar: () => { borrador.sueltas.splice(borrador.sueltas.indexOf(nota), 1); cerrarFormulario(); pintarSueltas(); },
    });
    const otroComentario = () => {
      toque();
      formularioDeNota('Un comentario', menu.length ? { verbo: 'organizar', tema: 'otro' } : {}, {
        guardarla: (campos) => { borrador.sueltas.push(campos); cerrarFormulario(); pintarSueltas(); },
      });
    };

    // --- Y un texto entero, que se reparte.
    const area = areaDeTexto(borrador.area, 4);
    const estado = el('p', { class: 'pista', role: 'status', texto: 'La IA lo reparte en notas y lo revisas antes de guardar. Sin repartir, se guarda como lo escribes.' });
    const repartirlo = el('button', { class: 'boton-mini', type: 'button', onclick: () => repartir() }, [icono('destello'), 'Repartir en notas']);
    const alEscribir = () => { borrador.area = area.value; repartirlo.disabled = !area.value.trim(); contar(); };
    area.addEventListener('input', alEscribir);

    async function repartir() {
      const texto = area.value.trim();
      if (!texto) return;
      toque();
      repartirlo.disabled = true;
      area.readOnly = true;
      estado.dataset.tono = '';
      estado.textContent = 'Repartiendo en notas…';
      try {
        const propuestas = await repartirEnNotas({ nombre, anio, texto });
        const actual = fichaDe(ctx.vista.datos, nombre, anio);
        const nuevas = propuestas.filter((n) => !notaIgual(actual, n) && !notaIgual({ notas: borrador.sueltas }, n));
        if (!nuevas.length) throw new Error(propuestas.length ? 'todo eso ya estaba apuntado' : 'no ha salido ninguna nota');
        for (const nota of nuevas) {
          // Lo que habla de un plato del menú por su nombre se marca en su fila.
          const plato = !nota.duda && nota.verbo !== 'organizar'
            && menu.find((p) => claveDeNombre(p.nombre) === claveDeNombre(nota.titulo) && !borrador.platos[p.id] && !notaDePlato(actual, p));
          if (plato) borrador.platos[plato.id] = { verbo: nota.verbo, detalle: nota.detalle || '' };
          else borrador.sueltas.push(nota);
        }
        borrador.repartido = [borrador.repartido, texto].filter(Boolean).join('\n');
        area.value = '';
        borrador.area = '';
        estado.textContent = `${nuevas.length === 1 ? 'Ha salido 1 nota' : `Han salido ${nuevas.length} notas`}. Toca una para corregirla o quitarla.`;
        pintarPlatos();
        pintarSueltas();
        if (!sueltas.hidden) sueltas.parentNode.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      } catch (error) {
        estado.dataset.tono = 'aviso';
        const motivo = navigator.onLine === false ? 'no hay conexión' : (error.message || String(error));
        estado.textContent = `No se ha podido repartir: ${motivo}. Puedes guardar el texto y repartirlo más tarde.`;
      } finally {
        area.readOnly = false;
        alEscribir();
      }
    }

    async function guardarComoFue(boton) {
      const hechos = cambios();
      const texto = hechos.find((c) => c.tipo === 'celebracion')?.campos.texto || '';
      if (texto.length > TOPE_DE_CUADERNO) { avisar('El texto es demasiado largo para un solo año'); return; }
      boton.disabled = true;
      aMedias.delete(llaveDe(cual));
      await guardarVarios(hechos);
      toque('media');
      cerrarFormulario();
      avisar(`Guardado en ${nombre} ${anio}`);
      abrirCelebracion(ctx, claveDeCelebracion(nombre), anio);
    }

    const grupoDelTexto = el('div', { class: 'grupo' }, [
      campo('Escribe, pega o dicta todo seguido', area), el('div', { class: 'fue-repartir' }, [repartirlo]), estado,
    ]);
    const grupoDeSueltas = el('div', { class: 'grupo' }, [
      el('p', { class: 'grupo-titulo', texto: 'Comentarios' }), sueltas,
      el('button', { class: 'fila-nueva', type: 'button', onclick: otroComentario }, ['+ Un comentario']),
    ]);
    // Con menú, los platos delante; sin él, que es lo de hace años, el texto.
    if (menu.length) {
      cuerpo.append(el('div', { class: 'grupo' }, [el('p', { class: 'grupo-titulo fue-titulo' }, [
        el('span', { texto: 'El menú' }), el('span', { texto: '✓ repetir · ~ cambiar · × quitar' }),
      ]), platos]), grupoDeSueltas, grupoDelTexto);
    } else cuerpo.append(grupoDelTexto, grupoDeSueltas);
    cuerpo.append(el('div', { class: 'acciones' }, [guardarlo]));
    pintarPlatos();
    alEscribir();
    pintarSueltas();
    if (repartirYa) repartir();
  }, [], { clave: `como-fue:${llaveDe(cual)}`, guardaSolo: true });
}

/** Una nota que la IA no ha entendido: su pregunta y lo que podría querer decir. */
function abrirDuda(nota, { poner, corregir }) {
  const { duda, ...sola } = nota;
  abrirFormulario('Aclarar', (cuerpo) => {
    const respuesta = (texto, accion) => el('button', { class: 'fila-ajuste', type: 'button', onclick: () => { toque(); accion(); } }, [el('span', { texto })]);
    cuerpo.append(
      el('div', { class: 'grupo' }, [
        el('p', { class: 'grupo-titulo', texto: [nota.titulo, nota.detalle].filter(Boolean).join(' · ') }),
        el('p', { class: 'cuaderno-duda', texto: duda.pregunta }),
        ...duda.opciones.map((opcion) => respuesta(opcion, () => poner({ ...sola, detalle: opcion }))),
      ]),
      el('div', { class: 'grupo' }, [
        respuesta('Escribirlo yo', corregir),
        respuesta('Dejarlo como está', () => poner(sola)),
      ]),
    );
  });
}

/** El texto de un año, para corregirlo o volver a repartirlo. */
function abrirTexto(ctx, ficha) {
  abrirFormulario(`${ficha.nombre} ${ficha.anio}`, (cuerpo) => {
    const area = areaDeTexto(ficha.texto);
    const estado = el('p', { class: 'pista', role: 'status', texto: 'Se guarda como lo escribes. Las notas no cambian al corregirlo.' });
    const escribirlo = async () => {
      const actual = fresca(ctx, ficha);
      const texto = area.value.trim();
      if (texto === actual.texto) return;
      await guardarVarios(actual.filas.map((f, i) => ({ tipo: 'celebracion', id: f.id, campos: { texto: i ? null : texto || null } })));
    };
    cuerpo.append(campo('Como lo escribisteis', area), estado, el('div', { class: 'acciones' }, [
      el('button', {
        class: 'boton crecer', type: 'button', onclick: async () => { await escribirlo(); toque('media'); cerrarFormulario(); },
      }, ['Guardar']),
      el('button', {
        class: 'boton', 'data-tono': 'discreto', type: 'button',
        onclick: async () => {
          const texto = area.value.trim();
          if (!texto) return;
          await escribirlo();
          const borrador = borradorDe(ficha);
          borrador.area = texto;
          aMedias.set(llaveDe(ficha), borrador);
          cerrarFormulario();
          abrirComoFue(ctx, { nombre: ficha.nombre, anio: ficha.anio, eventoId: comidaDeFicha(ctx.vista.datos, ficha)?.id, repartirYa: true });
        },
      }, ['Repartir en notas']),
    ]));
  });
}

// ----------------------------------------------- Al lado de lo que se prepara --

/** Lo que se dijo de un plato otros años, debajo de su nombre y mientras se escribe. */
export function avisoDeOtrosAnios(ctx, nombre) {
  const nodo = el('div', { class: 'otros-anios-aviso', role: 'status', hidden: true });
  if (!hayCuaderno(ctx.vista.datos)) return nodo;
  const pintar = () => {
    const dichas = notasDelPlato(ctx.vista.datos, nombre.value).slice(0, 3);
    vaciar(nodo);
    nodo.hidden = !dichas.length;
    for (const dicha of dichas) nodo.append(el('p', {}, [signoDe(dicha.nota.verbo), el('span', { texto: fraseDeNota(dicha) })]));
  };
  nombre.addEventListener('input', pintar);
  pintar();
  return nodo;
}

/** La ficha de una comida que ya pasó: lo que se dijo de ella no es «de otros años». */
const fichaYaPasada = (datos, eventoId) => {
  const suya = enElCuaderno(datos, eventoId);
  return suya && yaPaso(suya.evento, hoyIso()) ? suya.ficha?.id : null;
};

/** En el menú, solo lo que pide hacer algo distinto: lo que hay que cambiar o quitar. */
export function resumenDeOtrosAnios(datos, plato) {
  if (!hayCuaderno(datos)) return null;
  const suya = fichaYaPasada(datos, plato.evento_id);
  const dicha = notasDelPlato(datos, plato.nombre).find((d) => d.ficha.id !== suya);
  if (!dicha || !['cambiar', 'quitar'].includes(dicha.nota.verbo)) return null;
  return `En ${dicha.ficha.anio}: ${dicha.nota.detalle || (dicha.nota.verbo === 'quitar' ? 'mejor quitarlo' : 'cambiarlo')}`;
}

/** En una comida que ya pasó: contar cómo fue o, si ya se contó, leerlo. */
export function filaDeComoFue(ctx, evento) {
  if (!hayCuaderno(ctx.vista.datos) || !yaPaso(evento, hoyIso())) return null;
  const suya = enElCuaderno(ctx.vista.datos, evento.id);
  if (!suya) return null;
  const { ficha, nombre, anio } = suya;
  const falta = faltaValorar(ficha) || hayBorrador(suya);
  return el('div', { class: 'grupo' }, [falta
    ? filaConFlecha('¿Cómo fue?', () => { toque(); abrirComoFue(ctx, { nombre, anio, eventoId: evento.id }); }, { nota: hayBorrador(suya) ? 'A medias' : 'Contarlo', viva: true })
    : filaConFlecha('Cómo fue', () => { toque(); abrirCelebracion(ctx, ficha.clave, anio); }, { nota: cuantasNotas(ficha.notas.length) })]);
}

/** La entrada a lo de otros años desde una comida que lleva su nombre. */
export function filaDeOtrosAnios(ctx, evento) {
  const { datos } = ctx.vista;
  if (!hayCuaderno(datos)) return null;
  const suya = fichaYaPasada(datos, evento.id);
  const ultima = fichasDelTitulo(datos, evento.titulo).find((f) => f.id !== suya);
  if (!ultima) return null;
  return filaConFlecha('Otros años', () => { toque(); abrirCelebracion(ctx, ultima.clave, ultima.anio); }, { nota: `${ultima.nombre} ${ultima.anio}` });
}

/** Lo que se dijo de los regalos de una ocasión, encima de sus listas. */
export function regalosDeOtrosAnios(ctx, nombre) {
  if (!hayCuaderno(ctx.vista.datos)) return null;
  const dichas = notasDeRegalos(ctx.vista.datos, nombre).slice(0, 5);
  if (!dichas.length) return null;
  return el('div', { class: 'grupo' }, [
    el('p', { class: 'grupo-titulo', texto: 'De otros años' }),
    el('div', { class: 'acordeon-lista' }, dichas.map(({ nota, ficha }) => filaDeNota(
      { ...nota, detalle: [String(ficha.anio), nota.detalle].filter(Boolean).join(' · ') },
      () => { toque(); abrirCelebracion(ctx, ficha.clave, ficha.anio); },
    ))),
  ]);
}
