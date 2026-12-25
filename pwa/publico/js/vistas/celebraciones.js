/**
 * El cuaderno de celebraciones: los años, las notas de cada una y lo que vuelve al preparar la siguiente.
 *
 * Tres cosas (`specs/celebraciones.md` §4 a §6). **La portada**, un grupo por
 * año. **Una celebración**, con sus años en el conmutador, las notas por lo que
 * hay que hacer con ellas y, debajo, el texto como se escribió. Y **las piezas
 * que se enseñan fuera**: la nota de un plato en su menú y las de los regalos en
 * su ocasión, que es lo que hace que apuntar sirva de algo.
 *
 * Solo existe si la instantánea lo trae, que es para quien administra la casa.
 */

import {
  abrirHoja, avisar, botonIcono, campo, cerrarHoja, el, enfocarAlAbrir, entrada, filaConFlecha, seleccion, vaciar,
} from '../ui.js';
import { abrirMenu, abrirPantalla, repintarLaCima } from '../pantallas.js';
import { toque } from '../native.js';
import { guardar, guardarVarios, repartirEnNotas, retirar } from '../sincronizacion.js';
import { nuevoId } from '../modelo.js';
import { inicialesDe } from '../lio.js';
import {
  TEMAS, TOPE_DE_CELEBRACION, TOPE_DE_CUADERNO, TOPE_DE_DETALLE, TOPE_DE_TITULO_DE_NOTA, VERBOS,
  aniosDe, claveDeCelebracion, fichaDe, fichasDe, fichasDelTitulo, fraseDeNota, notaIgual, notasDelPlato, notasDeRegalos,
  porAnios, porVerbo, sinAnio,
} from '../celebraciones-reglas.js';

/** El cuaderno solo está si el servidor lo manda. */
export const hayCuaderno = (datos) => Array.isArray(datos?.celebraciones);

const cuantasNotas = (n) => (n ? `${n} ${n === 1 ? 'nota' : 'notas'}` : 'Sin notas');
const HABITUALES = ['Nochebuena', 'Navidad', 'Nochevieja', 'Año Nuevo', 'Reyes'];
const esteAnio = () => new Date().getFullYear();

/** Lo escrito y sin guardar de cada ficha —el texto pegado, la propuesta a medio
 *  revisar—, para que cerrar la hoja sin querer no lo pierda. */
const aMedias = new Map();

/** Deja algo a medias y lo cuenta en la pantalla de debajo de la hoja. */
function dejarAMedias(ficha, que) {
  aMedias.set(ficha.id, que);
  repintarLaCima({ soloVivas: true });
}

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

// ------------------------------------------------------------------ La portada --

export function abrirCelebraciones(ctx) {
  if (!hayCuaderno(ctx.vista.datos)) return;
  abrirPantalla('Celebraciones', (cuerpo) => {
    const grupos = porAnios(ctx.vista.datos);
    if (!grupos.length) {
      cuerpo.append(el('p', { class: 'vacio', texto: 'Qué repetir, qué cambiar y qué quitar de cada celebración. Empieza por la última, o por una de hace años.' }));
    }
    for (const { anio, fichas } of grupos) {
      cuerpo.append(el('div', { class: 'grupo' }, [
        el('p', { class: 'grupo-titulo', texto: String(anio) }),
        ...fichas.map((ficha) => filaConFlecha(
          ficha.nombre, () => { toque(); abrirCelebracion(ctx, ficha.clave, ficha.anio); }, { nota: cuantasNotas(ficha.notas.length) },
        )),
      ]));
    }
    const primero = grupos.length ? grupos[grupos.length - 1].anio - 1 : esteAnio();
    cuerpo.append(
      el('button', {
        class: 'fila-nueva', type: 'button', onclick: () => { toque(); abrirFormularioDeCelebracion(ctx, { anio: primero }); },
      }, [grupos.length ? 'Añadir otro año' : 'Añadir una celebración']),
      el('p', { class: 'pista cuaderno-quien', texto: 'Solo lo veis quienes administráis la casa.' }),
    );
  }, [botonIcono('mas', {
    etiqueta: 'Una celebración nueva', onclick: () => { toque(); abrirFormularioDeCelebracion(ctx, { anio: esteAnio() }); },
  })], { clave: 'cuaderno', viva: true, otraVez: () => abrirCelebraciones(ctx) });
}

