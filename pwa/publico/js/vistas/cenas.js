/**
 * Cenas: la semana como plan, el recetario y cómo se cocina en casa.
 *
 * Es la sexta pestaña (`specs/propuesta-cenas.html`, A4). La pantalla enseña
 * la semana en curso —lo escrito y, en cada noche vacía, «Proponer»— y debajo
 * dos filas que abren su pantalla: el recetario, con lo que se dijo de cada
 * receta (B1), y cómo se cocina en casa, con la dieta y la línea de las niñas
 * (D1). Hoy
 * corrige la noche; esta pantalla planifica la semana (E1).
 *
 * Las propuestas son del séptimo encargo de IA (C1). Antes de pedirlas se
 * puede escribir lo que hay más o menos en casa, que viaja con esa petición y
 * no se guarda (la nota de E).
 */

import {
  avisar, botonIcono, campo, carruselDePropuestas, conVerbosAlDeslizar, crecerConTexto, el, entrada, filaConFlecha, icono,
  senalarLineas, vaciar,
} from '../ui.js';
import { abrirFormulario, abrirPantalla, cerrarFormulario, volver } from '../pantallas.js';
import { toque } from '../native.js';
import { guardar, pedirReceta, proponerCenas, retirar } from '../sincronizacion.js';
import { nuevoId } from '../modelo.js';
import {
  INICIALES_DIA, MESES_LARGOS, formatearFechaLarga, hoy, indiceDia, iso, lunesDe, sumarDias,
} from '../semana.js';
import {
  VEREDICTOS, cenaDe, deLasDeSiempre, elegirPropuesta, escribirNoche, hayCenas, laQueHay, nochesDeLaSemana,
  platoDe, platoDeLasNinas, recetaPorId, recetas, usoDeReceta, vaciarNoche, veredictoDeReceta,
} from '../cenas.js';
import { TOPE_DE_CUANTO, TOPE_DE_NOTA_DE_PLATO } from '../compra-reglas.js';
import { cantidadEnProporcion, ingredientesEnProporcion, lineasDe, notaConCuando } from '../receta-cantidades.js';
import { barraParaAfinar, conversacion } from './afinar.js';

/** El lunes de la semana que se está mirando. Se pierde al cerrar sesión. */
let lunesVisto = null;

export function reiniciarCenas() {
  lunesVisto = null;
}

export function pintarCenas(pantalla, subcabecera, ctx) {
  const datos = ctx.vista.datos;
  vaciar(pantalla);
  vaciar(subcabecera);

  if (!hayCenas(datos)) {
    pantalla.append(el('p', { class: 'vacio', texto: 'Las cenas son de quien vive en casa.' }));
    return;
  }

  const lunes = lunesVisto || lunesDe(hoy());
  subcabecera.append(tiraDeLaSemana(lunes, ctx));

  pantalla.append(
    semana(lunes, ctx),
    el('div', { class: 'grupo' }, [
      filaConFlecha('Recetario', () => { toque(); abrirRecetario(ctx); }, { nota: String(recetas(datos).length) }),
      filaConFlecha('Cómo se cocina en casa', () => { toque(); abrirCocina(ctx); }, {
        nota: datos.cenas_casa?.dieta ? null : 'sin escribir',
      }),
    ]),
  );
}

/** Lo que ofrece el «+» en Cenas. */
export function nuevoEnCenas(ctx) {
  if (!hayCenas(ctx.vista.datos)) return [];
  const lunes = lunesVisto || lunesDe(hoy());
  const noches = nochesDeLaSemana(lunes).map(iso).filter((n) => n >= iso(hoy()));
  return [
    { texto: 'Receta', emoji: '📖', accion: () => abrirFormularioReceta(ctx, null) },
    noches.length ? { texto: 'Rellenar la semana', emoji: '✨', accion: () => abrirRellenar(noches, ctx) } : null,
  ];
}

// ------------------------------------------------------------ La semana --

/**
 * La tira de la semana, la de meeting-ops-air (`specs/propuesta-cenas-segunda-vuelta.html`,
 * A1): siete columnas fijas de lunes a domingo, la flecha es una semana y el
 * punto dice qué noche tiene cena. Lo pasado va atenuado y se sigue pudiendo
 * tocar, para corregir lo que se cenó o dar el veredicto.
 */
function tiraDeLaSemana(lunes, ctx) {
  const datos = ctx.vista.datos;
  const hoyIso = iso(hoy());
  const mover = (dias) => { toque(); lunesVisto = sumarDias(lunes, dias); ctx.refrescar(); };

  return el('div', { class: 'tira' }, [
    el('button', { class: 'tira-flecha', type: 'button', 'aria-label': 'La semana anterior', onclick: () => mover(-7) }, ['‹']),
    el('div', { class: 'tira-dias' }, nochesDeLaSemana(lunes).map((noche) => {
      const fecha = iso(noche);
      const plato = platoDe(datos, cenaDe(datos, fecha));
      return el('button', {
        class: 'tira-dia', type: 'button',
        'data-hoy': fecha === hoyIso ? 'si' : null,
        'data-pasado': fecha < hoyIso ? 'si' : null,
        'aria-label': `${formatearFechaLarga(noche)}: ${plato || 'sin cena'}`,
        onclick: () => { toque(); abrirNoche(fecha, ctx); },
      }, [
        el('span', { class: 'tira-letra', texto: INICIALES_DIA[indiceDia(noche)] }),
        el('span', { class: 'tira-num', texto: String(noche.getDate()) }),
        el('span', { class: 'tira-punto', 'data-hay': plato ? 'si' : null, 'aria-hidden': 'true' }),
      ]);
    })),
    el('button', { class: 'tira-flecha', type: 'button', 'aria-label': 'La semana siguiente', onclick: () => mover(7) }, ['›']),
  ]);
}

function semana(lunes, ctx) {
  const datos = ctx.vista.datos;
  const hoyIso = iso(hoy());
  const esEsta = iso(lunes) === iso(lunesDe(hoy()));
  const domingo = sumarDias(lunes, 6);
  const mes = MESES_LARGOS[domingo.getMonth()];
  // Debajo de la tira, solo lo que queda por delante: lo pasado está en la
  // tira, atenuado, y se abre desde allí.
  const noches = nochesDeLaSemana(lunes).filter((n) => iso(n) >= hoyIso);
  const grupo = el('div', { class: 'grupo' }, [
    el('p', { class: 'grupo-titulo', texto: `${esEsta ? 'Esta semana' : 'Esa semana'} · ${mes}` }),
  ]);

  if (!noches.length) {
    grupo.append(el('p', { class: 'pista', texto: 'Esta semana ya ha pasado. Toca un día arriba para ver o corregir lo que se cenó.' }));
    if (!esEsta) {
      grupo.append(el('button', {
        class: 'boton-mini', type: 'button',
        onclick: () => { toque(); lunesVisto = null; ctx.refrescar(); },
      }, ['Volver a esta semana']));
    }
    return grupo;
  }

  for (const noche of noches) grupo.append(filaDeNoche(noche, ctx, hoyIso));

  // Rellenar recorre las noches que quedan, una fila por noche (B2); las que
  // ya tienen cena salen con la suya como primera alternativa (C1).
  const vacias = noches.filter((n) => !platoDe(datos, cenaDe(datos, iso(n)))).length;
  grupo.append(el('button', {
    class: 'boton cenas-rellenar', type: 'button', 'data-con-icono': 'si',
    'data-tono': vacias ? null : 'discreto',
    onclick: () => { toque(); abrirRellenar(noches.map(iso), ctx); },
  }, [icono('destello'), vacias ? `Rellenar la semana (${vacias})` : 'Otras ideas para la semana']));
  return grupo;
}