/** Crear una celebración en un año, o corregir su nombre y su año. */
function abrirFormularioDeCelebracion(ctx, { ficha = null, nombre: propuesto = '', anio }) {
  abrirHoja(ficha ? 'Editar' : 'Una celebración', (cuerpo) => {
    const nombres = [...new Set([...fichasDe(ctx.vista.datos).map((f) => f.nombre), ...HABITUALES])];
    const lista = el('datalist', { id: 'celebracionesConocidas' }, nombres.map((n) => el('option', { value: n })));
    const nombre = entrada({
      value: ficha?.nombre || propuesto, maxlength: TOPE_DE_CELEBRACION, list: 'celebracionesConocidas', autocomplete: 'off',
    });
    if (!ficha && !propuesto) enfocarAlAbrir(nombre);
    const puesto = ficha?.anio || anio;
    const anios = [];
    for (let a = Math.max(esteAnio() + 1, puesto); a >= Math.min(esteAnio() - 40, puesto); a -= 1) anios.push({ valor: String(a), texto: String(a) });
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
          cerrarHoja();
          abrirCelebracion(ctx, claveDeCelebracion(texto), elegido);
        },
      }, [ficha ? 'Guardar' : 'Añadir']),
      el('button', { class: 'boton', 'data-tono': 'discreto', type: 'button', onclick: cerrarHoja }, ['Cancelar']),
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
            aMedias.delete(ficha.id);
            await guardarVarios(ficha.filas.map((f) => ({ tipo: 'celebracion', id: f.id, campos: { activo: 0 } })));
            toque('media');
            cerrarHoja();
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

    const pendiente = aMedias.get(ficha.id);
    if (pendiente?.notas) {
      cuerpo.append(filaConFlecha('Seguir con la revisión', () => { toque(); abrirRevision(ctx, ficha); }, { nota: cuantasNotas(pendiente.notas.length), viva: true }));
    }

    for (const verbo of porVerbo(ficha.notas)) {
      cuerpo.append(el('div', { class: 'grupo' }, [
        el('p', { class: 'grupo-titulo', texto: verbo.nombre }),
        el('div', { class: 'acordeon-lista' }, verbo.notas.map((nota) => filaDeNota(nota, () => { toque(); abrirNota(ctx, ficha, nota); }, ctx))),
      ]));
    }
    if (!ficha.notas.length) {
      cuerpo.append(el('p', { class: 'vacio', texto: `Todavía no hay notas de ${ficha.anio}.` }));
    }

    cuerpo.append(el('div', { class: 'grupo cuaderno-verbos' }, [
      el('button', { class: 'fila-nueva', type: 'button', onclick: () => { toque(); abrirPegar(ctx, ficha); } }, ['Pegar o dictar un texto']),
      el('button', { class: 'fila-nueva', type: 'button', onclick: () => { toque(); abrirNota(ctx, ficha, null); } }, ['Una nota']),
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
          { texto: 'Pegar o dictar un texto', accion: () => abrirPegar(ctx, ficha) },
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

/** Una nota: su signo, de qué habla, el matiz y quién la escribió. */
function filaDeNota(nota, abrir, ctx) {
  const autor = nota.autor_id && ctx.vista.persona(nota.autor_id);
  return el('button', { class: 'nota-fila', type: 'button', onclick: abrir }, [
    signoDe(nota.verbo),
    el('span', { class: 'nota-cuerpo' }, [
      el('span', { class: 'nota-titulo', texto: nota.titulo }),
      nota.detalle ? el('span', { class: 'nota-detalle', texto: nota.detalle }) : null,
    ]),
    autor ? el('span', { class: 'nota-autor', 'aria-label': `De ${autor.nombre}`, texto: inicialesDe(autor) }) : null,
  ]);
}

/** El formulario de una nota, sirva para el cuaderno o para una propuesta. */
function formularioDeNota(titulo, valores, { guardarla, cancelar, quitar = null, pie = null }) {
  abrirHoja(titulo, (cuerpo) => {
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
      }, ['Guardar']),
      el('button', { class: 'boton', 'data-tono': 'discreto', type: 'button', onclick: cancelar }, ['Cancelar']),
    ]));
  }, [quitar ? botonIcono('borrar', { etiqueta: 'Quitar la nota', tono: 'peligro', onclick: quitar }) : null]);
}

function abrirNota(ctx, ficha, nota) {
  const autor = nota?.autor_id && ctx.vista.persona(nota.autor_id);
  formularioDeNota(nota ? 'Una nota' : `${ficha.nombre} ${ficha.anio}`, nota || {}, {
    pie: autor ? `La escribió ${autor.nombre}.` : null,
    cancelar: cerrarHoja,
    guardarla: async (campos) => {
      await guardar('nota_celebracion', nota?.id || nuevoId(),
        nota ? campos : { ...campos, celebracion_id: ficha.id, autor_id: ctx.vista.yo.id, activo: 1 });
      toque('media');
      cerrarHoja();
    },
    quitar: nota ? async () => {
      await retirar('nota_celebracion', nota.id);
      toque('media');
      cerrarHoja();
      avisar('Nota quitada');
    } : null,
  });
}

// --------------------------------------------------- Pegar, repartir y revisar --

const areaDeTexto = (valor) => {
  const area = el('textarea', { maxlength: TOPE_DE_CUADERNO, rows: 9, class: 'cuaderno-area' });
  area.value = valor;
  return area;
};

/** La ficha tal como está ahora: puede haber llegado algo mientras se escribía. */
const fresca = (ctx, ficha) => fichasDe(ctx.vista.datos).find((f) => f.filas.some((x) => x.id === ficha.id)) || ficha;

/** El cuaderno con un texto más. El que ya está no se escribe dos veces. */
function cambioDeTexto(ficha, texto) {
  const nuevo = String(texto || '').trim();
  if (!nuevo || ficha.texto.includes(nuevo)) return null;
  const suyo = String(ficha.filas[0].texto || '').trim();
  return { tipo: 'celebracion', id: ficha.filas[0].id, campos: { texto: [suyo, nuevo].filter(Boolean).join('\n') } };
}

const cabe = (cambio) => !cambio || cambio.campos.texto.length <= TOPE_DE_CUADERNO;

function abrirPegar(ctx, ficha) {
  abrirHoja(`${ficha.nombre} ${ficha.anio}`, (cuerpo) => {
    const area = areaDeTexto(aMedias.get(ficha.id)?.texto || '');
    area.addEventListener('input', () => aMedias.set(ficha.id, { texto: area.value }));
    enfocarAlAbrir(area);
    const estado = el('p', { class: 'pista', role: 'status', texto: 'Escribe, pega o dicta todo seguido. Se propone repartido en notas y lo revisas antes de guardar.' });
    cuerpo.append(campo('Cómo fue', area), estado);
    const conTexto = () => {
      if (area.value.trim()) return true;
      avisar('Escribe algo antes'); area.focus();
      return false;
    };
    cuerpo.append(el('div', { class: 'acciones' }, [
      el('button', {
        class: 'boton crecer', type: 'button',
        onclick: (evento) => { if (conTexto()) repartir(ctx, ficha, area.value.trim(), { boton: evento.currentTarget, estado, area }); },
      }, ['Repartir']),
      el('button', {
        class: 'boton', 'data-tono': 'discreto', type: 'button',
        onclick: async () => {
          if (!conTexto()) return;
          const cambio = cambioDeTexto(fresca(ctx, ficha), area.value);
          if (!cabe(cambio)) { avisar('Es demasiado largo para un solo año'); return; }
          if (cambio) await guardarVarios([cambio]);
          aMedias.delete(ficha.id);
          toque('media');
          cerrarHoja();
        },
      }, ['Guardar solo el texto']),
      el('button', { class: 'boton', 'data-tono': 'discreto', type: 'button', onclick: cerrarHoja }, ['Cancelar']),
    ]));
  });
}

/** Pide el reparto y pasa a la revisión. Si falla, lo escrito se queda donde está. */
async function repartir(ctx, ficha, texto, { boton, estado, area }) {
  toque();
  boton.disabled = true;
  area.readOnly = true;
  estado.dataset.tono = '';
  estado.textContent = 'Repartiendo en notas…';
  try {
    const propuestas = await repartirEnNotas({ nombre: ficha.nombre, anio: ficha.anio, texto });
    const actual = fresca(ctx, ficha);
    const notas = propuestas.filter((n) => !notaIgual(actual, n));
    if (!notas.length) throw new Error(propuestas.length ? 'todo eso ya estaba apuntado' : 'no ha salido ninguna nota');
    dejarAMedias(ficha, { texto, notas });
    if (area.isConnected) abrirRevision(ctx, ficha);
  } catch (error) {
    boton.disabled = false;
    area.readOnly = false;
    estado.dataset.tono = 'aviso';
    const motivo = navigator.onLine === false ? 'no hay conexión' : (error.message || String(error));
    estado.textContent = `No se ha podido repartir: ${motivo}. Puedes guardar el texto y repartirlo más tarde.`;
  }
}

/** Una nota que la IA no ha entendido: su pregunta y lo que podría querer decir. */
function abrirDuda(ctx, nota, { poner, corregir, cancelar }) {
  const { duda, ...sola } = nota;
  abrirHoja('Aclarar', (cuerpo) => {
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
      el('div', { class: 'acciones' }, [
        el('button', { class: 'boton', 'data-tono': 'discreto', type: 'button', onclick: cancelar }, ['Volver']),
      ]),
    );
  });
}