function filaDeNoche(noche, ctx, hoyIso) {
  const datos = ctx.vista.datos;
  const fecha = iso(noche);
  const cena = cenaDe(datos, fecha);
  const plato = platoDe(datos, cena);
  const ninas = platoDeLasNinas(datos, cena);
  const veredicto = VEREDICTOS.find((v) => v.id === cena?.veredicto);

  return el('button', {
    class: 'cena-fila', type: 'button',
    'data-hoy': fecha === hoyIso ? 'si' : null,
    'data-vacia': plato ? null : 'si',
    'aria-label': `${formatearFechaLarga(noche)}: ${plato || 'sin decidir'}`,
    onclick: () => { toque(); abrirNoche(fecha, ctx); },
  }, [
    el('span', { class: 'cena-dia' }, [
      el('span', { class: 'cena-dia-letra', texto: INICIALES_DIA[indiceDia(noche)] }),
      el('span', { class: 'cena-dia-num', texto: String(noche.getDate()) }),
    ]),
    el('span', { class: 'cena-texto' }, [
      el('span', { class: 'cena-plato', texto: plato || (fecha >= hoyIso ? 'Proponer' : '—') }),
      ninas ? el('span', { class: 'cena-ninas', texto: `Las niñas: ${ninas}` }) : null,
    ]),
    veredicto ? el('span', { class: 'cena-veredicto', title: veredicto.nombre, texto: veredicto.emoji }) : null,
  ]);
}

// ------------------------------------------------------------ Una noche --

/** Las recetas como sugerencias del campo: escribir una la enlaza. */
function listaDeRecetas(datos) {
  const id = `recetas-${Math.random().toString(36).slice(2, 8)}`;
  return {
    id,
    nodo: el('datalist', { id }, recetas(datos).filter((r) => !r.para_invitados).map((r) => el('option', { value: r.nombre }))),
  };
}

/** Lo que se va a escribir en el campo de lo que hay en casa, compartido entre
 *  las hojas de una misma sesión: se escribe una vez y vale para la tarde. */
let despensa = '';

function campoDespensa() {
  const hay = entrada({ value: despensa, placeholder: 'Calabacín, pollo, medio brócoli' });
  hay.addEventListener('input', () => { despensa = hay.value; });
  return {
    control: hay,
    nodo: campo('Qué hay en casa', hay, 'Opcional. Se tiene en cuenta al proponer y no se guarda.'),
  };
}

function pintarPropuesta(propuesta) {
  return [
    el('p', { class: 'propuesta-que', texto: propuesta.que }),
    propuesta.porque ? el('p', { class: 'propuesta-porque', texto: propuesta.porque }) : null,
    propuesta.ninas ? el('p', { class: 'propuesta-porque', texto: `Las niñas: ${propuesta.ninas}` }) : null,
  ];
}

/** Lo que se cena una noche, de la noche o de las niñas: se escribe en una hoja. */
function abrirQueSeCena(fecha, ctx) {
  const datos = ctx.vista.datos;
  const cena = cenaDe(datos, fecha);
  const [a, m, d] = fecha.split('-').map(Number);

  abrirFormulario(`Cena del ${formatearFechaLarga(new Date(a, m - 1, d))}`, (cuerpo) => {
    const lista = listaDeRecetas(datos);
    const que = entrada({ value: platoDe(datos, cena), placeholder: 'Lubina a la plancha', list: lista.id });
    const ninas = entrada({ value: platoDeLasNinas(datos, cena), placeholder: 'Lo mismo', list: lista.id });
    cuerpo.append(
      lista.nodo,
      campo('Qué se cena', que, 'Una receta del recetario, o lo que sea: «pizza, pedida», «fuera».'),
      campo('Las niñas', ninas, 'Solo si cenan otra cosa.'),
      el('div', { class: 'acciones' }, [
        el('button', {
          class: 'boton crecer', type: 'button',
          onclick: async () => {
            if (que.value.trim() || ninas.value.trim()) {
              await escribirNoche(datos, fecha, { que: que.value, ninas: ninas.value }, ctx.vista.yo.id);
            } else if (cena) await vaciarNoche(fecha);
            toque('media');
            cerrarFormulario();
            ctx.refrescar();
          },
        }, ['Guardar']),
      ]),
    );
  });
}