/** Lo propuesto, por verbos y con lo que no se ha entendido delante. Nada se ha guardado todavía. */
function abrirRevision(ctx, ficha) {
  const pendiente = aMedias.get(ficha.id);
  if (!pendiente?.notas) return;
  const { notas, texto } = pendiente;
  const volverAqui = () => { if (notas.length) abrirRevision(ctx, ficha); else { dejarAMedias(ficha, { texto }); abrirPegar(ctx, ficha); } };

  abrirHoja('Revisar', (cuerpo) => {
    const corregir = (nota) => {
      const i = notas.indexOf(nota);
      formularioDeNota('Corregir', nota, {
        cancelar: volverAqui,
        guardarla: (campos) => { notas[i] = campos; volverAqui(); },
        quitar: () => { notas.splice(i, 1); repintarLaCima({ soloVivas: true }); volverAqui(); },
      });
    };
    const dudosas = notas.filter((n) => n.duda);
    cuerpo.append(el('p', { class: 'pista', texto: 'Toca una nota para corregirla o quitarla.' }));
    if (dudosas.length) {
      cuerpo.append(el('div', { class: 'grupo' }, [
        el('p', { class: 'grupo-titulo', texto: 'Por aclarar' }),
        el('div', { class: 'acordeon-lista' }, dudosas.map((nota) => filaDeNota({ ...nota, verbo: 'duda', detalle: nota.duda.pregunta }, () => {
          toque();
          abrirDuda(ctx, nota, {
            poner: (clara) => { notas[notas.indexOf(nota)] = clara; volverAqui(); }, corregir: () => corregir(nota), cancelar: volverAqui,
          });
        }, ctx))),
      ]));
    }
    for (const verbo of porVerbo(notas.filter((n) => !n.duda))) {
      cuerpo.append(el('div', { class: 'grupo' }, [
        el('p', { class: 'grupo-titulo', texto: verbo.nombre }),
        el('div', { class: 'acordeon-lista' }, verbo.notas.map((nota) => filaDeNota(nota, () => {
          toque();
          corregir(nota);
        }, ctx))),
      ]));
    }
    cuerpo.append(el('div', { class: 'acciones' }, [
      el('button', {
        class: 'boton crecer', type: 'button',
        onclick: async (evento) => {
          const actual = fresca(ctx, ficha);
          const cambio = cambioDeTexto(actual, texto);
          if (!cabe(cambio)) { avisar('El texto es demasiado largo para un solo año'); return; }
          evento.currentTarget.disabled = true;
          aMedias.delete(ficha.id);
          await guardarVarios([cambio, ...notas.map(({ duda: _sinContestar, ...nota }) => ({
            tipo: 'nota_celebracion', id: nuevoId(), campos: { ...nota, celebracion_id: actual.id, autor_id: ctx.vista.yo.id, activo: 1 },
          }))].filter(Boolean));
          toque('media');
          cerrarHoja();
          avisar(`${cuantasNotas(notas.length)} en ${ficha.nombre} ${ficha.anio}`);
        },
      }, [`Guardar ${cuantasNotas(notas.length)}`]),
      el('button', { class: 'boton', 'data-tono': 'discreto', type: 'button', onclick: () => { dejarAMedias(ficha, { texto }); abrirPegar(ctx, ficha); } }, ['Volver']),
    ]));
  });
}

/** El texto de un año, para corregirlo o volver a repartirlo. */
function abrirTexto(ctx, ficha) {
  abrirHoja(`${ficha.nombre} ${ficha.anio}`, (cuerpo) => {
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
        class: 'boton crecer', type: 'button', onclick: async () => { await escribirlo(); toque('media'); cerrarHoja(); },
      }, ['Guardar']),
      el('button', {
        class: 'boton', 'data-tono': 'discreto', type: 'button',
        onclick: async (evento) => {
          const boton = evento.currentTarget;
          if (!area.value.trim()) return;
          await escribirlo();
          repartir(ctx, ficha, area.value.trim(), { boton, estado, area });
        },
      }, ['Repartir en notas']),
      el('button', { class: 'boton', 'data-tono': 'discreto', type: 'button', onclick: cerrarHoja }, ['Cancelar']),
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

/** En el menú, solo lo que pide hacer algo distinto: lo que hay que cambiar o quitar. */
export function resumenDeOtrosAnios(datos, nombre) {
  if (!hayCuaderno(datos)) return null;
  const dicha = notasDelPlato(datos, nombre)[0];
  if (!dicha || !['cambiar', 'quitar'].includes(dicha.nota.verbo)) return null;
  return `En ${dicha.ficha.anio}: ${dicha.nota.detalle || (dicha.nota.verbo === 'quitar' ? 'mejor quitarlo' : 'cambiarlo')}`;
}

/** La entrada a lo de otros años desde una comida que lleva su nombre. */
export function filaDeOtrosAnios(ctx, titulo) {
  const [ultima] = hayCuaderno(ctx.vista.datos) ? fichasDelTitulo(ctx.vista.datos, titulo) : [];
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
      () => { toque(); abrirCelebracion(ctx, ficha.clave, ficha.anio); }, ctx,
    ))),
  ]);
}