export function abrirNoche(fecha, ctx) {
  const datos = ctx.vista.datos;
  const cena = cenaDe(datos, fecha);
  const [a, m, d] = fecha.split('-').map(Number);
  const noche = new Date(a, m - 1, d);
  const pasada = fecha <= iso(hoy());

  abrirPantalla(`Cena del ${formatearFechaLarga(noche)}`, (cuerpo) => {
    const escribir = () => { toque(); abrirQueSeCena(fecha, ctx); };
    cuerpo.append(el('div', { class: 'grupo' }, [
      filaConFlecha('Se cena', escribir, { nota: platoDe(datos, cena) || 'sin decidir' }),
      filaConFlecha('Las niñas', escribir, { nota: platoDeLasNinas(datos, cena) || 'lo mismo' }),
    ]));
    // La receta del plato apuntado, con sus ingredientes y sus pasos (C1).
    const receta = cena?.receta_id ? recetaPorId(datos, cena.receta_id) : null;
    if (receta) cuerpo.append(bloqueDeReceta(receta, ctx));

    // El veredicto, cuando ya se ha cenado (F1): lo que hace que la
    // sugerencia aprenda. Se escribe al tocarlo, y tocar el puesto lo quita.
    if (pasada && cena) {
      cuerpo.append(el('div', { class: 'grupo' }, [
        el('p', { class: 'grupo-titulo', texto: '¿Qué tal?' }),
        el('div', { class: 'opciones' }, VEREDICTOS.map((v) => el('button', {
          class: 'opcion', type: 'button', 'aria-pressed': cena.veredicto === v.id ? 'true' : 'false',
          onclick: async () => {
            toque();
            await escribirNoche(datos, fecha, {
              que: platoDe(datos, cena), ninas: platoDeLasNinas(datos, cena),
              veredicto: cena.veredicto === v.id ? null : v.id,
            }, ctx.vista.yo.id);
            ctx.refrescar();
          },
        }, [`${v.emoji} ${v.nombre}`]))),
      ]));
    }

    // Proponer va debajo: es lo que se hace cuando no se sabe qué poner arriba.
    // Dos fuentes (D4): «Algo nuevo» lo pide a la IA, con lo que hay en casa;
    // «De las de siempre» sale del recetario, sin IA. En las dos, lo ya
    // apuntado esa noche es la primera alternativa (C1).
    const hay = campoDespensa();
    // Sin red se empieza por las del recetario, que están en el teléfono.
    let fuente = navigator.onLine ? 'nueva' : 'siempre';
    hay.nodo.hidden = fuente !== 'nueva';
    const conLaQueHay = (lista, mas) => {
      const actual = laQueHay(datos, fecha);
      return !mas && actual ? [actual, ...lista.filter((p) => p.que !== actual.que)] : lista;
    };
    const hacerCarrusel = () => carruselDePropuestas({
      pedir: async ({ mas, yaDichas }) => {
        if (mas) toque();
        const lista = fuente === 'siempre'
          ? deLasDeSiempre(datos, fecha, { descartadas: yaDichas })
          : await proponerCenas([fecha], { hay: hay.control.value, descartadas: yaDichas });
        return conLaQueHay(lista, mas);
      },
      pintar: pintarPropuesta,
      clave: (propuesta) => propuesta.que,
      holgado: true,
      etiquetaMas: 'Otras',
      verbo: {
        texto: 'Elegir',
        hacer: async (propuesta) => {
          toque('media');
          if (!propuesta.actual) await elegirPropuesta(datos, fecha, propuesta, ctx.vista.yo.id);
          volver();
          avisar(propuesta.actual ? 'Se queda la que había' : `Apuntado: ${propuesta.que}`);
          ctx.refrescar();
        },
      },
    });
    let carrusel = hacerCarrusel();
    const hueco = el('div', {}, [carrusel.nodo]);

    const fuentes = el('div', { class: 'opciones' }, [
      { id: 'nueva', nombre: 'Algo nuevo' },
      { id: 'siempre', nombre: 'De las de siempre' },
    ].map((opcion) => el('button', {
      class: 'opcion', type: 'button', 'aria-pressed': opcion.id === fuente ? 'true' : 'false',
      onclick: (evento) => {
        if (fuente === opcion.id) return;
        fuente = opcion.id;
        for (const otro of evento.currentTarget.parentElement.children) otro.setAttribute('aria-pressed', 'false');
        evento.currentTarget.setAttribute('aria-pressed', 'true');
        hay.nodo.hidden = fuente !== 'nueva';
        boton.lastChild.textContent = fuente === 'nueva' ? 'Proponer con IA' : 'Ver las de siempre';
        carrusel = hacerCarrusel();
        vaciar(hueco).append(carrusel.nodo);
      },
    }, [opcion.nombre])));

    const boton = el('button', {
      class: 'boton', type: 'button', 'data-tono': 'discreto', 'data-con-icono': 'si',
      onclick: () => { toque(); carrusel.abrir(); },
    }, [icono('destello'), fuente === 'nueva' ? 'Proponer con IA' : 'Ver las de siempre']);

    cuerpo.append(el('div', { class: 'cenas-proponer' }, [
      el('p', { class: 'grupo-titulo', texto: cena ? 'Otra cosa' : 'Proponer' }),
      fuentes,
      hay.nodo,
      boton,
      hueco,
    ]));
  }, [
    cena ? botonIcono('borrar', {
      etiqueta: 'Dejar la noche sin nada',
      tono: 'peligro',
      onclick: async () => {
        await vaciarNoche(fecha);
        toque('media');
        volver();
        ctx.refrescar();
      },
    }) : null,
  ], { clave: `noche:${fecha}`, otraVez: () => abrirNoche(fecha, ctx) });
}

// ------------------------------------------------------ Rellenar la semana --

/** Las propuestas para rellenar: de la IA, o del recetario si no hay red. Varias
 *  para una noche, o una por noche si se piden más. */
function proponerParaRellenar(datos, fechas, { hay, descartadas }) {
  if (navigator.onLine) return proponerCenas(fechas, { hay, descartadas });
  if (fechas.length === 1) return deLasDeSiempre(datos, fechas[0], { descartadas });
  const dichas = [...descartadas];
  return fechas.map((fecha) => {
    const [propuesta] = deLasDeSiempre(datos, fecha, { descartadas: dichas });
    if (propuesta) dichas.push(propuesta.que);
    return propuesta;
  }).filter(Boolean);
}

/**
 * Rellenar la semana: una fila por noche, con el día fijo delante
 * (`specs/propuesta-cenas-segunda-vuelta.html`, B2). Cada fila tiene su casilla,
 * sus flechas para pasar de alternativa y su destello para pedir cinco más
 * para esa noche. Una noche que ya tiene cena empieza con la suya y sin marcar
 * (C1); solo se apunta lo marcado.
 */
function abrirRellenar(fechas, ctx) {
  const datos = ctx.vista.datos;

  abrirFormulario('Rellenar la semana', (cuerpo) => {
    const hay = campoDespensa();
    const filas = fechas.map((fecha) => {
      const actual = laQueHay(datos, fecha);
      return { fecha, alternativas: actual ? [actual] : [], indice: 0, marcada: false, nodo: null };
    });
    const lista = el('div', { class: 'cenas-propuestas' });
    const apuntar = el('button', { class: 'boton crecer', type: 'button' }, ['Apuntar']);
    const todas = el('button', {
      class: 'boton', type: 'button', 'data-tono': 'discreto', 'data-con-icono': 'si',
    }, [icono('destello'), 'Proponer para todas']);

    const yaDichas = () => filas.flatMap((f) => f.alternativas.map((p) => p.que));
    const elegida = (fila) => fila.alternativas[fila.indice] || null;

    function pintarFila(fila) {
      const [a, m, d] = fila.fecha.split('-').map(Number);
      const noche = new Date(a, m - 1, d);
      const propuesta = elegida(fila);
      const nodo = el('div', { class: 'relleno', 'data-marcada': fila.marcada ? 'si' : null }, [
        el('span', { class: 'cena-dia' }, [
          el('span', { class: 'cena-dia-letra', texto: INICIALES_DIA[indiceDia(noche)] }),
          el('span', { class: 'cena-dia-num', texto: String(noche.getDate()) }),
        ]),
        el('button', {
          class: 'relleno-casilla', type: 'button', 'aria-pressed': fila.marcada ? 'true' : 'false',
          'aria-label': `Apuntar esta para el ${formatearFechaLarga(noche)}`,
          disabled: !propuesta || propuesta.actual,
          onclick: () => { toque(); fila.marcada = !fila.marcada; repintar(); },
        }, [fila.marcada ? icono('visto') : null]),
        el('div', { class: 'cena-texto' }, propuesta ? pintarPropuesta(propuesta)
          : [el('p', { class: 'propuesta-porque', texto: 'Sin propuesta todavía' })]),
        el('span', { class: 'relleno-mandos' }, [
          el('button', {
            class: 'propuesta-flecha', type: 'button', 'aria-label': 'Alternativa anterior',
            disabled: fila.indice === 0, onclick: () => mover(fila, -1),
          }, ['‹']),
          el('button', {
            class: 'propuesta-flecha', type: 'button', 'aria-label': 'Alternativa siguiente',
            disabled: fila.indice >= fila.alternativas.length - 1, onclick: () => mover(fila, 1),
          }, ['›']),
          el('button', {
            class: 'relleno-destello', type: 'button', 'aria-label': `Cinco más para el ${formatearFechaLarga(noche)}`,
            onclick: () => masParaLaNoche(fila),
          }, [icono('destello')]),
        ]),
      ]);
      fila.nodo = nodo;
      return nodo;
    }

    function repintar() {
      vaciar(lista).append(...filas.map(pintarFila));
      const cuantas = filas.filter((f) => f.marcada && elegida(f) && !elegida(f).actual).length;
      apuntar.textContent = cuantas ? `Apuntar las marcadas (${cuantas})` : 'Apuntar';
      apuntar.disabled = !cuantas;
    }

    // Pasar a otra alternativa la marca; volver a la que había la desmarca.
    function mover(fila, pasos) {
      toque();
      fila.indice = Math.min(fila.alternativas.length - 1, Math.max(0, fila.indice + pasos));
      fila.marcada = !elegida(fila)?.actual;
      repintar();
    }

    async function masParaLaNoche(fila) {
      toque();
      fila.nodo?.setAttribute('data-pensando', 'si');
      try {
        const nuevas = await proponerParaRellenar(datos, [fila.fecha], { hay: hay.control.value, descartadas: yaDichas() });
        if (!nuevas.length) { avisar('No ha propuesto nada'); return; }
        fila.indice = fila.alternativas.length;
        fila.alternativas.push(...nuevas);
        fila.marcada = true;
      } catch (error) {
        avisar(error.message || 'No he podido pedírselo');
      } finally {
        repintar();
      }
    }

    todas.onclick = async () => {
      toque();
      todas.disabled = true;
      todas.lastChild.textContent = 'Pensando…';
      try {
        const nuevas = await proponerParaRellenar(datos, fechas, { hay: hay.control.value, descartadas: yaDichas() });
        if (!nuevas.length) avisar('No ha propuesto nada');
        nuevas.slice(0, filas.length).forEach((propuesta, i) => {
          const fila = filas[i];
          const tenia = elegida(fila)?.actual;
          fila.alternativas.push(propuesta);
          // Una noche con cena se queda con la suya; las vacías saltan a la nueva.
          if (!tenia) { fila.indice = fila.alternativas.length - 1; fila.marcada = true; }
        });
      } catch (error) {
        avisar(error.message || 'No he podido pedírselo');
      } finally {
        todas.disabled = false;
        todas.lastChild.textContent = 'Otras para todas';
        repintar();
      }
    };

    apuntar.onclick = async () => {
      const elegidas = filas.filter((f) => f.marcada && elegida(f) && !elegida(f).actual);
      if (!elegidas.length) return;
      toque('media');
      for (const fila of elegidas) await elegirPropuesta(datos, fila.fecha, elegida(fila), ctx.vista.yo.id);
      cerrarFormulario();
      avisar(elegidas.length === 1 ? 'Apuntada' : `Apuntadas ${elegidas.length}`);
      ctx.refrescar();
    };

    repintar();
    cuerpo.append(
      el('p', { class: 'pista', texto: 'Una fila por noche. Las flechas pasan de una alternativa a otra, el destello pide cinco más para esa noche y solo se apunta lo marcado.' }),
      hay.nodo,
      todas,
      lista,
      el('div', { class: 'acciones' }, [
        apuntar,
      ]),
    );
  });
}

// ------------------------------------------------ Cómo se cocina en casa --

const CASILLAS = [
  { id: 'cocina', nombre: 'Con qué cocináis', ejemplo: 'Plancha, horno y olla exprés; nada de freír.' },
  { id: 'dieta', nombre: 'Qué dieta', ejemplo: 'Cenas ligeras: proteína y verdura, poco hidrato.' },
  { id: 'dieta_ninas', nombre: 'Las niñas', ejemplo: 'Pueden tomar hidrato; nada picante.' },
];

function abrirCocina(ctx) {
  abrirPantalla('Cómo se cocina en casa', (cuerpo, capa) => cocina(cuerpo, ctx, capa), [], { clave: 'cocina' });
}

function cocina(cuerpo, ctx, capa) {
  const casa = ctx.vista.datos.cenas_casa || {};

  // Solo quien administra lo cambia (D1); los demás lo leen.
  if (!ctx.vista.esAdministrador()) {
    for (const casilla of CASILLAS) {
      cuerpo.append(el('div', { class: 'campo' }, [
        el('label', { texto: casilla.nombre }),
        el('p', { texto: casa[casilla.id] || '—' }),
      ]));
    }
    cuerpo.append(el('p', { class: 'pista', texto: 'Lo cambia quien administra.' }));
    return;
  }

  const controles = {};
  for (const casilla of CASILLAS) {
    const area = el('textarea', { rows: '2', placeholder: casilla.ejemplo });
    area.value = casa[casilla.id] || '';
    controles[casilla.id] = area;
    cuerpo.append(campo(casilla.nombre, area));
  }
  cuerpo.append(
    el('p', { class: 'pista', texto: 'Texto libre. Es lo que se le da a la IA cada vez que propone.' }),
  );
  const puesto = () => Object.fromEntries(CASILLAS.map((c) => [c.id, controles[c.id].value.trim()]));
  let antes = JSON.stringify(puesto());
  capa.alSalir = {
    cambiado: () => JSON.stringify(puesto()) !== antes,
    guardar: async () => {
      antes = JSON.stringify(puesto());
      await guardar('cenas_casa', 'cenas', puesto());
      toque('media');
      avisar('Guardado');
      ctx.refrescar();
    },
  };
}

// ------------------------------------------------------------ Recetario --

function abrirRecetario(ctx) {
  abrirPantalla('Recetario', (cuerpo) => recetario(cuerpo, ctx), [
    botonIcono('mas', { etiqueta: 'Nueva receta', onclick: () => { toque(); abrirFormularioReceta(ctx, null); } }),
  ], { clave: 'recetario', otraVez: () => abrirRecetario(ctx) });
}

/** Una receta para mirarla; se cambia en su formulario, y la barra de abajo lleva
 *  a él ya hablando. Desde un plato del menú, `delPlato` es lo que ese formulario
 *  necesita de él: `{ plato, comensales }`. */
export function abrirReceta(ctx, id, delPlato = {}) {
  const receta = recetaPorId(ctx.vista.datos, id);
  if (!receta) return;
  abrirPantalla(receta.nombre, (cuerpo, capa) => {
    if (delPlato.plato) {
      cuerpo.append(el('div', { class: 'grupo' }, [
        el('p', { class: 'grupo-titulo', texto: 'En el menú' }),
        el('div', { class: 'receta-menu' }, [el('div', {}, resumenDelMenu(delPlato.plato.leer()))]),
      ]));
    }
    const pie = [receta.como, receta.tiempo ? `${receta.tiempo} min` : null, receta.etiquetas].filter(Boolean).join(' · ');
    if (pie) cuerpo.append(el('p', { class: 'pista', texto: pie }));
    cuerpo.append(bloqueDeReceta(receta, ctx, delPlato));
    if (receta.nota) {
      cuerpo.append(el('div', { class: 'grupo' }, [
        el('p', { class: 'grupo-titulo', texto: 'Nota' }), el('p', { texto: receta.nota }),
      ]));
    }
    barraParaAfinar(capa, () => abrirFormularioReceta(ctx, id, { ...delPlato, hablar: true }));
  }, [
    botonIcono('editar', { etiqueta: 'Editar la receta', onclick: () => abrirFormularioReceta(ctx, id, delPlato) }),
    quitarReceta(ctx, receta, volver),
  ], { clave: `receta:${id}`, otraVez: () => abrirReceta(ctx, id, delPlato) });
}

const quitarReceta = (ctx, receta, despues = () => {}) => botonIcono('borrar', {
  etiqueta: 'Quitar del recetario', tono: 'peligro',
  onclick: async () => {
    await retirar('receta', receta.id);
    toque('media');
    despues();
    avisar('Quitada del recetario; lo cenado se queda');
    ctx.refrescar();
  },
});

function recetario(cuerpo, ctx) {
  const datos = ctx.vista.datos;
  const lista = recetas(datos);

  // Lo que es, dicho donde se mira: no es un libro de recetas con pasos.
  cuerpo.append(el('p', {
    class: 'pista',
    texto: 'Los platos que ya habéis cenado o apuntado, con su receta cuando se ha escrito. La IA repite lo que gustó y no vuelve a lo que no, y «De las de siempre» propone desde aquí sin IA.',
  }));
  if (!lista.length) {
    cuerpo.append(el('p', { class: 'pista', texto: 'Se llena solo al elegir lo que se propone, o a mano.' }));
  }

  const filas = el('div', { class: 'grupo' });
  if (lista.length) cuerpo.append(filas);
  for (const receta of lista) {
    const veredicto = VEREDICTOS.find((v) => v.id === veredictoDeReceta(datos, receta.id));
    const uso = usoDeReceta(datos, receta.id);
    const pie = [
      receta.para_invitados ? 'Para invitados' : null,
      receta.como,
      receta.tiempo ? `${receta.tiempo} min` : null,
      uso.veces ? `${uso.veces} ${uso.veces === 1 ? 'vez' : 'veces'}` : receta.para_invitados ? null : 'sin cenar todavía',
    ].filter(Boolean).join(' · ');
    filas.append(conVerbosAlDeslizar(el('button', {
      class: 'receta-fila', type: 'button',
      onclick: () => { toque(); abrirReceta(ctx, receta.id); },
    }, [
      el('span', { class: 'cena-texto' }, [
        el('span', { class: 'cena-plato', texto: receta.nombre }),
        el('span', { class: 'cena-ninas', texto: pie }),
      ]),
      veredicto ? el('span', { class: 'cena-veredicto', title: veredicto.nombre, texto: veredicto.emoji }) : null,
    ]), [
      botonIcono('editar', { etiqueta: `Editar ${receta.nombre}`, tono: 'discreto', onclick: () => abrirFormularioReceta(ctx, receta.id) }),
      quitarReceta(ctx, receta),
    ]));
  }
}

// ------------------------------------------------------------ La receta --

/** Lo más que viaja de la nota de una receta al afinarla. */
const TOPE_DE_NOTA_QUE_VIAJA = 1500;

/** Pide la receta a la IA y la guarda en el recetario. Lo que ya estuviera
 *  escrito a mano en el tiempo se respeta. */
async function completarReceta(receta) {
  const escrita = await pedirReceta(receta.id);
  if (!escrita.ingredientes.length) throw new Error('sin receta');
  await guardar('receta', receta.id, {
    ingredientes: escrita.ingredientes.join('\n'),
    ingredientes_datos: null,
    pasos: escrita.pasos.join('\n'),
    ...(receta.tiempo || !escrita.tiempo ? {} : { tiempo: escrita.tiempo }),
  });
  return escrita;
}

/**
 * La receta de un plato en el detalle de la noche: los ingredientes y los
 * pasos si ya están, y si no «Cómo se hace», que los pide a la IA y los deja
 * guardados para la próxima vez (specs/propuesta-recurrentes-y-recetas.html,
 * C1). Se corrigen a mano desde el recetario.
 */
function bloqueDeReceta(receta, ctx, delPlato = {}) {
  const nodo = el('div', { class: 'grupo receta-escrita' });
  const pintar = (r) => {
    vaciar(nodo);
    const ingredientes = lineasDe(r.ingredientes);
    const pasos = lineasDe(r.pasos);
    if (!ingredientes.length && !pasos.length) {
      const boton = el('button', {
        class: 'boton-mini receta-pedir', type: 'button',
        onclick: async () => {
          toque();
          boton.disabled = true;
          boton.lastChild.textContent = 'Escribiendo la receta…';
          try {
            const escrita = await completarReceta(r);
            pintar({ ...r, ingredientes: escrita.ingredientes.join('\n'), pasos: escrita.pasos.join('\n'), tiempo: r.tiempo || escrita.tiempo });
          } catch {
            avisar('No se ha podido escribir la receta; prueba otra vez');
            boton.disabled = false;
            boton.lastChild.textContent = 'Cómo se hace';
          }
        },
      }, [icono('destello'), el('span', { texto: 'Cómo se hace' })]);
      nodo.append(boton);
      return;
    }
    if (r.cuando) nodo.append(el('p', { class: 'grupo-titulo', texto: 'Cuándo se hace' }), el('p', { class: 'receta-cuando', texto: r.cuando }));
    if (ingredientes.length) {
      nodo.append(
        el('p', { class: 'grupo-titulo', texto: r.raciones ? `Ingredientes · para ${r.raciones}` : `Ingredientes · ${ingredientes.length}` }),
        el('ul', { class: 'receta-ingredientes' }, ingredientes.map((i) => el('li', { texto: i }))),
      );
    }
    if (pasos.length) {
      nodo.append(
        el('p', { class: 'grupo-titulo', texto: r.tiempo ? `Cómo se hace · ${r.tiempo} min` : 'Cómo se hace' }),
        el('ol', { class: 'receta-pasos' }, pasos.map((p) => el('li', { texto: p }))),
      );
    }
    nodo.append(el('button', {
      class: 'enlace-discreto', type: 'button',
      onclick: () => { toque(); abrirFormularioReceta(ctx, r.id, delPlato); },
    }, ['Corregir la receta']));
  };
  pintar(receta);
  return nodo;
}

const mismoNombre = (a, b) => String(a).trim().toLocaleLowerCase('es') === String(b).trim().toLocaleLowerCase('es');

/** El recetario para elegir una: las de invitados primero, que es para lo que se
 *  abre. Con `actual`, la que tiene ya el plato va marcada y se puede dejar sin
 *  ninguna; `alElegir` recibe entonces `null`. */
export function abrirElegirReceta(ctx, { actual = null, alElegir }) {
  const todas = recetas(ctx.vista.datos);
  const elegir = (id) => { toque(); volver(); alElegir(id); };
  abrirPantalla('Elegir una receta', (cuerpo) => {
    const lista = el('div');
    const buscador = el('input', {
      type: 'search', placeholder: 'Buscar una receta', 'aria-label': 'Buscar una receta',
      oninput: () => pintar(),
    });
    const llano = (texto) => String(texto).normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
    const pintar = () => {
      vaciar(lista);
      const busca = llano(buscador.value.trim());
      const salen = todas.filter((r) => llano(r.nombre).includes(busca));
      for (const [titulo, suyas] of [
        ['Para invitados', salen.filter((r) => r.para_invitados)], ['De diario', salen.filter((r) => !r.para_invitados)],
      ]) {
        if (!suyas.length) continue;
        lista.append(el('div', { class: 'grupo' }, [
          el('p', { class: 'grupo-titulo', texto: titulo }),
          ...suyas.map((r) => filaConFlecha(r.nombre, () => elegir(r.id), {
            nota: r.id === actual ? 'La de ahora' : r.ingredientes ? null : 'sin escribir',
          })),
        ]));
      }
      if (!salen.length) lista.append(el('p', { class: 'vacio', texto: 'Ninguna se llama así.' }));
    };
    pintar();
    if (todas.length > 8) cuerpo.append(el('div', { class: 'buscador quien-viene-buscar' }, [buscador]));
    if (actual) cuerpo.append(el('div', { class: 'grupo' }, [filaConFlecha('Ninguna', () => elegir(null))]));
    cuerpo.append(lista);
  });
}

/** Cuánto y cómo dice el menú que es un plato, tal como se lee en su receta. */
const resumenDelMenu = ({ cantidad, nota }) => [
  el('p', { class: 'receta-menu-cantidad', texto: cantidad || 'Sin cantidad' }),
  nota ? el('p', { class: 'receta-menu-nota', texto: nota }) : null,
];

/**
 * El formulario de una receta. Con `plato` es la de un plato del menú
 * (`specs/propuesta-afinar-la-receta.html`, E1): `{ id, nombre, leer, alGuardar,
 * dia }`, y lo que el menú dice de él va arriba y se guarda con la receta. Si el
 * plato no tenía, nace con su nombre y para sus comensales, se puede elegir una
 * del recetario en vez de escribirla, y `alElegir` recibe el identificador de la
 * que quede. Con `hablar` se abre con la barra lista para escribir.
 */
export function abrirFormularioReceta(ctx, id, { plato = null, comensales = null, alElegir = null, hablar = false } = {}) {
  const receta = id ? recetaPorId(ctx.vista.datos, id) : null;
  const nueva = Boolean(plato && !receta);

  abrirFormulario(receta ? receta.nombre : 'Una receta', (cuerpo, capa) => {
    const nombre = entrada({ value: receta?.nombre || plato?.nombre || '', placeholder: 'Lubina a la plancha' });
    const como = entrada({ value: receta?.como || '', placeholder: 'Plancha' });
    const tiempo = entrada({ value: receta?.tiempo ?? '', placeholder: '15', inputmode: 'numeric' });
    const etiquetas = entrada({ value: receta?.etiquetas || '', placeholder: 'ligera, proteína, verdura' });
    const cuadro = (valor, rows, placeholder, maxlength) => {
      const nodo = el('textarea', { rows, placeholder, maxlength });
      nodo.value = valor || '';
      return nodo;
    };
    const cuando = cuadro(receta?.cuando, '1', 'Todo el mismo día', 200);
    const nota = cuadro(receta?.nota, '3', 'Sal a la lubina, plancha fuerte y limón al final');
    const ingredientes = cuadro(receta?.ingredientes, '4', 'Uno por línea');
    const pasos = cuadro(receta?.pasos, '5', 'Un paso por línea');
    const delMenu = plato?.leer() || {};
    const menuCantidad = cuadro(delMenu.cantidad, '1', '2 kg, 3 bandejas', TOPE_DE_CUANTO);
    const menuNota = cuadro(delMenu.nota, '1', 'Se hornea la víspera', TOPE_DE_NOTA_DE_PLATO);
    // Se leen enteros aunque el formulario quede largo.
    const medir = [cuando, ingredientes, pasos, nota, menuCantidad, menuNota].map(crecerConTexto);

    // Para invitados: se ofrece en las comidas con gente y no en las cenas de
    // diario (`specs/compra-y-comidas-con-invitados.md` §6).
    let paraInvitados = Boolean(nueva || receta?.para_invitados);
    const paraQue = el('div', { class: 'seg', role: 'group', 'aria-label': 'Para cuándo' });
    const pintarParaQue = () => {
      vaciar(paraQue);
      for (const [valor, texto] of [[false, 'De diario'], [true, 'Para invitados']]) {
        paraQue.append(el('button', {
          type: 'button', 'aria-pressed': valor === paraInvitados ? 'true' : 'false',
          onclick: () => { paraInvitados = valor; pintarParaQue(); },
        }, [texto]));
      }
    };
    pintarParaQue();

    // ---- Para cuántos: lo único que se ajusta sin hablar (B3) ----
    const deCasa = (ctx.vista.datos.personas || []).filter((p) => p.circulo === 'familia').length;
    const raciones = entrada({
      value: receta?.raciones || (nueva && comensales) || '', placeholder: 'Los de casa', inputmode: 'numeric', 'aria-label': 'Para cuántos',
    });
    const cuantosSon = () => Math.min(Number.parseInt(raciones.value, 10) || deCasa, 200);
    // De donde sale la proporción: siempre de lo escrito y no de lo ya
    // redondeado, para que subir y bajar deje lo mismo que había.
    let base;
    const fijarBase = () => { base = { para: cuantosSon(), ingredientes: ingredientes.value, menu: menuCantidad.value }; };
    fijarBase();
    // Los pasos nombran cantidades que solo sabe corregir la IA.
    let pasosPara = cuantosSon();
    let cuandoCopiado = cuando.value.trim();

    const campos = { nombre, como, tiempo, raciones, etiquetas, ingredientes, pasos, cuando, nota, menuCantidad, menuNota };
    const enPantalla = () => Object.fromEntries(Object.entries(campos).map(([k, c]) => [k, c.value]));
    const quitarSenales = () => {
      for (const c of Object.values(campos)) { c.classList.remove('cambiado'); c.quitarSenal?.(); }
      resumen?.classList.remove('cambiado');
    };
    const poner = (valores) => {
      for (const [k, c] of Object.entries(campos)) if (k in valores) c.value = valores[k];
      medir.forEach((m) => m());
      pintarMenu();
    };

    // ---- En el menú: lo que dirá el plato al volver (E1) ----
    let resumen = null;
    const camposDelMenu = el('div', { hidden: true }, [campo('Cantidad', menuCantidad), campo('Nota', menuNota)]);
    const pintarMenu = () => {
      if (resumen) vaciar(resumen.firstChild).append(...resumenDelMenu({ cantidad: menuCantidad.value.trim(), nota: menuNota.value.trim() }).filter(Boolean));
    };
    if (plato) {
      resumen = el('div', { class: 'receta-menu' }, [
        el('div'),
        botonIcono('editar', {
          etiqueta: 'Corregir lo que dice el menú',
          onclick: () => {
            toque();
            resumen.hidden = true;
            camposDelMenu.hidden = false;
            medir.forEach((m) => m());
            menuCantidad.focus();
          },
        }),
      ]);
      pintarMenu();
      cuerpo.append(el('div', { class: 'grupo' }, [el('p', { class: 'grupo-titulo', texto: 'En el menú' }), resumen, camposDelMenu]));
    }
    const copiarCuando = () => {
      const dice = cuando.value.trim();
      if (!plato || dice === cuandoCopiado) return;
      menuNota.value = notaConCuando(menuNota.value, cuandoCopiado, dice).slice(0, TOPE_DE_NOTA_DE_PLATO);
      cuandoCopiado = dice;
      medir.forEach((m) => m());
      pintarMenu();
    };
    cuando.addEventListener('change', copiarCuando);

    const avisoDePasos = el('div', { class: 'receta-ajustar', hidden: true }, [
      el('p', { class: 'pista', role: 'status' }),
      el('button', { class: 'boton-mini receta-pedir', type: 'button', onclick: () => { toque(); charla.abrir(); pedir(ponerPasos().pide, ponerPasos().texto); } }, [
        icono('destello'), 'Poner los pasos al día',
      ]),
    ]);
    const ponerPasos = () => ({ texto: `Los pasos, para ${cuantosSon()}`, pide: `Pon los pasos al día para ${cuantosSon()}, y deja los ingredientes como están` });
    const ajustar = () => {
      const para = cuantosSon();
      if (para > 0 && base.para > 0) {
        const factor = para / base.para;
        quitarSenales();
        ingredientes.value = ingredientesEnProporcion(base.ingredientes, factor);
        menuCantidad.value = cantidadEnProporcion(base.menu, factor).slice(0, TOPE_DE_CUANTO);
        medir.forEach((m) => m());
        pintarMenu();
      }
      mirarPasos();
    };
    const mirarPasos = () => {
      if (!pasos.value.trim()) pasosPara = cuantosSon();
      avisoDePasos.hidden = pasosPara === cuantosSon();
      avisoDePasos.firstChild.textContent = `Las cantidades son para ${cuantosSon()}; los pasos siguen escritos para ${pasosPara}.`;
      charla?.actualizar();
    };
    const mover = (cuanto) => () => {
      toque();
      raciones.value = String(Math.max(1, Math.min(200, cuantosSon() + cuanto)));
      ajustar();
    };
    const paso = el('div', { class: 'paso receta-para' }, [
      el('button', { type: 'button', 'aria-label': 'Uno menos', onclick: mover(-1) }, ['−']),
      raciones,
      el('button', { type: 'button', 'aria-label': 'Uno más', onclick: mover(1) }, ['+']),
    ]);
    raciones.addEventListener('input', ajustar);
    raciones.addEventListener('focus', () => raciones.select());
    // Lo que se corrige a mano es la medida nueva de la que partir.
    for (const c of [ingredientes, menuCantidad]) c.addEventListener('input', () => fijarBase());
    menuCantidad.addEventListener('input', pintarMenu);
    menuNota.addEventListener('input', pintarMenu);
    pasos.addEventListener('input', () => mirarPasos());

    // ---- Afinarla hablando (A1 · D1) ----
    // Cada turno guarda cómo estaba todo antes: deshacerlo vuelve ahí, y se lleva
    // también lo que se pidió después.
    let turnos = [];
    let deshechos = null;
    const foto = () => ({ valores: enPantalla(), base, pasosPara, cuandoCopiado });
    const revelar = ({ valores, ...resto }) => {
      ({ base, pasosPara, cuandoCopiado } = resto);
      quitarSenales();
      poner(valores);
      mirarPasos();
    };
    const queHace = () => {
      const [conIngredientes, conPasos] = [ingredientes.value.trim(), pasos.value.trim()];
      if (!conIngredientes && !conPasos) return 'escribir';
      return conIngredientes && conPasos ? 'cambiar' : 'completar';
    };
    const atajos = () => {
      const hace = queHace();
      if (hace === 'escribir') return [{ texto: 'Escribirla con IA', pide: '', destello: true }];
      const otros = comensales && comensales !== cuantosSon()
        ? { texto: `Para los ${comensales} que sois`, pide: `Para ${comensales}` } : { texto: 'Menos gente' };
      return [
        hace === 'completar' ? { texto: 'Completarla', pide: '', destello: true } : null,
        pasosPara !== cuantosSon() ? ponerPasos() : null,
        otros,
        { texto: 'La víspera', pide: 'Hacerla la víspera y el mismo día solo terminarla' },
        { texto: 'Más rápida', pide: 'Más rápida de hacer' },
        { texto: 'Otra versión', pide: null },
      ].filter(Boolean);
    };
    const NOMBRES = {
      nombre: 'el nombre', ingredientes: 'los ingredientes', pasos: 'los pasos', tiempo: 'los minutos',
      como: 'cómo se cocina', raciones: 'para cuántos', etiquetas: 'las etiquetas', cuando: 'cuándo se hace',
      nota: 'la nota', menuCantidad: 'la cantidad del menú', menuNota: 'la nota del menú',
    };
    const CON_LINEAS = ['ingredientes', 'pasos', 'nota'];
    /** Señala lo que es distinto de `antes` y dice qué campos son. */
    const senalar = (antes) => {
      quitarSenales();
      const cambiados = Object.keys(NOMBRES).filter((k) => campos[k].value.trim() !== antes[k].trim());
      for (const k of cambiados) {
        if (k.startsWith('menu')) resumen?.classList.add('cambiado');
        if (!CON_LINEAS.includes(k)) { campos[k].classList.add('cambiado'); continue; }
        const habia = new Set(lineasDe(antes[k]));
        senalarLineas(campos[k], new Set(campos[k].value.split('\n').filter((l) => l.trim() && !habia.has(l.trim()))));
      }
      return cambiados.map((k) => NOMBRES[k]);
    };
    /** Lo contestado, en los campos. Al escribirla o completarla, lo que ya
     *  estaba puesto se respeta; un resumen o una nota no se vacían nunca. */
    const aplicar = (escrita, hace, antes) => {
      const nuevo = { ingredientes: escrita.ingredientes.join('\n'), pasos: escrita.pasos.join('\n') };
      const datos = { tiempo: escrita.tiempo, como: escrita.como, etiquetas: escrita.etiquetas };
      if (hace === 'cambiar') {
        Object.assign(datos, { nombre: escrita.nombre, raciones: escrita.raciones });
        // Una nota más larga de lo que viaja volvería cortada.
        if (antes.nota.trim() && antes.nota.length <= TOPE_DE_NOTA_QUE_VIAJA) datos.nota = escrita.nota;
      }
      for (const [k, valor] of Object.entries(datos)) {
        if (valor && (hace === 'cambiar' || !antes[k].trim())) nuevo[k] = String(valor);
      }
      if (escrita.cuando !== undefined && (hace === 'cambiar' || !antes.cuando.trim())) nuevo.cuando = escrita.cuando;
      if (plato) {
        if (escrita.menu_cantidad) nuevo.menuCantidad = escrita.menu_cantidad;
        if (escrita.menu_nota) nuevo.menuNota = escrita.menu_nota;
      }
      // El campo vacío ya dice «los de casa»: no hace falta escribirlo.
      if (!antes.raciones.trim() && Number(nuevo.raciones) === deCasa) delete nuevo.raciones;
      poner(nuevo);
      copiarCuando();
      fijarBase();
      pasosPara = cuantosSon();
    };
    const ensenarLoCambiado = () => {
      // Los ingredientes antes que nada: es lo que se quiere ver de un cambio.
      const primero = [ingredientes.parentElement.querySelector('mark'), cuando.classList.contains('cambiado') ? cuando : null,
        capa.desplazador.querySelector('.senal-de-lineas mark'), capa.desplazador.querySelector('.cambiado')].find(Boolean);
      const caja = capa.desplazador.getBoundingClientRect();
      const suya = primero?.getBoundingClientRect();
      if (suya && (suya.top < caja.top || suya.bottom > caja.bottom)) primero.scrollIntoView({ block: 'center', behavior: 'smooth' });
    };

    const deshacer = (turno) => {
      const donde = turnos.indexOf(turno);
      if (donde < 0) return;
      const ahora = foto();
      const fuera = turnos.splice(donde);
      deshechos?.remove();
      revelar(turno.antes);
      const nodos = [];
      for (let n = turno.nodo; n;) { const otro = n.nextSibling; nodos.push(n); n.remove(); n = otro; }
      const linea = charla.deshecho(`Como antes de «${turno.dicho}».`, () => {
        linea.remove();
        deshechos = null;
        charla.reponer(nodos);
        turnos.push(...fuera);
        revelar(ahora);
        senalar(turno.antes.valores);
      });
      deshechos = linea;
    };

    let ocupada = false;
    const pedir = async (pide, dicho) => {
      if (ocupada) return;
      if (!nombre.value.trim()) { avisar('Ponle antes un nombre'); nombre.focus(); return; }
      deshechos?.remove();
      deshechos = null;
      const hace = queHace();
      // «Menos gente» no dice cuánta: se pregunta sin gastar una petición.
      if (pide === 'Menos gente') {
        charla.mio(dicho);
        const menos = [0.75, 0.5, 0.25].map((f) => Math.max(1, Math.round(cuantosSon() * f)));
        charla.suyo('¿Para cuántos?', { opciones: [...new Set(menos)].filter((n) => n < cuantosSon()).map((n) => `Para ${n}`) });
        return;
      }
      const antes = foto();
      const mia = charla.mio(dicho);
      charla.vaciarCuadro();
      ocupada = true;
      charla.ocupar(true);
      const espera = charla.suyo(hace === 'escribir' ? 'Escribiendo la receta…' : 'Cambiando la receta…', { pensando: true });
      let contestado;
      let fallo = null;
      try {
        const v = antes.valores;
        contestado = await pedirReceta(id, {
          nombre: v.nombre.trim(), como: v.como, tiempo: v.tiempo, etiquetas: v.etiquetas, ingredientes: v.ingredientes, pasos: v.pasos,
          raciones: String(cuantosSon() || ''), para_invitados: paraInvitados, conversa: true,
          cuando: v.cuando, nota: v.nota.length <= TOPE_DE_NOTA_QUE_VIAJA ? v.nota : '',
          menu: plato ? { cantidad: v.menuCantidad, nota: v.menuNota } : null, dia: plato?.dia,
          pasos_para: pasosPara, hablado: turnos.map((t) => ({ pide: t.pide || t.dicho, dice: t.dice })),
          orientacion: pide || '', otra: pide === null,
        });
        if (!contestado.pregunta && !contestado.ingredientes.length) throw new Error('sin receta');
      } catch (error) { fallo = error; }
      ocupada = false;
      espera.remove();
      charla.ocupar(false);
      if (!charla.nodo.isConnected) return;
      const turno = { pide, dicho, antes, nodo: mia, dice: '' };
      if (fallo) {
        charla.suyo(navigator.onLine === false ? 'No hay conexión. Para cuántos sí se puede cambiar aquí mismo.' : 'No he podido; prueba otra vez.');
        if (pide && pide === dicho) charla.devolver(pide);
        return;
      }
      if (contestado.pregunta) {
        turno.dice = contestado.pregunta;
        turnos.push(turno);
        charla.suyo(contestado.pregunta, { opciones: contestado.opciones });
        return;
      }
      if (JSON.stringify(antes.valores) !== JSON.stringify(enPantalla())) {
        // Lo que se haya escrito mientras tanto es de quien lo escribe.
        charla.suyo('Has cambiado la receta mientras la leía, así que dejo la tuya. Pídemelo otra vez.');
        if (pide && pide === dicho) charla.devolver(pide);
        return;
      }
      aplicar(contestado, hace, antes.valores);
      const cambiado = senalar(antes.valores);
      if (hace === 'escribir') quitarSenales();
      turno.dice = contestado.dice || (hace === 'escribir' ? 'Escrita. Corrígela, o dime qué cambiarías.'
        : cambiado.length ? `He cambiado ${new Intl.ListFormat('es').format(cambiado)}.` : 'No hay nada que cambiar.');
      turnos.push(turno);
      mirarPasos();
      charla.suyo(turno.dice, { alDeshacer: cambiado.length ? () => deshacer(turno) : null });
      ensenarLoCambiado();
    };
    let charla = null;
    charla = conversacion(capa, {
      alPedir: pedir,
      estado: () => ({
        marcador: queHace() === 'escribir' ? 'Cómo la quieres' : 'Qué cambiarías', atajos: atajos(), siempre: queHace() === 'escribir',
      }),
    });
    if (hablar) setTimeout(charla.enfocar, 340);
    for (const [k, c] of Object.entries(campos)) {
      c.addEventListener('input', () => {
        c.classList.remove('cambiado');
        if (k === 'ingredientes' || k === 'pasos') charla.actualizar();
      });
    }

    const campoRaciones = campo('Para cuántos', paso);
    campoRaciones.append(avisoDePasos);
    if (nueva && recetas(ctx.vista.datos).length) {
      cuerpo.append(el('div', { class: 'grupo' }, [
        filaConFlecha('Elegir del recetario', () => {
          toque();
          abrirElegirReceta(ctx, { alElegir: (elegida) => { cerrarFormulario(); alElegir?.(elegida); } });
        }),
      ]));
    }

    cuerpo.append(
      campo('Nombre', nombre),
      campoRaciones,
      campo('Minutos', tiempo),
      campo('Cuándo se hace', cuando),
      campo('Ingredientes', ingredientes),
      campo('Pasos', pasos),
      campo('Nota', nota),
      campo('Cómo se cocina', como, 'Plancha, horno, vapor…'),
      campo('Para cuándo', paraQue, 'Las de invitados no se proponen para las cenas de diario.'),
      campo('Etiquetas', etiquetas, 'Separadas por comas.'),
      el('div', { class: 'acciones' }, [
        el('button', {
          class: 'boton crecer', type: 'button',
          onclick: async () => {
            const texto = nombre.value.trim();
            if (!texto) { avisar('Ponle un nombre'); return; }
            if (nueva && recetas(ctx.vista.datos).some((r) => mismoNombre(r.nombre, texto))) {
              avisar('Ya hay una receta con ese nombre: elígela del recetario o cambia el nombre');
              return;
            }
            copiarCuando();
            const minutos = Number.parseInt(tiempo.value, 10);
            const escritos = lineasDe(ingredientes.value).join('\n').slice(0, 4000) || null;
            const cuantos = Number.parseInt(raciones.value, 10);
            const para = Number.isFinite(cuantos) && cuantos > 0 ? Math.min(cuantos, 200) : null;
            const suya = id || nuevoId();
            const otras = !(escritos === (receta?.ingredientes || null) && para === (receta?.raciones || null));
            await guardar('receta', suya, {
              nombre: texto,
              como: como.value.trim() || null,
              tiempo: Number.isFinite(minutos) && minutos > 0 ? minutos : null,
              etiquetas: etiquetas.value.trim() || null,
              nota: nota.value.trim() || null,
              ingredientes: escritos,
              raciones: para,
              // Las cantidades calculadas eran de los ingredientes de antes.
              ...(otras ? { ingredientes_datos: null } : {}),
              para_invitados: paraInvitados ? 1 : 0,
              pasos: lineasDe(pasos.value).join('\n').slice(0, 4000) || null,
              cuando: cuando.value.trim() || null,
              autor_id: receta?.autor_id || ctx.vista.yo.id,
              activo: 1,
            });
            await plato?.alGuardar({
              cantidad: menuCantidad.value.trim(), nota: menuNota.value.trim(), otrasCantidades: otras,
            });
            toque('media');
            cerrarFormulario();
            ctx.refrescar();
            alElegir?.(suya);
          },
        }, [receta ? 'Guardar' : 'Crear']),
      ]),
    );
  });
}
