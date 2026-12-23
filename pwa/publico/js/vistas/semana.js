/**
 * La agenda: semana y mes sobre los mismos datos.
 *
 * Las dos vistas responden a preguntas distintas: qué hay estos días y cómo se
 * reparte el mes (specs/ux.md §10). La de semana es la de por defecto y la que
 * abre la aplicación. Hubo una tercera, la lista, que se retiró cuando la
 * semana pasó a enseñar cada día entero.
 *
 * Sobre las dos se navega igual: el encabezado dice de cuándo se habla —mes y
 * año incluidos—, las flechas pasan al periodo anterior o al siguiente y el
 * deslizamiento lateral hace lo mismo sin buscarlas. Lo que pasa el gesto es el
 * periodo que se esté mirando: la semana, el mes o, dentro de la hoja de día,
 * el día.
 */

import {
  abrirHoja, avisar, botonIcono, campo, cerrarHoja, deslizarHorizontal, deslizarVertical, masOpciones, dobleToque, el, enfocarAlAbrir, enlazar, entrada, icono, seleccion, selectorDeFecha, selectorDeHora, vaciar,
} from '../ui.js';
import { guardar, redactarDia, redactarPeriodo, retirar } from '../sincronizacion.js';
import { REPETICIONES, estaActivo, nuevoId, presentarVuelo, redaccionDisponible, textoDeEstado } from '../modelo.js';
import {
  INICIALES_DIA, MESES_LARGOS, NOMBRES_DIA, TECHO_EVENTOS_DIA, diaDeEvento, diasDeLaSemana, formatearFechaLarga, formatearHora, formatearRango, horaDe, hoy, idDiaDeEvento, indiceDia, instanciasEn, iso, isoConHora, lunesDe, parsearMomento, quienDelDia, repartirPorDia, soloFecha, sumarDias,
} from '../semana.js';
import {
  POR_SU_CUENTA, ajustesDe, columnasDeQuien, comoCambiar, comoOtro, esOtro, esPorSuCuenta, inicialesDeOtro, nombreDeOtro, otrosRecientes, partesDelReparto, pluginDeEvento, proponerCambioDeDia, recordarOtro, resolverTratoDeDia, retirarTratoDeDia, tratoDeDia,
} from '../plugins.js';
import { viajeDelVuelo } from '../viajes.js';
import {
  abrirFormularioActividad, abrirFormularioEscapada, abrirHojaDePlugin, abrirMenuDeNuevo, abrirPlugins, quienesVan, tiposVisibles,
} from './plugins.js';
import { abrirFicha } from './familia.js';
import { irALugar } from './sitios.js';
import { abrirCumple, abrirDetalleRegalo, abrirSelectorDeRegalo, ocasionDeEvento } from './regalos.js';
import { bloqueDeComentarios } from '../comentarios.js';
import { campoDeGente, recordarElegidos } from '../gente.js';
import { compartir, toque } from '../native.js';
import { alVolverAlEvento, bloqueDeComida, llevaBloqueDeComida } from './compra.js';
import { TIPO_COMIDA, comensalesDe } from '../compra-reglas.js';
import { cuerpoDelDia, tituloDelDia } from './hoy.js';
import {
  TURNOS, cogerTurno, desmarcar, genteDeCasa, hayLio, inicialesDe, inicioDeVentana,
  marcarHecho, marcarNoHecho, nombreDeTurno, pedirCambio, resolverPropuesta, retirarPropuesta,
  rotuloDeTurno, turnoDe, turnosDe,
} from '../lio.js';

// La vista «Día» es la de por defecto: es lo que era la pantalla de Hoy, y la
// aplicación abre en ella.
let modo = 'dia';
/** El último día que se abrió en su hoja: si cae en el periodo que se mira, es
 *  el día que se tiene delante y el «+» nace en él
 *  (`specs/propuesta-formularios-fechas-regalos.html`, B1). */
let diaMirado = null;
let ancla = hoy();
// Dirección del último cambio de periodo, para que lo que entra lo haga por el
// lado del que se viene. Se consume al pintar.
let ultimoPaso = 0;

export function reiniciarAgenda() {
  modo = 'dia';
  ancla = hoy();
  ultimoPaso = 0;
}

/**
 * Volver a hoy sin cambiar de vista: es lo que hace tocar «Agenda» en la barra
 * estando ya en ella. Antes era un botón «Hoy» en la subcabecera, que ocupaba
 * sitio para algo que solo hace falta cuando uno se ha ido lejos; el gesto de
 * volver a tocar la pestaña en la que se está es el que usa iOS para eso.
 */
export function volverAHoyEnAgenda() {
  const ahora = hoy();
  const antes = ancla;
  ancla = ahora;
  ultimoPaso = antes < ahora ? 1 : antes > ahora ? -1 : 0;
  if (modo === 'dia' && iso(antes) === iso(ahora)) ultimoPaso = 0;
  if (modo === 'semana' && iso(lunesDe(antes)) === iso(lunesDe(ahora))) ultimoPaso = 0;
  if (modo === 'mes' && antes.getFullYear() === ahora.getFullYear() && antes.getMonth() === ahora.getMonth()) ultimoPaso = 0;
}

/**
 * De cuándo se está hablando. Es el título de la pantalla, en la misma línea
 * que el indicador y los ajustes: donde las demás pestañas ponen su nombre.
 *
 * Es la pregunta que se hace quien llega —«¿qué semana es esta?»— y el número
 * del día suelto, sin mes ni año, no la responde. Ocupando la línea del título
 * en lugar de una propia, la agenda gana una fila entera de pantalla, que en un
 * teléfono es un día más de semana a la vista.
 */
export function tituloDeAgenda(ctx) {
  // El día es solo la fecha: sus flechas van junto al conmutador, como en la
  // semana y el mes.
  if (modo === 'dia') return el('span', { class: 'titulo-dia-texto', texto: tituloDelDia(ancla, ctx) });
  if (modo === 'semana') {
    const lunes = lunesDe(ancla);
    return mesesDe(lunes, sumarDias(lunes, 6));
  }
  return `${MESES_LARGOS[ancla.getMonth()]} de ${ancla.getFullYear()}`;
}

/**
 * El mes y el año de un tramo, sin los días.
 *
 * En la semana el rótulo decía «20 – 26 de Julio de 2026», y los dos números
 * sobraban: están escritos, grandes, en la columna de la izquierda. Lo único
 * que el rótulo tiene que añadir es en qué mes y en qué año caen esos días.
 * Quitarlos deja además sitio para escribirlo del tamaño de las demás pestañas.
 *
 * Los dos meses solo se nombran cuando la semana los cruza, y entonces
 * abreviados; el año dos veces solo cuando cruza el año.
 */
function mesesDe(desde, hasta) {
  const mes = (fecha) => MESES_LARGOS[fecha.getMonth()];
  // Cuando la semana cruza de mes, los dos van abreviados para que el título
  // quepa en una sola línea: «Sep – Oct 2026», «Dic 2026 – Ene 2027».
  const corto = (fecha) => MESES_LARGOS[fecha.getMonth()].slice(0, 3);
  if (desde.getFullYear() !== hasta.getFullYear()) {
    return `${corto(desde)} ${desde.getFullYear()} – ${corto(hasta)} ${hasta.getFullYear()}`;
  }
  if (desde.getMonth() !== hasta.getMonth()) return `${corto(desde)} – ${corto(hasta)} ${hasta.getFullYear()}`;
  return `${mes(hasta)} de ${hasta.getFullYear()}`;
}
export function pintarAgenda(pantalla, subcabecera, ctx) {

  // Una sola fila de mandos: con qué vista se mira y por dónde se anda. El
  // rótulo del periodo no está aquí, sino arriba, ocupando la línea del título
  // de la pantalla (`tituloDeAgenda`).
  vaciar(subcabecera).append(
    el('div', { class: 'vistas' }, [
      el('div', { class: 'seg', role: 'group', 'aria-label': 'Vista de la agenda' }, [
        ...[['dia', 'Día'], ['semana', 'Semana'], ['mes', 'Mes']].map(([nombre, rotulo]) =>
          el('button', {
            type: 'button',
            'aria-pressed': modo === nombre ? 'true' : 'false',
            onclick: () => { modo = nombre; ultimoPaso = 0; ctx.refrescar(); },
          }, [rotulo]),
        ),
      ]),
      // Ir a un día con el calendario propio, en vez de flechas: pasar de uno
      // en uno ya lo hace el deslizamiento.
      el('div', { class: 'empujar' }, [
        el('button', {
          class: 'icono-accion', type: 'button', 'data-tono': 'discreto',
          'aria-label': 'Ir a un día', title: 'Ir a un día',
          onclick: () => { toque(); abrirIrADia(ctx); },
        }, [icono('calendario')]),
      ]),
      el('div', { class: 'compartir-periodo' }, [
        // «Qué hay en la agenda»: los plugins con su interruptor, a un toque de
        // la pantalla donde se ven (specs/propuesta-plugins-agenda.html, B1).
        // Con su rótulo, «Capas», ahora que la lista ha dejado sitio; en los
        // teléfonos más estrechos se queda en el icono (CSS).
        el('button', {
          class: 'icono-accion con-texto', type: 'button', 'data-tono': 'discreto',
          'aria-label': 'Qué hay en la agenda', title: 'Qué hay en la agenda',
          onclick: () => { toque(); abrirPlugins(ctx); },
        }, [icono('capas'), el('span', { class: 'icono-accion-texto', texto: 'Capas' })]),
        ...accionesDelPeriodo(ctx),
      ]),
    ]),
  );

  vaciar(pantalla);
  // El cuerpo se estira hasta el final de la pantalla aunque la semana no llene
  // el alto: por debajo del domingo también se desliza, que es donde el pulgar
  // encuentra sitio libre.
  pantalla.classList.add('pantalla-agenda');

  const cuerpo = modo === 'mes' ? vistaMes(ctx) : modo === 'dia' ? cuerpoDelDia(ancla, ctx) : vistaSemana(ctx);

  // El deslizamiento se cuelga del cuerpo de la vista, que se construye entero
  // en cada pintado: así no quedan escuchadores viejos sobre la pantalla.
  deslizarHorizontal(cuerpo, (pasos) => { toque(); mover(pasos); ctx.refrescar(); });
  // La semana también se arrastra en vertical, como la parrilla del mes:
  // arriba, la siguiente; abajo, la anterior. Pero la semana es una lista que
  // puede no caber, y entonces arrastrar en vertical es desplazar: el gesto
  // solo se adueña del dedo (`touch-action: none`) cuando la semana cabe
  // entera en la pantalla. Si no cabe, el navegador desplaza y el gesto no
  // salta.
  if (modo === 'semana' || modo === 'dia') {
    deslizarVertical(cuerpo, (pasos) => { toque(); mover(pasos); ctx.refrescar(); });
    requestAnimationFrame(() => {
      cuerpo.classList.toggle('arrastre-vertical', pantalla.scrollHeight <= pantalla.clientHeight + 1);
    });
  }
  if (ultimoPaso) {
    cuerpo.classList.add(ultimoPaso > 0 ? 'entra-derecha' : 'entra-izquierda');
    ultimoPaso = 0;
  }
  pantalla.append(cuerpo);
}

/** Los días que abarca lo que se está mirando, para compartirlo. */
function diasDelPeriodo() {
  if (modo === 'dia') return [soloFecha(ancla)];
  if (modo === 'semana') return diasDeLaSemana(lunesDe(ancla));

  const primero = new Date(ancla.getFullYear(), ancla.getMonth(), 1);
  const cuantos = new Date(ancla.getFullYear(), ancla.getMonth() + 1, 0).getDate();
  return Array.from({ length: cuantos }, (_, i) => sumarDias(primero, i));
}

/**
 * Qué día propone el «+» de la pestaña.
 *
 * El primer día del periodo que se está mirando, salvo que ese periodo contenga
 * hoy, y entonces hoy. Es lo que uno espera de las dos maneras: mirando
 * septiembre, el 1 de septiembre; mirando este mes, el día en que estás. Antes
 * proponía hoy siempre, así que crear desde la semana que viene nacía en la de
 * esta y había que corregir la fecha a mano.
 */
export function fechaQuePropone() {
  if (diaMirado && diasDelPeriodo().some((dia) => iso(dia) === iso(diaMirado))) return diaMirado;
  const dias = diasDelPeriodo();
  const ahora = hoy();
  return dias.some((dia) => iso(dia) === iso(ahora)) ? ahora : dias[0];
}

/** El rótulo de lo que se comparte, con los días: el título de la pantalla
 *  los omite y, en una semana entre dos meses, abrevia. */
function tituloDeLoCompartido(dias) {
  if (modo === 'dia') return formatearFechaLarga(dias[0]);
  if (modo === 'semana') return formatearRango(dias[0]);
  return `${MESES_LARGOS[ancla.getMonth()]} de ${ancla.getFullYear()}`;
}

function repartoDelPeriodo(ctx, dias) {
  return repartirPorDia(instanciasEn(ctx.vista.datos, dias[0], dias[dias.length - 1]), dias);
}

/**
 * El periodo entero como texto: el rótulo y, debajo, un bloque por día con
 * algo. Los días vacíos no salen —en un mes son la mayoría— y con ellos se iría
 * en blanco media pantalla del mensaje.
 */
function textoDelPeriodo(ctx, dias, reparto) {
  const bloques = [];
  for (const dia of dias) {
    const apariciones = reparto.get(iso(dia)) || [];
    if (!apariciones.length) continue;
    bloques.push([formatearFechaLarga(dia), ...textoDelDia(apariciones, ctx)].join('\n'));
  }
  return bloques;
}

/** El botón de compartir de la cabecera de la agenda. Lo que cambia respecto al
 *  de un día es cuánto abarca, no lo que hace. */
function accionesDelPeriodo(ctx) {
  const dias = diasDelPeriodo();
  const reparto = repartoDelPeriodo(ctx, dias);
  const bloques = textoDelPeriodo(ctx, dias, reparto);
  // Un periodo sin nada no se ofrece: no habría nada que enviar. El día sí,
  // siempre, como en las demás vistas que tienen algo: compartir un día vacío
  // es decir que ese día no hay nada.
  if (!bloques.length && modo !== 'dia') return [];
  if (!bloques.length) bloques.push('Nada apuntado.');

  const titulo = tituloDeLoCompartido(dias);
  return [botonDeCompartir(ctx, {
    etiqueta: `Compartir ${nombreDelPeriodo()}`,
    titulo,
    pista: 'Un renglón por evento, con su hora',
    texto: () => `${titulo}\n\n${bloques.join('\n\n')}`,
    redactar: () => redactarPeriodo(iso(dias[0]), iso(dias[dias.length - 1]), dias.map((dia) => ({
      fecha: iso(dia),
      eventos: (reparto.get(iso(dia)) || []).map((aparicion) => aparicion.evento.id),
    }))),
  })];
}

const nombreDelPeriodo = () => (modo === 'mes' ? 'el mes' : modo === 'dia' ? 'el día' : 'la semana');

// ------------------------------------------------------------- Compartir --

/**
 * Un solo botón de compartir, y la manera se elige en una hoja.
 *
 * Antes eran dos botones lado a lado, el segundo con un destello encima. Era un
 * toque menos, pero pedía adivinar qué añadía ese destello, y el sitio de dos
 * botones no lo hay en todas las cabeceras. Con una hoja, cada manera se explica
 * con su frase —que es más de lo que puede decir un dibujo— y queda hueco para
 * una tercera el día que haga falta.
 *
 * Sin clave puesta no hay nada que elegir, y entonces el botón hace directamente
 * lo único que sabe: compartir tal cual, en un toque.
 *
 * Es el mismo botón en los tres sitios donde se comparte —el evento, el día y el
 * periodo—, y lo único que cambia entre ellos es qué texto se compone y a qué
 * llama para que lo cuenten.
 */
function botonDeCompartir(ctx, opciones) {
  return botonIcono('compartir', {
    etiqueta: opciones.etiqueta,
    tono: opciones.tono || null,
    onclick: () => {
      toque();
      if (!redaccionDisponible(ctx.vista.datos)) { compartirTexto(opciones.titulo, opciones.texto()); return; }
      abrirEleccionDeCompartir(opciones);
    },
  });
}

/**
 * La hoja con las dos maneras.
 *
 * Abrirla cierra la que hubiera debajo —la del día, la del evento—, porque la
 * aplicación enseña una hoja cada vez. No se recupera después: quien comparte
 * un día ya ha terminado con él, y volver a abrirlo detrás del panel del
 * sistema sería un sobresalto sin motivo.
 */
function abrirEleccionDeCompartir({ etiqueta, titulo, pista, texto, redactar }) {
  abrirHoja(etiqueta, (cuerpo) => {
    const talCual = eleccionDeCompartir('Tal cual', pista, null, async () => {
      cerrarHoja();
      await compartirTexto(titulo, texto());
    });

    const contado = eleccionDeCompartir('Contado en dos frases', 'Lo escribe un modelo con lo que hay', 'destello', async () => {
      // Se queda abierta mientras piensa, y lo dice: son un par de segundos, y
      // una hoja que se cierra sin nada detrás parecería que no ha hecho nada.
      talCual.disabled = true;
      contado.disabled = true;
      contado.querySelector('.eleccion-nombre').textContent = 'Escribiéndolo…';

      let redactado = null;
      let fallo = null;
      try {
        redactado = await redactar();
      } catch (error) {
        fallo = error;
      }

      cerrarHoja();
      if (redactado) { await compartirTexto(titulo, redactado); return; }

      // La traza de los intentos solo llega si quien mira puede arreglarlo; en
      // la consola sirve para depurar sin reproducirlo a ciegas.
      if (fallo?.datos?.intentos) console.warn('redacción fallida:', fallo.datos.intentos);
      avisar('No he podido contarlo: va tal cual');
      await compartirTexto(titulo, texto());
    });

    cuerpo.append(talCual, contado);
  });
}

function eleccionDeCompartir(nombre, pista, insignia, accion) {
  return el('button', { class: 'eleccion', type: 'button', onclick: accion }, [
    el('span', { class: 'icono-accion', 'aria-hidden': 'true' }, [
      icono('compartir'),
      insignia ? el('span', { class: 'icono-insignia' }, [icono(insignia)]) : null,
    ]),
    el('span', { class: 'eleccion-texto' }, [
      el('span', { class: 'eleccion-nombre', texto: nombre }),
      el('span', { class: 'eleccion-pista', texto: pista }),
    ]),
  ]);
}

async function compartirTexto(titulo, texto) {
  const enviado = await compartir({ titulo, texto });
  if (!enviado) avisar('No he podido compartirlo');
}

/** La hoja de «Ir a un día»: el calendario propio, ya abierto, sobre el día
 *  que se está mirando. Elegir lleva la vista que sea a ese día. */
function abrirIrADia(ctx) {
  abrirHoja('Ir a un día', (cuerpo) => {
    const fecha = selectorDeFecha({
      valor: iso(ancla),
      alCambiar: (elegido) => {
        if (!elegido) return;
        const destino = parsearMomento(elegido);
        ultimoPaso = destino > ancla ? 1 : destino < ancla ? -1 : 0;
        ancla = destino;
        cerrarHoja();
        ctx.refrescar();
      },
    });
    cuerpo.append(fecha.nodo);
    fecha.nodo.querySelector('.fecha-boton')?.click();
  });
}

function mover(pasos) {
  ancla = modo === 'dia'
    ? sumarDias(ancla, pasos)
    : modo === 'semana'
      ? sumarDias(ancla, 7 * pasos)
      : new Date(ancla.getFullYear(), ancla.getMonth() + pasos, 1);
  ultimoPaso = pasos;
}

// --------------------------------------------------------------- Semana --

function vistaSemana(ctx) {
  const dias = diasDeLaSemana(lunesDe(ancla));
  const reparto = repartirPorDia(instanciasEn(ctx.vista.datos, dias[0], dias[6], { conCanceladas: true }), dias);
  const conLio = hayLio(ctx.vista.datos);
  const marco = el('div', { class: 'semana' });
  const clavehoy = iso(hoy());

  for (const dia of dias) {
    const apariciones = reparto.get(iso(dia)) || [];
    const vacio = !apariciones.length;
    const contenido = el('div', { class: 'dia-contenido' });
    // Lío no ocupa renglones: dos monedas, como en el detalle del mes
    // (specs/propuesta-semana-como-mes.html, A1). Tocarlas abre la hoja del
    // turno.
    const turnos = conLio ? turnosDe(ctx.vista.datos, dia) : [];

    if (vacio) {
      // Los días vacíos son información y no espacio desperdiciado: enseñan la
      // forma de la semana, que es justo lo que se quiere ver al planificar.
      contenido.append(el('div', { class: 'dia-vacio', texto: '—' }));
    } else {
      // Todo lo del día, sin techo ni «y N más» (F1): lo que hay se ve, y el
      // día crece lo que haga falta.
      for (const aparicion of apariciones) contenido.append(lineaDeEvento(aparicion, ctx));
    }

    // Un día con una sola cosa abre esa cosa, no la lista de una cosa: la hoja
    // del día sería un rodeo con un único destino a la vista. Con dos o más sí
    // hay algo que elegir, y entonces se abre el día entero.
    const unico = apariciones.length === 1 ? apariciones[0] : null;

    // Hoy lleva el borde en tinta (C1). El fondo tintado de los días con algo
    // se probó y se retiró: en la semana no hacía falta resaltarlos.
    const fila = el('div', {
      class: 'dia',
      'data-hoy': iso(dia) === clavehoy ? 'si' : 'no',
      'data-algo': vacio ? 'no' : 'si',
      // El día festivo, tintado entero (specs/propuesta-festivos.html, D3).
      'data-festivo': apariciones.some((a) => pluginDeEvento(a.evento) === 'festivos') ? 'si' : 'no',
    }, [
      el('button', {
        class: 'dia-fecha', type: 'button',
        // El botón dibuja un día, así que su etiqueta empieza por el día: si
        // solo lleva a un evento, lo dice detrás. «Ver» delante del título
        // tartamudearía con cualquiera que empiece por un verbo.
        'aria-label': vacio
          ? `Crear un evento el ${formatearFechaLarga(dia)}`
          : unico
            ? `${formatearFechaLarga(dia)}: ${ctx.vista.caraDe(unico.evento).titulo}`
            : `Ver el ${formatearFechaLarga(dia)}`,
        // En un día vacío no hay día que abrir: la hoja no tendría más que el
        // botón de añadir, que es justo lo que hace el doble toque de la fila.
        onclick: vacio
          ? null
          : () => (unico ? abrirDetalleEvento(unico.evento.id, ctx, unico) : abrirDia(dia, ctx)),
      }, [
        el('div', { class: 'dia-inicial', texto: INICIALES_DIA[(dia.getDay() + 6) % 7] }),
        el('div', { class: 'dia-numero', texto: String(dia.getDate()) }),
      ]),
      contenido,
    ]);
    // Lío va apilado bajo el número, en la columna de la fecha, para que los
    // eventos tengan el ancho entero (specs/propuesta-semana-legible.html,
    // A3). Las monedas son botones y no caben dentro del de la fecha, así que
    // la columna es un envoltorio con los dos.
    if (turnos.length) {
      const fecha = fila.firstChild;
      const columna = el('div', { class: 'dia-columna' });
      fila.replaceChild(columna, fecha);
      columna.append(fecha, el('div', { class: 'dia-lio' }, turnos.map((turno) => monedaDeLio(turno, ctx))));
    }

    // El hueco de un día vacío es el sitio natural para llenarlo: un doble
    // toque en cualquier punto de la fila abre el formulario con ese día ya
    // puesto. Se pide doble y no sencillo porque la fila entera está a un dedo
    // de distancia mientras se recorre la semana, y un toque suelto no puede
    // significar «crear».
    if (vacio) {
      dobleToque(fila, () => { toque(); abrirFormularioEvento(ctx, { fecha: dia }); });
    }
    marco.append(fila);
  }

  return marco;
}

// ----------------------------------------------------------------- Lío --


/**
 * El día de Lío: los dos turnos, con lo que se puede hacer con cada uno.
 *
 * Es la misma fila que la pantalla de Hoy pone bajo el saludo, y a propósito:
 * quien ya sabe marcar desde Hoy no tiene que aprender nada aquí.
 */
export function abrirLioDelDia(fecha, ctx) {
  abrirHoja('🐾 Lío', (cuerpo) => {
    cuerpo.append(el('p', { class: 'pista', texto: formatearFechaLarga(fecha) }));
    for (const turno of turnosDe(ctx.vista.datos, fecha)) {
      cuerpo.append(filaDeTurno(turno, ctx));
    }
  });
}

/**
 * Una fila de turno: el emoji, en qué está, y el visto para marcarlo.
 *
 * Vive aquí y no en la pantalla de Hoy porque la usan las dos, y esta es la que
 * puede prestársela a la otra sin darle la vuelta a las dependencias: Hoy ya
 * importa de la agenda, y la agenda no importa de Hoy.
 */
export function filaDeTurno(turno, ctx, { rezagado = false } = {}) {
  // Marcar solo cuando la ventana ha abierto: a las cuatro de la tarde nadie
  // puede decir que ha sacado al perro en el turno de noche.
  const contestado = turno.estado === 'hecho' || turno.estado === 'no-hecho';
  const puedeMarcar = !contestado && !turno.trato && turno.empezado;
  // Y el «no» solo sobre lo propio que ya venció: decir que otro no sacó al
  // perro es una afirmación sobre lo que hizo otro, y antes de que la ventana
  // cierre todavía se está a tiempo.
  const puedeNegar = puedeMarcar && turno.mio && turno.estado === 'sin-marcar';
  const rotulo = rezagado
    ? `Ayer por la ${turno.turno.nombre.toLowerCase()}`
    : nombreDeTurno(turno.turno);

  const fila = el('div', {
    class: 'lio-fila', 'data-estado': turno.estado, 'data-rezagado': rezagado ? 'si' : 'no',
  }, [
    el('span', { class: 'lio-fila-emoji', 'aria-hidden': 'true', texto: turno.turno.emoji }),
    el('button', {
      class: 'lio-fila-texto', type: 'button',
      'aria-label': `${rotulo}: ${resumenDeTurno(turno, ctx)}. Ver el turno.`,
      onclick: () => { toque(); abrirTurnoDeLio(turno.fecha, turno.turno.id, ctx); },
    }, [
      el('span', { class: 'lio-fila-titulo', texto: rotulo }),
      el('span', {
        class: 'lio-fila-pista',
        texto: rezagado && turno.estado === 'sin-marcar'
          ? `${resumenDeTurno(turno, ctx)}. ¿Sacaste a Lío?`
          : resumenDeTurno(turno, ctx),
      }),
    ]),
  ]);

  // Un visto y no una palabra. «Ya está» cantaba dos veces al día en la pantalla
  // de inicio y le daba a marcar el peso de un verbo principal, cuando es el
  // gesto más corriente que hay aquí. La casilla vacía dice lo que falta y el
  // visto verde dice lo que está, sin escribir ninguna de las dos cosas.
  if (puedeMarcar) {
    const verbo = verboDeMarcar(turno);
    fila.append(el('button', {
      class: 'lio-visto empujar', type: 'button',
      'aria-label': `${verbo}: ${rotulo.toLowerCase()}`,
      title: verbo,
      onclick: async () => {
        toque();
        const resultado = await marcarHecho(ctx.vista.datos, turno);
        avisar(dichoDeMarcar(resultado, ctx));
        ctx.refrescar();
      },
    }, [icono('visto')]));

    // La otra respuesta, al lado. La pantalla pregunta «¿sacaste a Lío?» y hasta
    // ahora solo admitía que sí: quien no lo hubiera sacado no tenía manera de
    // decirlo. Preguntar y dejar contestar una sola cosa es preguntar a medias.
    if (puedeNegar) {
      fila.append(el('button', {
        class: 'lio-aspa', type: 'button',
        'aria-label': `No lo saqué: ${rotulo.toLowerCase()}`,
        title: 'No, no salió',
        onclick: async () => {
          toque();
          await marcarNoHecho(ctx.vista.datos, turno);
          avisar('Anotado: ese turno no salió');
          ctx.refrescar();
        },
      }, [icono('cerrar')]));
    }
  } else if (contestado) {
    // Contestado es un signo suelto, sin caja: no es una casilla que se
    // desmarque —eso se hace entrando en el turno— sino la marca de que ya pasó.
    const hecho = turno.estado === 'hecho';
    fila.append(el('span', {
      class: hecho ? 'lio-hecho empujar' : 'lio-nada empujar', role: 'img',
      'aria-label': hecho ? 'Ya está' : 'No salió',
      title: hecho ? 'Ya está' : 'No salió',
    }, [icono(hecho ? 'visto' : 'cerrar')]));
  }
  return fila;
}

/**
 * Cómo se llama marcar, según lo que se esté diciendo al marcar.
 *
 * Son tres frases distintas y no una: sobre el turno propio del día se dice que
 * ya está; sobre el propio que venció sin marcar se contesta a la pregunta que
 * la pantalla acaba de hacer —«¿sacaste a Lío?»—, y por eso empieza por «Sí»; y
 * sobre el de otro se dice quién lo sacó, que es el dato que falta.
 */
function verboDeMarcar(estado) {
  if (estado.estado === 'sin-marcar') return estado.mio ? 'Sí, lo saqué' : 'Lo saqué yo';
  if (estado.mio || estado.estado === 'sin-asignar') return 'Ya está';
  return 'Lo saqué yo';
}

/** Qué se avisa después de marcar. Cuando el turno era de otro y ya había
 *  vencido no se ha escrito nada todavía: se le ha preguntado, y hay que
 *  decirlo o parecería que quedó apuntado. */
function dichoDeMarcar(resultado, ctx) {
  if (resultado?.marcado) return 'Marcado';
  return `Se lo he preguntado a ${ctx.vista.nombre(resultado?.pedidoA)}`;
}

/** La frase que describe un turno. La misma en la etiqueta de la casilla, en la
 *  hoja del turno y en el bloque de Hoy: si se dijera de tres maneras habría que
 *  aprender tres. */
export function resumenDeTurno(estado, ctx) {
  // A uno mismo no se le nombra, y no basta con cambiar el nombre por «tú»: el
  // verbo cambia con él. «Le toca a tú» y «lo sacó tú» era lo que salía cuando
  // el pronombre se colaba en una frase escrita para un tercero.
  const yo = ctx.vista.yo.id;

  if (estado.estado === 'hecho') {
    const hora = estado.hechoEn ? new Date(estado.hechoEn) : null;
    const cuando = hora && !Number.isNaN(hora.getTime())
      ? ` a las ${String(hora.getHours()).padStart(2, '0')}:${String(hora.getMinutes()).padStart(2, '0')}`
      : '';
    return estado.hechoPorId === yo
      ? `lo sacaste tú${cuando}`
      : `lo sacó ${ctx.vista.nombre(estado.hechoPorId)}${cuando}`;
  }
  if (estado.estado === 'no-hecho') {
    return estado.mio ? 'no lo sacaste' : `no lo sacó ${ctx.vista.nombre(estado.asignadoId)}`;
  }
  if (estado.estado === 'sin-asignar') return 'sin nadie';
  if (estado.estado === 'sin-marcar') {
    return estado.mio
      ? 'te tocaba a ti y nadie marcó'
      : `le tocaba a ${ctx.vista.nombre(estado.asignadoId)} y nadie marcó`;
  }
  return estado.mio ? 'te toca a ti' : `le toca a ${ctx.vista.nombre(estado.asignadoId)}`;
}

/**
 * La hoja de un turno: en qué está y qué se puede hacer con él.
 *
 * Los verbos dependen de quién mira y de si la ventana ya pasó. Sobre el turno
 * de otro que venció sin marcar, decir que lo sacó uno no escribe nada todavía:
 * le pide a quien lo tenía que lo confirme.
 *
 * **Cancelar va a la derecha del verbo, en su misma línea**, como en el
 * formulario de evento. Estuvo un rato en un renglón propio al final de la hoja
 * y quedaba lejos de aquello de lo que es la alternativa: lo que se decide en
 * esa línea es hacerlo o no hacerlo, y las dos mitades de esa decisión tienen
 * que verse juntas. Solo cuando no hay ningún verbo —un turno que ya sacó otro—
 * se queda solo, y entonces va al final y a la derecha.
 */
export function abrirTurnoDeLio(fecha, turnoId, ctx) {
  const estado = turnoDe(ctx.vista.datos, fecha, turnoId);
  const yo = ctx.vista.yo.id;

  abrirHoja(rotuloDeTurno(estado.turno), (cuerpo) => {
    cuerpo.append(el('p', { class: 'pista', texto: formatearFechaLarga(fecha) }));
    cuerpo.append(el('p', { texto: mayuscula(resumenDeTurno(estado, ctx)) }));

    if (estado.trato) {
      // Con una propuesta viva no se ofrece nada más: primero se contesta lo
      // que hay encima de la mesa, que puede cambiar de quién es el turno.
      cuerpo.append(bloqueDePropuesta(estado.trato, ctx));
      return;
    }

    const hecho = async (accion, dicho) => {
      toque();
      const resultado = await accion();
      cerrarHoja();
      avisar(typeof dicho === 'function' ? dicho(resultado) : dicho);
      ctx.refrescar();
    };

    const acciones = el('div', { class: 'acciones' });

    if (estado.estado === 'hecho' || estado.estado === 'no-hecho') {
      // Deshacer lo contestado, sea el sí o el no. Lo propio y nada más: quitar
      // de la lista a quien dijo que lo sacó sería desdecir a otro.
      if (estado.hechoPorId === yo || (estado.estado === 'no-hecho' && estado.mio)) {
        acciones.append(el('button', {
          class: 'boton crecer', type: 'button',
          onclick: () => hecho(() => desmarcar(estado), 'Deshecho'),
        }, ['Deshacer']));
      }
    } else if (estado.empezado) {
      // La ventana está abierta o ya pasó: aquí sí cabe decir que el perro
      // salió. Mientras el día está vivo se escribe en el acto aunque el turno
      // fuera de otro; si ya venció, se le pregunta a quien lo tenía.
      // Cuando hay dos respuestas, el verbo principal deja de estirarse: con
      // «Sí, lo saqué», «No salió» y «Cancelar» en la misma línea, estirar el
      // primero le partía su propio texto en dos renglones. Los tres a su ancho
      // caben en 350 puntos, medido.
      const negable = estado.mio && estado.estado === 'sin-marcar';
      acciones.append(el('button', {
        class: negable ? 'boton' : 'boton crecer', type: 'button',
        onclick: () => hecho(
          () => marcarHecho(ctx.vista.datos, estado),
          (resultado) => dichoDeMarcar(resultado, ctx),
        ),
      }, [verboDeMarcar(estado)]));

      // Y la otra respuesta. La pantalla pregunta «¿sacaste a Lío?» y hasta ahora
      // solo admitía que sí: quien no lo hubiera sacado no tenía manera de
      // decirlo, y el turno se quedaba en «nadie marcó», que no es lo mismo.
      if (negable) {
        acciones.append(el('button', {
          class: 'boton', type: 'button',
          onclick: () => hecho(
            () => marcarNoHecho(ctx.vista.datos, estado),
            'Anotado: ese turno no salió',
          ),
        }, ['No salió']));
      }
    } else if (!estado.mio && estado.asignadoId) {
      // Un turno que aún no ha empezado y que es de otro: se le coge y ya está.
      acciones.append(el('button', {
        class: 'boton crecer', type: 'button',
        onclick: () => hecho(
          () => cogerTurno(ctx.vista.datos, estado),
          `Ese turno es tuyo, ${ctx.vista.nombre(estado.asignadoId)} se queda sin él`,
        ),
      }, ['Cógele el turno']));
    } else if (!estado.asignadoId) {
      acciones.append(el('button', {
        class: 'boton crecer', type: 'button',
        onclick: () => hecho(() => cogerTurno(ctx.vista.datos, estado), 'Ese turno es tuyo'),
      }, ['Cógelo']));
    }

    // Soltar el turno propio es lo único que sigue necesitando un sí: se le
    // está pasando un recado a otro, y eso no se hace sin preguntar.
    const relevo = estado.mio && estado.estado === 'previsto' ? selectorDeRelevo(estado, ctx) : null;

    // Cancelar se pone en la última línea de verbos que haya, sea la de arriba o
    // la de los nombres a quien pedírselo. Cuando el turno propio está por venir
    // no hay nada que marcar y esa línea es la única que hay.
    if (acciones.childElementCount) {
      if (!relevo) acciones.append(botonDeCancelar());
      cuerpo.append(acciones);
    }
    if (relevo) cuerpo.append(relevo);

    // Y si no hubo ninguna línea de verbos —un turno que ya sacó otro—, Cancelar
    // se va al final y a la derecha: ahí no es la alternativa a nada.
    if (!acciones.childElementCount && !relevo?.dataset.conSalida) cuerpo.append(cierreDeHoja());
  });
}

/**
 * A quién pedírselo: los de casa menos uno mismo, en botones. Son tres personas;
 * una lista desplegable para elegir entre tres es un paso de más.
 *
 * **Y Cancelar va en esa misma línea**, empujado a la derecha. Cuando el turno
 * propio está por venir no hay nada que marcar, así que los nombres son la única
 * línea de verbos de la hoja y es de ella de la que Cancelar es la alternativa.
 */
function selectorDeRelevo(estado, ctx) {
  const otros = genteDeCasa(ctx.vista).filter((p) => p.id !== ctx.vista.yo.id);
  if (!otros.length) return el('p', { class: 'pista', texto: 'No hay nadie más en casa a quien pedírselo.' });

  const bloque = el('div', { class: 'grupo' }, [
    el('p', { class: 'pista', texto: '¿Que lo saque otro? Se lo pides y tiene que aceptarlo.' }),
    el('div', { class: 'lio-relevo' }, [
      ...otros.map((persona) => el('button', {
        class: 'boton-mini lio-relevo-nombre', 'data-tono': 'principal', type: 'button',
        onclick: async () => {
          await pedirCambio(ctx.vista.datos, estado, persona.id);
          cerrarHoja();
          avisar(`Se lo he pedido a ${persona.nombre}`);
          ctx.refrescar();
        },
      }, [persona.nombre])),
      el('span', { class: 'lio-relevo-salida' }, [
        el('button', {
          class: 'boton-mini', 'data-tono': 'discreto', type: 'button', onclick: cerrarHoja,
        }, ['Cancelar']),
      ]),
    ]),
  ]);
  bloque.dataset.conSalida = 'si';
  return bloque;
}

/**
 * Una propuesta pendiente, dentro de la hoja del turno.
 *
 * Quien tiene que contestarla la contesta aquí mismo; quien la hizo solo puede
 * retirarla. Las dos respuestas van escritas enteras y con el mismo peso:
 * decir que no tiene que costar lo mismo que decir que sí.
 *
 * **Sin caja y sin borde de color.** Encerrada en un recuadro parecía un aviso
 * pegado encima de la hoja, cuando es la continuación de la frase de arriba: el
 * turno está así, y por esto. Va como un párrafo más, detrás del resumen, y sus
 * verbos como los verbos de cualquier otra hoja. El color de aviso sigue estando
 * donde sí hace falta —la banda de Hoy, que es la que tiene que interrumpir a
 * quien no venía a esto—.
 */
export function bloqueDePropuesta(trato, ctx) {
  const yo = ctx.vista.yo.id;
  const mia = trato.proponente_id === yo;
  const bloque = el('div', { class: 'lio-propuesta' }, [
    el('p', { texto: textoDePropuesta(trato, ctx) }),
  ]);

  if (mia) {
    bloque.append(el('div', { class: 'acciones' }, [
      el('button', {
        class: 'boton crecer', type: 'button',
        onclick: async () => {
          await retirarPropuesta(trato);
          cerrarHoja();
          avisar('Retirado: el turno se queda como estaba');
          ctx.refrescar();
        },
      }, ['Retirar lo que pedí']),
      botonDeCancelar(),
    ]));
    return bloque;
  }

  bloque.append(el('div', { class: 'acciones' }, [
    el('button', {
      class: 'boton crecer', type: 'button',
      onclick: async () => {
        await resolverPropuesta(trato, true);
        cerrarHoja();
        avisar(trato.clase === 'cambio' ? 'Hecho: ese turno es tuyo' : 'Confirmado');
        ctx.refrescar();
      },
    }, [trato.clase === 'cambio' ? 'Acepto' : 'Es verdad']),
    el('button', {
      class: 'boton', type: 'button',
      onclick: async () => {
        await resolverPropuesta(trato, false);
        cerrarHoja();
        avisar('Se queda como estaba');
        ctx.refrescar();
      },
    }, [trato.clase === 'cambio' ? 'No puedo' : 'No fue así']),
    botonDeCancelar(),
  ]));
  return bloque;
}

/** Cancelar, para poner al lado del verbo del que es la alternativa. */
const botonDeCancelar = () => el('button', {
  class: 'boton', 'data-tono': 'discreto', type: 'button', onclick: cerrarHoja,
}, ['Cancelar']);

/** Y Cancelar cuando va solo: al final de la hoja y a la derecha. */
const cierreDeHoja = () => el('div', { class: 'acciones acciones-cierre' }, [botonDeCancelar()]);

/**
 * Qué se está pidiendo, contado desde el lado de quien lee.
 *
 * Cada frase tiene dos versiones y no una con el nombre cambiado: en cuanto uno
 * de los dos es quien mira, el verbo cambia de persona. «Tú dice que sacó a
 * Lío» era lo que salía de tratar el pronombre como si fuera un nombre más.
 */
export function textoDePropuesta(trato, ctx) {
  const yo = ctx.vista.yo.id;
  const nombre = (id) => ctx.vista.nombre(id);
  const cuando = `el ${formatearFechaLarga(parsearMomento(trato.fecha))} por la `
    + ((TURNOS.find((t) => t.id === trato.turno) || {}).nombre?.toLowerCase() || trato.turno);

  if (trato.clase === 'correccion') {
    if (trato.proponente_id === yo) {
      return `Dices que has sacado a Lío ${cuando}, y ese turno era de ${nombre(trato.destinatario_id)}.`;
    }
    if (trato.destinatario_id === yo) {
      return `${nombre(trato.proponente_id)} dice que ha sacado a Lío ${cuando}, y ese turno era tuyo.`;
    }
    return `${nombre(trato.proponente_id)} dice que ha sacado a Lío ${cuando}, `
      + `y ese turno era de ${nombre(trato.destinatario_id)}.`;
  }

  // Un cambio va en un sentido o en el otro según quién lo proponga: quien ya
  // tenía el turno está pidiendo que se lo cubran, y quien no lo tenía se está
  // ofreciendo a sacarlo.
  const seOfrece = trato.proponente_id !== trato.asignado_previo_id;
  if (seOfrece) {
    if (trato.proponente_id === yo) return `Te ofreces a sacar a Lío ${cuando}, que le toca a ${nombre(trato.destinatario_id)}.`;
    if (trato.destinatario_id === yo) return `${nombre(trato.proponente_id)} se ofrece a sacar a Lío ${cuando}, que te toca a ti.`;
    return `${nombre(trato.proponente_id)} se ofrece a sacar a Lío ${cuando}, que le toca a ${nombre(trato.destinatario_id)}.`;
  }
  if (trato.proponente_id === yo) return `Le pides a ${nombre(trato.destinatario_id)} que saque a Lío ${cuando}.`;
  if (trato.destinatario_id === yo) return `${nombre(trato.proponente_id)} te pide que saques a Lío ${cuando}.`;
  return `${nombre(trato.proponente_id)} le pide a ${nombre(trato.destinatario_id)} que saque a Lío ${cuando}.`;
}

const mayuscula = (texto) => texto.charAt(0).toUpperCase() + texto.slice(1);

/**
 * Qué escribe una línea de la semana, según el plugin del que viene.
 *
 * Es la regla de «banda para lo que enmarca el día, línea para lo demás»
 * (`specs/propuesta-plugins-agenda.html`, C1) y lo que cada plugin decidió
 * decir en su línea (`specs/propuesta-plugins-hojas.html`): el vuelo con su
 * dueño, la escapada con quién va, el cumpleaños con los años, la actividad
 * con quién lleva y quién recoge en dos pastillas.
 */
export function textoDeLinea(aparicion, ctx) {
  const { evento, dia } = aparicion;
  const cara = ctx.vista.caraDe(evento);
  const plugin = pluginDeEvento(evento);
  const id = String(evento.id || '');
  const linea = {
    // Un vuelo que cruza de día sale dos veces: 🛫 al despegar y 🛬 al
    // aterrizar, cada uno a su hora; el del mismo día, una vez y con la
    // llegada detrás (`partirVuelo` en semana.js).
    emoji: aparicion.instancia?.tramo === 'salida' ? '🛫' : aparicion.instancia?.tramo === 'llegada' ? '🛬' : cara.emoji,
    titulo: cara.titulo,
    de: null,
    // Lo que va entre paréntesis detrás del título: quién lleva y recoge una
    // actividad, o de quién es un vuelo. Entre paréntesis y no como pastillas
    // a la derecha, para que la hora se quede donde está en todas las líneas.
    parentesis: null,
    // Lo que va detrás del paréntesis, sin separador: las flechas de quién
    // lleva y quién recoge una actividad.
    tras: null,
    banda: plugin === 'viajes' || plugin === 'finde' || id.startsWith('derivado:ausencia:'),
    suave: false,
    pastillas: [],
  };

  // Un festivo es su nombre en color, sin emoji ni hora, y tiñe el día entero
  // (specs/propuesta-festivos.html, D3).
  if (plugin === 'festivos') {
    linea.festivo = true;
    linea.emoji = '';
    linea.titulo = evento.titulo;
    return linea;
  }

  if (id.startsWith('derivado:cumpleanos:')) {
    linea.titulo = cara.titulo.replace(/^Cumpleaños de /, 'Cumple de ');
    const persona = ctx.vista.persona(evento.persona_origen_id);
    const anios = persona ? edadEnElCumple(persona, dia) : null;
    if (anios && ajustesDe(ctx.vista.datos, 'cumples').edad) linea.de = String(anios);
  } else if (id.startsWith('derivado:fuera:')) {
    // Los días de en medio de un viaje: una línea gris, sin banda, que solo
    // dice que no está.
    linea.banda = false;
    linea.suave = true;
  } else if (plugin === 'viajes') {
    const dueno = ctx.vista.duenyoDelCalendario?.(evento) || null;
    if (dueno) linea.parentesis = dueno.apodo || dueno.nombre;
    if (aparicion.instancia?.tramo === 'vuelo') linea.de = `llega ${formatearHora(aparicion.instancia.fin)}`;
  } else if (plugin === 'finde') {
    const primerDia = evento.extra?.primer_dia || null;
    linea.de = primerDia && iso(dia) < primerDia
      ? `salida${horaDe(aparicion) ? ` ${horaDe(aparicion)}` : ''}`
      : quienesVan(evento, ctx);
  }
  // Un día que no hay: tachado, con «no hay» detrás y sin quién lleva.
  if (aparicion.instancia?.cancelada) {
    linea.cancelada = true;
    // Si lo que la deja sin día es un festivo, se dice (E1).
    linea.de = aparicion.instancia.festivo ? 'festivo' : 'no hay';
    return linea;
  }
  if (plugin === 'extraescolares') {
    const reparto = repartoDelDia(ctx.vista.datos, evento, dia);
    // Las dos letras de alguien de casa, o las tres de «otro» —«Abu»— (C4).
    const letras = (quien) => {
      if (esOtro(quien)) return inicialesDeOtro(quien);
      const persona = ctx.vista.persona(quien);
      // El apodo si lo hay: «Fa» de Falu y no «Ma» de Mariona.
      return persona ? String(persona.apodo || persona.nombre || '').trim().slice(0, 2) : null;
    };
    const nombre = (quien) => (esOtro(quien) ? nombreDeOtro(quien) : (ctx.vista.persona(quien)?.apodo || ctx.vista.nombre(quien)));
    // Entre paréntesis quién va, con el apodo, y detrás, sin paréntesis,
    // quién lleva y quién recoge (specs/propuesta-recurrentes.html, B1).
    const quienes = ctx.vista.participantes(evento)
      .map((id) => ctx.vista.persona(id))
      .filter(Boolean)
      .map((persona) => persona.apodo || persona.nombre);
    if (quienes.length) linea.parentesis = quienes.join(', ');
    if (reparto.lleva || reparto.recoge) {
      linea.tras = [
        reparto.lleva ? `↑${letras(reparto.lleva)}` : null,
        reparto.recoge ? `↓${letras(reparto.recoge)}` : null,
      ].filter(Boolean).join(' ');
      linea.parentesisLargo = partesDelReparto(reparto.lleva, reparto.recoge, nombre)
        .map((p) => (p.quien ? `${p.verbo} ${p.quien}` : p.verbo)).join(', ');
    }
  }
  return linea;
}

/** Quién lleva y quién recoge ese día: lo dicho para ese día suelto manda
 *  sobre el cuadro de la actividad. */
export function repartoDelDia(instantanea, evento, dia) {
  const suelto = diaDeEvento(instantanea, evento.id, iso(dia));
  const delCuadro = evento.extra?.reparto?.[indiceDia(dia)] || {};
  return {
    lleva: quienDelDia(suelto, 'lleva') || delCuadro.lleva || null,
    recoge: quienDelDia(suelto, 'recoge') || delCuadro.recoge || null,
  };
}

/** Los años que cumple en ese día concreto, que no siempre es el próximo. */
export function edadEnElCumple(persona, dia) {
  const nacimiento = parsearMomento(persona?.fecha_nacimiento);
  if (!nacimiento || !dia) return null;
  const anios = dia.getFullYear() - nacimiento.getFullYear();
  return anios > 0 && anios < 130 ? anios : null;
}

function lineaDeEvento(aparicion, ctx) {
  const hora = horaDe(aparicion);
  const texto = textoDeLinea(aparicion, ctx);
  return el('button', {
    class: 'linea', type: 'button',
    'data-continuacion': aparicion.continuacion ? 'si' : 'no',
    'data-banda': texto.banda ? 'si' : 'no',
    'data-suave': texto.suave ? 'si' : 'no',
    'data-cancelada': texto.cancelada ? 'si' : 'no',
    'data-festivo': texto.festivo ? 'si' : 'no',
    onclick: () => abrirDetalleEvento(aparicion.evento.id, ctx, aparicion),
  }, [
    // Un evento de varios días se marca con una banda continua en el margen,
    // salvo que ya vaya entero como banda.
    // Por fecha y no por instante (G1): una actividad de 17:00 a 18:30 tiene
    // inicio y fin distintos y no dura más de un día.
    !texto.banda && iso(aparicion.instancia.inicio) !== iso(aparicion.instancia.fin)
      ? el('span', { class: 'linea-banda' }) : null,
    el('span', { class: 'linea-emoji', texto: texto.emoji }),
    // «(cont.)» y no «2/3». La cuenta decía más —por dónde va— y se leía peor:
    // dos cifras y una barra piden descifrarse, y lo que hace falta saber de un
    // vistazo es solo que eso de hoy viene de antes.
    el('span', { class: 'linea-titulo' }, [
      texto.titulo + (aparicion.continuacion && !texto.banda ? ' (cont.)' : ''),
      texto.parentesis ? el('span', { class: 'linea-de', texto: ` (${texto.parentesis})`, title: texto.parentesisLargo || texto.parentesis }) : null,
      texto.tras ? el('span', { class: 'linea-de', texto: ` ${texto.tras}`, title: texto.parentesisLargo || texto.tras }) : null,
      texto.de ? el('span', { class: 'linea-de', texto: ` · ${texto.de}` }) : null,
      aparicion.continuacion && texto.banda ? el('span', { class: 'linea-de', texto: ' · cont.' }) : null,
    ]),
    // La hora siempre a la derecha, también en una actividad: lo que antes
    // la desplazaba —las pastillas— va ahora entre paréntesis.
    hora ? el('span', { class: 'linea-hora', texto: hora }) : null,
  ]);
}

/**
 * En qué orden se leen las cosas de un día: primero los viajes, después el resto
 * de eventos y al final los turnos de Lío.
 *
 * El viaje va delante porque es el que enmarca el día entero —si ese día estás
 * en Cádiz, eso cambia el sentido de todo lo que venga detrás—, y Lío va al
 * final porque es lo único que se repite todos los días: puesto arriba, taparía
 * lo que hace distinto a ese día de los demás.
 */
const ORDEN_LIO_MANANA = -1;
const ORDEN_VIAJE = 0;
const ORDEN_EVENTO = 1;
const ORDEN_LIO = 2;

const ordenDeEvento = (evento) => {
  const plugin = pluginDeEvento(evento);
  const enmarca = evento.tipo_id === 'viaje' || plugin === 'viajes' || plugin === 'finde' || plugin === 'festivos'
    || String(evento.id || '').startsWith('derivado:ausencia:');
  return enmarca ? ORDEN_VIAJE : ORDEN_EVENTO;
};

const porViajesPrimero = (apariciones) => [...apariciones].sort(
  (a, b) => ordenDeEvento(a.evento) - ordenDeEvento(b.evento),
);

// ------------------------------------------------------------------ Mes --

function vistaMes(ctx) {
  const primero = new Date(ancla.getFullYear(), ancla.getMonth(), 1);
  const arranque = lunesDe(primero);
  // Solo las semanas que tocan el mes: cinco casi siempre, cuatro o seis
  // cuando cae así. Rellenar siempre hasta seis gastaba una fila de pantalla
  // en días de otro mes.
  const ultimo = new Date(ancla.getFullYear(), ancla.getMonth() + 1, 0);
  const semanas = Math.round((lunesDe(ultimo) - arranque) / (7 * 86400000)) + 1;
  const celdas = Array.from({ length: semanas * 7 }, (_, i) => sumarDias(arranque, i));
  const reparto = repartirPorDia(instanciasEn(ctx.vista.datos, celdas[0], celdas[celdas.length - 1]), celdas);
  const clavehoy = iso(hoy());
  const seleccionado = iso(ancla);

  const rejilla = el('div', { class: 'mes' });
  for (const inicial of INICIALES_DIA) rejilla.append(el('div', { class: 'mes-cabecera', texto: inicial }));

  for (const dia of celdas) {
    rejilla.append(el('button', {
      class: 'mes-celda', type: 'button',
      // El día con algo lleva fondo tintado suave
      // (specs/propuesta-mes-marcas-y-lio.html, A2). Lío no entra en el
      // reparto —sus turnos van aparte—, así que no cuenta.
      'data-algo': (reparto.get(iso(dia)) || []).length ? 'si' : 'no',
      'data-festivo': (reparto.get(iso(dia)) || []).some((a) => pluginDeEvento(a.evento) === 'festivos') ? 'si' : 'no',
      'data-fuera': dia.getMonth() === ancla.getMonth() ? 'no' : 'si',
      'data-hoy': iso(dia) === clavehoy ? 'si' : 'no',
      'aria-pressed': iso(dia) === seleccionado ? 'true' : 'false',
      onclick: () => { ancla = dia; ctx.refrescar(); },
    }, [String(dia.getDate())]));
  }

  // Sobre la parrilla se pasa de mes también en vertical, como en el
  // calendario de iOS: hacia arriba, el siguiente; hacia abajo, el anterior.
  // Solo sobre la parrilla: en el detalle de debajo, bajar es desplazar.
  deslizarVertical(rejilla, (pasos) => { toque(); mover(pasos); ctx.refrescar(); });

  const delDia = porViajesPrimero(reparto.get(iso(ancla)) || []);
  const turnos = hayLio(ctx.vista.datos) ? turnosDe(ctx.vista.datos, ancla) : [];

  // Lío no va en tarjetas sino en dos monedas junto a la fecha, con el sol o
  // la luna y las iniciales de quien lo tiene; el borde dice cómo va. Tocarlas
  // abre la hoja del turno (specs/propuesta-mes-marcas-y-lio.html, B3 · C2).
  const detalle = el('div', { class: 'grupo' }, [
    el('div', { class: 'mes-detalle-titulo' }, [
      el('p', { class: 'grupo-titulo', texto: formatearFechaLarga(ancla) }),
      turnos.length ? el('div', { class: 'mes-lio' }, turnos.map((turno) => monedaDeLio(turno, ctx))) : null,
    ]),
  ]);

  if (!delDia.length) detalle.append(el('p', { class: 'vacio', texto: 'Nada este día.' }));
  for (const aparicion of delDia) detalle.append(tarjetaDeEvento(aparicion, ctx, { conFecha: false }));

  // El día del mes que no tiene ningún evento se llena igual que la fila vacía
  // de la semana: doblando el toque sobre su hueco. Los turnos de Lío no cuentan
  // como contenido para esto —los hay todos los días— o el gesto no existiría
  // nunca.
  if (!delDia.length) dobleToque(detalle, () => { toque(); abrirFormularioEvento(ctx, { fecha: ancla }); });

  return el('div', { class: 'cuerpo-agenda' }, [
    rejilla,
    detalle,
    zonaLibre(ctx, () => ancla),
  ]);
}

/** Un turno de Lío en el detalle del mes: el sol o la luna y las iniciales de
 *  quien lo tiene, con el borde en tinta si salió y en el color de aviso si no
 *  salió. */
export function monedaDeLio(turno, ctx, { nombre = false } = {}) {
  const quien = ctx.vista.persona(turno.hechoPorId) || ctx.vista.persona(turno.asignadoId);
  return el('button', {
    class: 'mes-lio-moneda', type: 'button',
    'data-estado': turno.estado,
    'data-pedido': turno.trato ? 'si' : 'no',
    'aria-label': `Lío ${nombreDeTurno(turno.turno).toLowerCase()}: ${resumenDeTurno(turno, ctx)}. Ver el turno.`,
    onclick: () => { toque(); abrirTurnoDeLio(turno.fecha, turno.turno.id, ctx); },
  }, [
    el('span', { 'aria-hidden': 'true', texto: turno.turno.emoji }),
    // Donde hay sitio, el nombre —o el apodo— entero; donde no, las letras.
    el('span', { class: 'mes-lio-quien', texto: quien ? (nombre ? (quien.apodo || quien.nombre) : inicialesDe(quien)) : '·' }),
  ]);
}

/**
 * El blanco que queda por debajo del contenido, que también sirve para crear.
 *
 * En la semana el hueco de un día vacío es un sitio evidente donde doblar el
 * toque; en el mes y en la lista no hay filas, y lo único despejado es lo que
 * sobra al final. Se le da el mismo gesto para que la regla sea una sola:
 * doblar el toque sobre lo que está en blanco crea un evento ahí.
 *
 * Qué día es «ahí» lo dice quien llama, y en el momento del toque: en el mes,
 * el que esté seleccionado; en la lista, que siempre arranca en hoy, hoy.
 */
function zonaLibre(ctx, diaDe) {
  return dobleToque(
    el('div', { class: 'zona-libre', 'aria-hidden': 'true' }),
    () => { toque(); abrirFormularioEvento(ctx, { fecha: diaDe() }); },
  );
}

/**
 * La tarjeta de un evento en el mes y en la lista.
 *
 * **La fecha solo se escribe si no la dice ya el rótulo de encima.** En la lista
 * la dice el separador del día y en el mes, el título del detalle; repetirla
 * dentro de cada tarjeta era leer «miércoles 29 de julio» tantas veces como
 * cosas hubiera ese día, en el sitio donde debería estar lo que las distingue.
 * Es lo que ya hacía la lista de Hoy.
 */
function tarjetaDeEvento(aparicion, ctx, { conFecha = true } = {}) {
  const hora = horaDe(aparicion);
  const cara = ctx.vista.caraDe(aparicion.evento);
  const participantes = ctx.vista.participantes(aparicion.evento).map((id) => ctx.vista.nombre(id));

  // La lista enseña un evento largo una sola vez, en su día de arranque, así que
  // aquí lo que hace falta no es «2/3» sino cuánto dura. En la semana y en el
  // mes es al revés: allí sale un día tras otro y lo que se pregunta es por
  // dónde va.
  const finDelEvento = aparicion.evento.fin ? parsearMomento(aparicion.evento.fin) : null;
  const dias = finDelEvento
    ? Math.round((soloFecha(finDelEvento) - soloFecha(aparicion.instancia.inicio)) / 86400000) + 1
    : 1;

  // De quién es, cuando viene de un calendario con dueño. Aquí y no en la línea
  // de la semana: allí la fila mide 38 puntos y el título ya se recorta, y el
  // avión ya distingue el vuelo de lo demás.
  const duenyo = ctx.vista.duenyoDelCalendario?.(aparicion.evento) || null;

  const texto = textoDeLinea(aparicion, ctx);
  const reparto = pluginDeEvento(aparicion.evento) === 'extraescolares'
    ? repartoDelDia(ctx.vista.datos, aparicion.evento, aparicion.dia) : null;

  const pie = [
    conFecha ? formatearFechaLarga(aparicion.dia) : null,
    dias > 1 ? `${dias} días` : null,
    duenyo ? `de ${duenyo.nombre}` : null,
    texto.de && !duenyo && !texto.de.match(/^\d+$/) ? texto.de : null,
    aparicion.evento.ubicacion,
    participantes.length ? participantes.join(', ') : null,
    reparto?.lleva ? `lleva ${esOtro(reparto.lleva) ? nombreDeOtro(reparto.lleva) : ctx.vista.nombre(reparto.lleva)}` : null,
    reparto?.recoge ? `recoge ${esOtro(reparto.recoge) ? nombreDeOtro(reparto.recoge) : ctx.vista.nombre(reparto.recoge)}` : null,
  ].filter(Boolean).join(' · ');

  return el('button', {
    class: 'tarjeta', type: 'button',
    'data-suave': texto.suave ? 'si' : 'no',
    onclick: () => abrirDetalleEvento(aparicion.evento.id, ctx, aparicion),
  }, [
    el('div', { class: 'tarjeta-fila' }, [
      el('span', { class: 'linea-emoji', texto: texto.emoji }),
      el('h3', {}, [
        texto.titulo + (aparicion.continuacion ? ' (cont.)' : ''),
        texto.de && texto.de.match(/^\d+$/) ? el('span', { class: 'linea-de', texto: ` · ${texto.de}` }) : null,
      ]),
      hora ? el('span', { class: 'linea-hora empujar', texto: hora }) : null,
    ]),
    pie ? el('p', { texto: pie }) : null,
  ]);
}

// ------------------------------------------------------------ Vista de día --

export function abrirDia(fecha, ctx) {
  diaMirado = fecha;
  const reparto = repartirPorDia(instanciasEn(ctx.vista.datos, fecha, fecha, { conCanceladas: true }), [fecha]);
  const apariciones = reparto.get(iso(fecha)) || [];

  // Lo que ese día se dijo que no hay —«no hay hípica este día»— se enseña
  // apagado y con su deshacer: un toque quitó la fila y un toque la devuelve.
  const cancelados = (ctx.vista.datos.dias_evento || [])
    .filter((d) => d.fecha === iso(fecha) && estaActivo(d) && (d.cancelado === true || d.cancelado === 1))
    .map((d) => ({ dia: d, evento: ctx.vista.evento(d.evento_id) }))
    .filter((c) => c.evento && estaActivo(c.evento));

  const contenido = abrirHoja(formatearFechaLarga(fecha), (cuerpo) => {
    if (!apariciones.length && !cancelados.length) cuerpo.append(el('p', { class: 'vacio', texto: 'Nada este día.' }));
    for (const aparicion of apariciones) cuerpo.append(tarjetaDeEvento(aparicion, ctx));
    for (const { dia, evento } of cancelados) {
      cuerpo.append(el('button', {
        class: 'tarjeta tarjeta-apagada', type: 'button',
        onclick: async () => {
          await guardar('evento_dia', dia.id, { cancelado: 0 });
          avisar('Vuelve a haber');
          ctx.refrescar();
          abrirDia(fecha, ctx);
        },
      }, [
        el('div', { class: 'tarjeta-fila' }, [
          el('span', { class: 'linea-emoji', texto: ctx.vista.caraDe(evento).emoji }),
          el('h3', { texto: `No hay ${ctx.vista.caraDe(evento).titulo.toLowerCase()}` }),
        ]),
        el('p', { texto: 'Tocar para deshacerlo.' }),
      ]));
    }
    // Evento, actividad o fin de semana, como el «+» de la barra, y nacido en
    // este día.
    cuerpo.append(el('button', {
      class: 'boton', type: 'button',
      onclick: () => abrirMenuDeNuevo(ctx, { fecha }),
    }, ['+ Añadir a este día']));
  }, accionesDelDia(fecha, apariciones, ctx));

  // El mismo gesto que en la semana y en el mes, un piso más abajo: aquí lo que
  // pasa es el día. Se cuelga del cuerpo, que la hoja rehace en cada apertura.
  deslizarHorizontal(contenido, (pasos) => { toque(); abrirDia(sumarDias(fecha, pasos), ctx); });
}

/**
 * El botón de compartir de la cabecera del día.
 *
 * Un día se comparte tal cual se ve: lo que hay en la hoja es ya lo visible
 * para quien mira, de modo que no puede salir por ahí un evento reservado. En
 * un día vacío no se ofrece, porque no habría nada que enviar.
 */
function accionesDelDia(fecha, apariciones, ctx) {
  if (!apariciones.length) return [];

  const titulo = formatearFechaLarga(fecha);
  return [botonDeCompartir(ctx, {
    etiqueta: 'Compartir el día',
    titulo,
    pista: 'Un renglón por evento, con su hora',
    texto: () => `${titulo}\n${textoDelDia(apariciones, ctx).join('\n')}`,
    redactar: () => redactarDia(iso(fecha), apariciones.map((aparicion) => aparicion.evento.id)),
  })];
}

/**
 * El día como texto: una línea por evento, con su hora y su sitio. La misma
 * cara pública que se comparte de un evento suelto, sin una palabra de la
 * dimensión de regalos.
 */
function textoDelDia(apariciones, ctx) {
  return apariciones.map((aparicion) => {
    const hora = horaDe(aparicion);
    const cara = ctx.vista.caraDe(aparicion.evento);
    return [
      cara.emoji,
      hora ? `${hora} ·` : null,
      cara.titulo + (aparicion.continuacion ? ' (cont.)' : ''),
      aparicion.evento.ubicacion ? `· ${aparicion.evento.ubicacion}` : null,
    ].filter(Boolean).join(' ');
  });
}

// -------------------------------------------------------- Detalle de evento --

export function abrirDetalleEvento(eventoId, ctx, aparicion = null) {
  const evento = ctx.vista.evento(eventoId) || aparicion?.evento;
  if (!evento) return;

  const inicio = parsearMomento(evento.inicio);

  const identificador = String(evento.id || '');
  if (identificador.startsWith('derivado:santo:')) return abrirSanto(evento, ctx, aparicion);
  if (identificador.startsWith('derivado:ausencia:')) return abrirAusencia(evento, ctx);
  if (identificador.startsWith('derivado:fuera:')) return abrirFuera(evento, ctx);
  if (pluginDeEvento(evento) === 'festivos') return abrirFestivo(evento, ctx, aparicion);

  // Un cumpleaños abre la hoja de cumpleaños, que ya existe en Regalos y sabe
  // cosas que esta no: cuántos cumple, la felicitación y sus regalos. Tener dos
  // hojas para lo mismo solo servía para que se fueran separando. El día que se
  // le pasa es el de la aparición y no el próximo aniversario: abrir el de 2027
  // desde el mes tiene que decir los años de 2027.
  if (evento.origen === 'derivado' && evento.persona_origen_id) {
    const cuando = aparicion ? aparicion.dia : inicio;
    const nombre = ctx.vista.caraDe(evento).titulo;
    return abrirCumple(evento.persona_origen_id, ctx, {
      dia: cuando,
      comentariosDe: evento.id,
      // Compartir lo pone la agenda y no la hoja: el botón vive en este módulo,
      // y hacerlo al revés obligaría a que Regalos importara de vuelta.
      acciones: [botonDeCompartir(ctx, {
        etiqueta: 'Compartir el cumpleaños',
        tono: 'discreto',
        titulo: nombre,
        pista: 'Con su fecha',
        texto: () => `🎂 ${nombre}\n${formatearFechaLarga(cuando)}`,
        redactar: () => redactarDia(iso(cuando), [evento.id]),
      })],
    });
  }

  const derivado = evento.origen !== 'manual';
  const cara = ctx.vista.caraDe(evento);
  const plugin = pluginDeEvento(evento);

  // Compartir usa la hoja nativa dentro de la cáscara de iOS y cae a
  // `navigator.share` —o al portapapeles— en el navegador. Solo sale la cara
  // pública del evento: ni una palabra de la dimensión de regalos.
  const dia = aparicion ? aparicion.dia : inicio;
  const textoDelEvento = () => `${cara.emoji} ${cara.titulo}\n${formatearFechaLarga(dia)}`
    + (evento.jornada_completa ? '' : ` · ${horaDe(aparicion || { evento, instancia: { inicio }, continuacion: false })}`)
    + (evento.ubicacion ? `\n${evento.ubicacion}` : '');

  // Lo que dura más de un día dice su tramo entero y no el día por el que se
  // ha entrado. «Domingo 2 de agosto» era verdad y contestaba media pregunta:
  // quien abre un evento de varios días quiere saber hasta cuándo.
  const finDelEvento = evento.fin ? parsearMomento(evento.fin) : null;
  const dias = finDelEvento
    ? Math.round((soloFecha(finDelEvento) - soloFecha(inicio)) / 86400000) + 1
    : 1;
  const cuando = dias > 1
    ? `${formatearFechaLarga(inicio)} – ${formatearFechaLarga(finDelEvento)}`
    : formatearFechaLarga(aparicion ? aparicion.dia : inicio);

  // De quién es, cuando viene de un calendario que tiene dueño. Un vuelo
  // importado no lo decía en ningún sitio y había que saberse de memoria de
  // quién es el feed.
  const duenyo = ctx.vista.duenyoDelCalendario?.(evento) || null;

  abrirHoja(cara.titulo, (cuerpo) => {
    cuerpo.append(el('div', { class: 'tarjeta-fila' }, [
      el('span', { style: 'font-size:26px', texto: cara.emoji }),
      el('div', {}, [
        el('p', { texto: cuando }),
        el('p', {
          class: 'pista',
          texto: [
            dias > 1 ? `${dias} días` : null,
            evento.jornada_completa ? 'Todo el día' : horaDe(aparicion || { evento, instancia: { inicio }, continuacion: false }),
            // Una recurrente dice quién va en la línea de la fecha, en vez de
            // un apartado «De quién es» (specs/propuesta-dia-de-recurrente.html, C1).
            plugin === 'extraescolares' ? quienesDeLaRecurrente(evento, ctx) : ctx.vista.tipoEvento(evento.tipo_id)?.nombre,
            duenyo ? `de ${duenyo.nombre}` : null,
            evento.ubicacion,
          ].filter(Boolean).join(' · '),
        }),
      ]),
    ]));

    const gente = plugin === 'extraescolares' ? [] : ctx.vista.participantes(evento);
    if (gente.length) {
      cuerpo.append(el('div', { class: 'grupo' }, [
        el('p', { class: 'grupo-titulo', texto: 'Quién va' }),
        el('div', { class: 'opciones' }, gente.map((id) => {
          const persona = ctx.vista.persona(id);
          return persona ? el('span', { class: 'etiqueta' }, [persona.nombre]) : null;
        })),
      ]));
    }

    // Lo propio de cada plugin escrito: en una actividad, quién lleva y quién
    // recoge ese día y el verbo de que ese día no hay; en una escapada, el sitio
    // y lo de Lío; en un vuelo, la vuelta escrita a mano cuando no hay vuelo.
    if (plugin === 'extraescolares' && aparicion) cuerpo.append(bloqueDelDiaDeActividad(evento, aparicion, ctx));
    if (plugin === 'finde') cuerpo.append(bloqueDeEscapada(evento, ctx));
    if (plugin === 'viajes' && evento.origen === 'importado') cuerpo.append(bloqueDeVuelta(evento, ctx));

    // Una comida con invitados: comensales, menú y compra
    // (`specs/compra-y-comidas-con-invitados.md` §4).
    if (llevaBloqueDeComida(ctx.vista.datos, evento)) cuerpo.append(bloqueDeComida(evento, ctx));

    if (evento.notas) cuerpo.append(bloqueDeNotas(evento));

    // A quien puede verlo conviene recordarle que el resto no. La marca no
    // aparece en la fila de la semana: allí cada evento ocupa una sola línea.
    if (evento.categoria_id && ctx.vista.categoria(evento.categoria_id)?.regla !== 'publica') {
      cuerpo.append(el('p', { class: 'pista', 'data-tono': 'aviso' }, [
        'Reservado: este evento no existe en la agenda de quien no tiene acceso.',
      ]));
    }

    if (derivado) {
      cuerpo.append(el('p', {
        class: 'pista',
        texto: evento.origen === 'derivado'
          ? 'Este cumpleaños sale de la ficha de la persona. Para corregirlo, cambia allí su fecha de nacimiento.'
          : 'Este evento llega de un calendario externo y se corrige en su origen.',
      }));
    }

    cuerpo.append(bloqueDeRegalos(evento, ctx));
    cuerpo.append(bloqueDeComentarios('evento', evento.id, ctx, { vistoHasta: ctx.vista.vistoHasta('evento', evento.id) }));

    // Borrar no vive aquí: es una operación de edición, y está donde se edita.
  }, [
    // Los dos verbos que se usan van arriba, junto al título. Un cumpleaños o
    // un evento traído de fuera no se edita: se corrige en su origen. Cada
    // plugin escrito abre su propio formulario.
    derivado ? null : botonIcono('editar', {
      etiqueta: 'Editar',
      onclick: () => {
        if (plugin === 'extraescolares') return abrirFormularioActividad(ctx, { id: evento.id });
        if (plugin === 'finde') return abrirFormularioEscapada(ctx, { id: evento.id });
        return abrirFormularioEvento(ctx, { id: evento.id });
      },
    }),
    botonDeCompartir(ctx, {
      etiqueta: 'Compartir el evento',
      tono: 'discreto',
      titulo: cara.titulo,
      pista: 'Con su fecha, su hora y su sitio',
      texto: textoDelEvento,
      redactar: () => redactarDia(iso(dia), [evento.id]),
    }),
  ]);
}

alVolverAlEvento(abrirDetalleEvento);

/** «Ana y Óscar»: quién va a una recurrente, con el apodo, para la línea de
 *  la fecha de su hoja. */
function quienesDeLaRecurrente(evento, ctx) {
  const nombres = ctx.vista.participantes(evento)
    .map((id) => ctx.vista.persona(id))
    .filter(Boolean)
    .map((persona) => persona.apodo || persona.nombre);
  if (nombres.length < 2) return nombres[0] || null;
  return `${nombres.slice(0, -1).join(', ')} y ${nombres[nombres.length - 1]}`;
}

/**
 * Un día concreto de una actividad: una línea con quién lleva y quién recoge
 * ese día —lo dicho aquí manda sobre el cuadro de la actividad— y «Cambiar»,
 * que abre la hoja de los dos; y «no hay hípica este día» al pie
 * (`specs/propuesta-dia-de-recurrente.html`, A4 y C1; K1 y L3 de
 * `specs/propuesta-plugins-hojas.html`).
 */
function bloqueDelDiaDeActividad(evento, aparicion, ctx) {
  const datos = ctx.vista.datos;
  const fechaIso = iso(aparicion.dia);
  const reparto = repartoDelDia(datos, evento, aparicion.dia);
  const nombre = (quien) => (esOtro(quien) ? nombreDeOtro(quien) : quien ? ctx.vista.nombre(quien) : 'nadie');
  const volver = () => { ctx.refrescar(); abrirDetalleEvento(evento.id, ctx, aparicion); };
  const titulo = ctx.vista.caraDe(evento).titulo.toLowerCase();

  const escribirCancelado = (cancelado, ademas = {}) => guardar('evento_dia', idDiaDeEvento(evento.id, fechaIso), {
    evento_id: evento.id, fecha: fechaIso, cancelado, autor_id: ctx.vista.yo.id, activo: 1,
    ...columnasDeQuien('lleva', reparto.lleva), ...columnasDeQuien('recoge', reparto.recoge),
    ...ademas,
  });

  // Un día que no hay se enseña tachado en la agenda, y desde aquí se devuelve
  // (specs/propuesta-recurrentes-y-recetas.html, A1).
  // Y el que no hay por ser festivo, igual: «Sí hay» lo devuelve solo ese día
  // (specs/propuesta-festivos.html, E1).
  if (aparicion.instancia?.cancelada) {
    const festivo = aparicion.instancia.festivo || null;
    return el('div', { class: 'grupo dia-recurrente' }, [
      el('div', { class: 'hoy-fila' }, [
        el('span', { class: 'dia-recurrente-texto' }, festivo
          ? [`${festivo}: `, el('b', { texto: 'no hay' })]
          : ['Este día ', el('b', { texto: 'no hay' })]),
        el('button', {
          class: 'boton-mini empujar', type: 'button',
          onclick: async () => {
            await (festivo ? escribirCancelado(0, { hay_en_festivo: 1 }) : escribirCancelado(0));
            toque('media');
            cerrarHoja();
            avisar(`De nuevo hay ${titulo} ese día`);
            ctx.refrescar();
          },
        }, ['Sí hay']),
      ]),
    ]);
  }

  // Lo que espera respuesta se ve aquí mismo, y se contesta sin ir más lejos.
  const pendientes = ['lleva', 'recoge']
    .map((campo) => tratoDeDia(datos, evento.id, fechaIso, campo))
    .filter(Boolean)
    .map((trato) => bloqueDePropuestaDeDia(trato, ctx, { alTerminar: volver }));

  return el('div', { class: 'grupo dia-recurrente' }, [
    el('div', { class: 'hoy-fila' }, [
      el('span', { class: 'dia-recurrente-texto' }, frasesDelReparto(reparto, nombre)),
      el('button', {
        class: 'boton-mini empujar', type: 'button',
        onclick: () => { toque(); abrirLlevaYRecoge(evento, aparicion, ctx); },
      }, ['Cambiar']),
    ]),
    ...pendientes,
    el('button', {
      class: 'enlace-discreto', type: 'button',
      onclick: () => {
        // Se pregunta antes: un toque suelto quitaba el día sin decir nada.
        const cuando = `${NOMBRES_DIA[indiceDia(aparicion.dia)]} ${aparicion.dia.getDate()}`;
        abrirHoja(`¿No hay ${titulo} el ${cuando}?`, (cuerpo) => {
          cuerpo.append(
            el('p', { class: 'pista', texto: 'Solo ese día; los demás siguen igual. Sale tachado en la agenda y se puede devolver.' }),
            el('div', { class: 'acciones' }, [
              el('button', {
                class: 'boton crecer', 'data-tono': 'peligro', type: 'button',
                onclick: async () => {
                  await escribirCancelado(1);
                  toque('media');
                  cerrarHoja();
                  avisar(`Anotado: ese día no hay ${titulo}`);
                  ctx.refrescar();
                },
              }, ['No hay']),
              el('button', { class: 'boton', 'data-tono': 'discreto', type: 'button', onclick: volver }, ['Cancelar']),
            ]),
          );
        });
      },
    }, [`No hay ${titulo} este día`]),
  ]);
}

/** «Lleva y recoge Ana», «Va por su cuenta · recoge Óscar», «Lleva nadie ·
 *  recoge nadie»: la línea de la hoja del día, con los nombres en negrita
 *  (specs/propuesta-recurrentes-y-recetas.html, B1). */
function frasesDelReparto(reparto, nombre) {
  const partes = partesDelReparto(reparto.lleva, reparto.recoge, nombre);
  if (!reparto.lleva) partes.unshift({ verbo: 'lleva', quien: 'nadie' });
  if (!reparto.recoge) partes.push({ verbo: 'recoge', quien: 'nadie' });
  return partes.flatMap((parte, i) => {
    const verbo = i === 0 ? parte.verbo.charAt(0).toUpperCase() + parte.verbo.slice(1) : parte.verbo;
    return [
      i ? ' · ' : null,
      parte.quien ? `${verbo} ` : el('b', { texto: verbo }),
      parte.quien ? el('b', { texto: parte.quien }) : null,
    ].filter(Boolean);
  });
}

/**
 * La hoja de «Cambiar»: quién lleva y quién recoge ese día, como chips, y
 * «otro» en una fila de escribir sin caja debajo de cada uno, como la de
 * Sitios (`specs/propuesta-dia-de-recurrente.html`, A4 y B2).
 */
function abrirLlevaYRecoge(evento, aparicion, ctx) {
  const datos = ctx.vista.datos;
  const yo = ctx.vista.yo.id;
  const fechaIso = iso(aparicion.dia);
  const reparto = repartoDelDia(datos, evento, aparicion.dia);
  const casa = [null, ...ctx.vista.personasDe('familia').filter((p) => p.tiene_cuenta).map((p) => p.id)];
  const nombre = (quien) => (esOtro(quien) ? nombreDeOtro(quien) : quien ? ctx.vista.nombre(quien) : 'Nadie');
  const volver = () => { ctx.refrescar(); abrirDetalleEvento(evento.id, ctx, aparicion); };

  // Las columnas de la fila del día: la persona en `_id` o «otro» en `_otro`.
  const escribir = async (campos) => {
    await guardar('evento_dia', idDiaDeEvento(evento.id, fechaIso), {
      evento_id: evento.id, fecha: fechaIso, cancelado: 0, autor_id: yo, activo: 1,
      ...columnasDeQuien('lleva', reparto.lleva), ...columnasDeQuien('recoge', reparto.recoge),
      ...campos,
    });
  };

  // Chips y no un botón que va pasando de persona en persona: cada toque
  // puede ser una propuesta a alguien. Lo que no hace falta preguntar se
  // escribe en el acto —quedarse uno con el recado, o soltar el propio sin
  // cargárselo a nadie—; lo demás pasa por trato, como un turno de Lío
  // (specs/propuesta-plugins-hojas.html, K1).
  const filaDe = (campo) => {
    const actual = reparto[campo];
    const pendiente = tratoDeDia(datos, evento.id, fechaIso, campo);
    const cabecera = el('p', { class: 'grupo-subtitulo', texto: campo === 'lleva' ? 'Lleva' : 'Recoge' });
    if (pendiente) return [cabecera, bloqueDePropuestaDeDia(pendiente, ctx, { alTerminar: volver })];

    const elegir = async (quien) => {
      const como = comoCambiar(yo, actual, quien);
      if (!como) return;
      toque();
      if (esOtro(quien)) recordarOtro(nombreDeOtro(quien));
      if (como.directo) await escribir(columnasDeQuien(campo, quien));
      else {
        await proponerCambioDeDia(datos, { eventoId: evento.id, fechaIso, campo, actual, nuevo: quien });
        avisar(`Propuesto a ${nombre(como.destinatario)}`);
      }
      volver();
    };
    const chip = (quien, rotulo) => el('button', {
      class: 'opcion', type: 'button',
      'aria-pressed': quien === actual ? 'true' : 'false',
      onclick: () => elegir(quien),
    }, [rotulo]);
    const chips = el('div', { class: 'opciones' }, [
      chip(null, 'Nadie'),
      // «Por su cuenta»: va o vuelve sola, que no es lo mismo que no saberlo.
      chip(POR_SU_CUENTA, 'Por su cuenta'),
      ...casa.filter(Boolean).map((id) => chip(id, nombre(id))),
      ...otrosRecientes().map((otro) => chip(comoOtro(otro), otro)),
      esOtro(actual) && !esPorSuCuenta(actual) && !otrosRecientes().some((o) => comoOtro(o) === actual)
        ? chip(actual, nombreDeOtro(actual)) : null,
    ].filter(Boolean));

    // «Otro»: una fila de escribir sin caja, con el «+» solo cuando hay algo.
    const texto = entrada({ placeholder: 'Otro: la abuela, el autobús…', 'aria-label': `Otro que ${campo === 'lleva' ? 'lleva' : 'recoge'}, con su nombre` });
    const confirmar = el('button', {
      class: 'fila-confirmar', type: 'button', hidden: true, 'aria-label': 'Añadir',
      onclick: () => { if (texto.value.trim()) elegir(comoOtro(texto.value)); },
    }, ['+']);
    texto.addEventListener('input', () => { confirmar.hidden = !texto.value.trim(); });
    texto.addEventListener('keydown', (evento) => {
      if (evento.key !== 'Enter') return;
      evento.preventDefault();
      if (texto.value.trim()) elegir(comoOtro(texto.value));
    });
    return [cabecera, chips, el('div', { class: 'fila-escribir fila-otro-escribir' }, [texto, confirmar])];
  };

  const dia = `${NOMBRES_DIA[indiceDia(aparicion.dia)]} ${aparicion.dia.getDate()}`;
  abrirHoja(`${ctx.vista.caraDe(evento).titulo}, ${dia}`, (cuerpo) => {
    cuerpo.append(el('div', { class: 'grupo' }, [...filaDe('lleva'), ...filaDe('recoge')]));
    cuerpo.append(el('div', { class: 'acciones' }, [
      el('button', { class: 'boton', type: 'button', 'data-tono': 'discreto', onclick: volver }, ['Volver']),
    ]));
  });
}

// ------------------------------------------- El trato de un día suelto --

/** «lleves a Marta a Hípica el martes 22 de septiembre», conjugado para
 *  quien lee. `persona` es 2 (tú) o 3 (él o ella). */
function queHacer(trato, ctx, persona) {
  const evento = ctx.vista.datos.eventos.find((e) => e.id === trato.evento_id);
  const titulo = evento ? ctx.vista.caraDe(evento).titulo : 'la actividad';
  const quienes = evento ? ctx.vista.protagonistas(evento).map((id) => ctx.vista.nombre(id)) : [];
  const verbo = trato.campo === 'recoge'
    ? (persona === 2 ? 'recojas' : 'recoja')
    : (persona === 2 ? 'lleves' : 'lleve');
  const cuando = `el ${formatearFechaLarga(parsearMomento(trato.fecha))}`;
  return `${verbo}${quienes.length ? ` a ${quienes.join(' y ')}` : ''} a ${titulo} ${cuando}`;
}

/**
 * Qué se está pidiendo, contado desde el lado de quien lee, como
 * `textoDePropuesta` para Lío: en cuanto uno de los dos es quien mira, el
 * verbo cambia de persona.
 */
export function textoDeTratoDia(trato, ctx) {
  const yo = ctx.vista.yo.id;
  const nombre = (id) => ctx.vista.nombre(id);
  if (trato.nuevo_otro) {
    // Que lo haga alguien que no es de casa (C4): se le propone a quien lo tenía.
    const verbo = trato.campo === 'recoge' ? 'recoja' : 'lleve';
    const que = queHacer(trato, ctx, 3).replace(/^\S+\s*/, '');
    if (trato.proponente_id === yo) return `Propones a ${nombre(trato.destinatario_id)} que ${trato.nuevo_otro} ${verbo} ${que}.`;
    if (trato.destinatario_id === yo) return `${nombre(trato.proponente_id)} propone que ${trato.nuevo_otro} ${verbo} ${que}, que te tocaba a ti.`;
    return `${nombre(trato.proponente_id)} propone que ${trato.nuevo_otro} ${verbo} ${que}.`;
  }
  if (!trato.nuevo_id) {
    // Se propone que ese día no lo haga nadie: se le pide a quien lo tenía.
    if (trato.proponente_id === yo) return `Propones a ${nombre(trato.destinatario_id)} que nadie ${queHacer(trato, ctx, 3)}.`;
    if (trato.destinatario_id === yo) return `${nombre(trato.proponente_id)} propone que nadie ${queHacer(trato, ctx, 3)}, que te tocaba a ti.`;
    return `${nombre(trato.proponente_id)} propone que nadie ${queHacer(trato, ctx, 3)}.`;
  }
  if (trato.proponente_id === yo) return `Le pides a ${nombre(trato.destinatario_id)} que ${queHacer(trato, ctx, 3)}.`;
  if (trato.destinatario_id === yo) return `${nombre(trato.proponente_id)} te pide que ${queHacer(trato, ctx, 2)}.`;
  return `${nombre(trato.proponente_id)} le pide a ${nombre(trato.destinatario_id)} que ${queHacer(trato, ctx, 3)}.`;
}

/** La fila del día que resulta de aceptar: el campo del trato con su nuevo
 *  valor y el otro como estaba. */
export function escribirDiaDeTrato(trato, ctx) {
  const datos = ctx.vista.datos;
  const evento = datos.eventos.find((e) => e.id === trato.evento_id);
  const reparto = evento ? repartoDelDia(datos, evento, parsearMomento(trato.fecha)) : { lleva: null, recoge: null };
  const nuevo = trato.nuevo_id || (trato.nuevo_otro ? comoOtro(trato.nuevo_otro) : null);
  return guardar('evento_dia', idDiaDeEvento(trato.evento_id, trato.fecha), {
    evento_id: trato.evento_id, fecha: trato.fecha, cancelado: 0, autor_id: ctx.vista.yo.id, activo: 1,
    ...columnasDeQuien('lleva', trato.campo === 'lleva' ? nuevo : reparto.lleva),
    ...columnasDeQuien('recoge', trato.campo === 'recoge' ? nuevo : reparto.recoge),
  });
}

/**
 * La propuesta sobre un día, con sus verbos: retirarla si es mía, contestarla
 * si es para mí. Misma forma que `bloqueDePropuesta`, sin caja.
 */
export function bloqueDePropuestaDeDia(trato, ctx, { alTerminar = null } = {}) {
  const yo = ctx.vista.yo.id;
  const terminar = () => { if (alTerminar) alTerminar(); else { cerrarHoja(); ctx.refrescar(); } };
  const bloque = el('div', { class: 'lio-propuesta' }, [
    el('p', { texto: textoDeTratoDia(trato, ctx) }),
  ]);

  if (trato.proponente_id === yo) {
    bloque.append(el('div', { class: 'acciones' }, [
      el('button', {
        class: 'boton crecer', type: 'button',
        onclick: async () => {
          await retirarTratoDeDia(trato);
          avisar('Retirado: ese día se queda como estaba');
          terminar();
        },
      }, ['Retirar lo que pedí']),
    ]));
    return bloque;
  }

  if (trato.destinatario_id !== yo) return bloque;

  bloque.append(el('div', { class: 'acciones' }, [
    el('button', {
      class: 'boton crecer', type: 'button',
      onclick: async () => {
        await resolverTratoDeDia(trato, true, (t) => escribirDiaDeTrato(t, ctx));
        avisar('Hecho: queda apuntado');
        terminar();
      },
    }, ['Acepto']),
    el('button', {
      class: 'boton', type: 'button',
      onclick: async () => {
        await resolverTratoDeDia(trato, false);
        avisar('Se queda como estaba');
        terminar();
      },
    }, ['No puedo']),
  ]));
  return bloque;
}

/** Lo propio de una escapada en su hoja: el sitio, que se abre, y Lío. */
function bloqueDeEscapada(evento, ctx) {
  const extra = evento.extra || {};
  const lugar = extra.lugar_id ? (ctx.vista.datos.lugares || []).find((l) => l.id === extra.lugar_id) : null;
  const lineas = [];
  if (extra.vispera) lineas.push(el('p', { class: 'pista', texto: `Se sale la víspera, el ${formatearFechaLarga(parsearMomento(evento.inicio))}.` }));
  if (extra.lio === 'viene') lineas.push(el('p', { class: 'pista', texto: '🐾 Lío viene.' }));
  if (extra.lio === 'se_queda') {
    lineas.push(el('p', { class: 'pista', texto: `🐾 Lío se queda${extra.lio_con ? ` con ${ctx.vista.nombre(extra.lio_con)}` : ', y sus turnos quedan sin nadie'}.` }));
  }
  if (lugar) {
    lineas.push(el('button', {
      class: 'enlace-discreto', type: 'button',
      onclick: () => { cerrarHoja(); irALugar(lugar.id, ctx); },
    }, [`Ver el sitio: ${lugar.nombre} ›`]));
  }
  return lineas.length ? el('div', { class: 'grupo' }, lineas) : el('div', { hidden: true });
}

/**
 * La vuelta de un vuelo, escrita a mano cuando no hay vuelo de vuelta que
 * trazar: quien vuelve en tren no tiene otro vuelo, y sin esto los días de
 * fuera no se sabrían nunca. Solo aparece en un vuelo sin vuelta emparejada.
 */
function bloqueDeVuelta(evento, ctx) {
  const viaje = viajeDelVuelo(ctx.vista.datos, evento.id);
  if (!viaje || viaje.vuelta || viaje.ida.id !== evento.id) return el('div', { hidden: true });

  const vuelta = selectorDeFecha({
    valor: evento.extra?.vuelta || '',
    min: iso(viaje.desde),
    vacio: 'Sin vuelta escrita',
    alCambiar: async (valor) => {
      await guardar('evento', evento.id, { extra: { ...(evento.extra || {}), vuelta: valor || null } });
      avisar(valor ? 'Vuelta apuntada' : 'Vuelta quitada');
      ctx.refrescar();
    },
  });
  return el('div', { class: 'grupo' }, [
    campo('Vuelve el', vuelta.nodo, 'No hay vuelo de vuelta en el calendario. Si se vuelve de otra manera, ponlo aquí y la agenda dirá hasta cuándo está fuera.'),
  ]);
}

/** La hoja de un santo: la fecha y de dónde sale. */
function abrirSanto(evento, ctx, aparicion) {
  const persona = ctx.vista.persona(evento.persona_origen_id);
  const dia = aparicion ? aparicion.dia : parsearMomento(evento.inicio);
  abrirHoja(`Santo ${persona ? `de ${persona.nombre}` : ''}`.trim(), (cuerpo) => {
    cuerpo.append(el('div', { class: 'tarjeta-fila' }, [
      el('span', { style: 'font-size:26px', texto: '✨' }),
      el('div', {}, [
        el('p', { texto: formatearFechaLarga(dia) }),
        el('p', { class: 'pista', texto: 'Sale de la ficha de la persona. Para corregirlo, cambia allí el día de su santo.' }),
      ]),
    ]));
  }, [
    persona ? botonIcono('informacion', {
      etiqueta: `Ver la ficha de ${persona.nombre}`, tono: 'discreto',
      onclick: () => abrirFicha(persona.id, ctx),
    }) : null,
  ]);
}

/** La hoja de una ausencia: entre qué días, y a quién le pasan sus turnos. */
/**
 * La hoja de un festivo: qué es, de dónde sale y qué recurrentes deja sin día.
 * Uno apuntado a mano se borra desde aquí; uno oficial no se toca, y la hoja
 * de Festivos —el lugar, los añadidos— queda a un toque
 * (specs/propuesta-festivos.html).
 */
function abrirFestivo(evento, ctx, aparicion = null) {
  const datos = ctx.vista.datos;
  const dia = aparicion ? aparicion.dia : parsearMomento(evento.inicio);
  const manual = evento.plugin_id === 'festivo';
  const afecta = manual ? ctx.vista.protagonistas(evento).map((id) => ctx.vista.persona(id)?.apodo || ctx.vista.nombre(id)) : [];
  const deDonde = manual
    ? `Añadido a mano · ${afecta.length ? `para ${afecta.join(', ')}` : 'para toda la casa'}`
    : `${evento.extra?.ambito === datos.festivos?.lugar ? `Local de ${datos.festivos?.nombre || ''}` : 'Oficial en Cataluña'}`
      + (evento.extra?.de === 'regla' ? ' · previsto, todavía sin publicar' : '');
  const sinDia = instanciasEn(datos, dia, dia, { conCanceladas: true })
    .filter((i) => i.cancelada && i.festivo)
    .map((i) => ctx.vista.caraDe(i.evento).titulo);

  abrirHoja(evento.titulo, (cuerpo) => {
    cuerpo.append(
      el('p', { texto: formatearFechaLarga(dia) }),
      el('p', { class: 'pista', texto: deDonde }),
    );
    if (sinDia.length) {
      cuerpo.append(el('p', { class: 'pista', texto: `Ese día no hay: ${sinDia.join(', ')}. Cada una se devuelve desde su día con «Sí hay».` }));
    }
    const acciones = [
      el('button', { class: 'boton crecer', type: 'button', onclick: () => abrirHojaDePlugin('festivos', ctx) }, ['Ver los festivos']),
    ];
    if (manual) {
      acciones.push(el('button', {
        class: 'boton', 'data-tono': 'peligro', type: 'button',
        onclick: async () => {
          await retirar('evento', evento.id);
          cerrarHoja();
          avisar('Festivo quitado');
          ctx.refrescar();
        },
      }, ['Quitar']));
    }
    cuerpo.append(el('div', { class: 'acciones' }, acciones));
  });
}

function abrirAusencia(evento, ctx) {
  const extra = evento.extra || {};
  const ausencia = (ctx.vista.datos.ausencias || []).find((a) => a.id === extra.ausencia);
  const persona = ausencia ? ctx.vista.persona(ausencia.persona_id) : null;
  abrirHoja(evento.titulo, (cuerpo) => {
    const desde = parsearMomento(evento.inicio);
    const hasta = evento.fin ? parsearMomento(evento.fin) : desde;
    cuerpo.append(el('div', { class: 'tarjeta-fila' }, [
      el('span', { style: 'font-size:26px', texto: '🧳' }),
      el('div', {}, [
        el('p', { texto: iso(desde) === iso(hasta) ? formatearFechaLarga(desde) : `${formatearFechaLarga(desde)} – ${formatearFechaLarga(hasta)}` }),
        el('p', {
          class: 'pista',
          texto: [
            extra.motivo || null,
            `🐾 sus turnos: ${extra.cubre_id ? ctx.vista.nombre(extra.cubre_id) : 'nadie'}`,
          ].filter(Boolean).join(' · '),
        }),
      ]),
    ]));
    cuerpo.append(el('p', { class: 'pista', texto: 'Se escribe en la ficha de la persona, en Gente, y Lío pasa sus turnos a quien cubra.' }));
    if (ausencia) {
      cuerpo.append(el('div', { class: 'acciones' }, [
        el('button', {
          class: 'boton', 'data-tono': 'peligro', type: 'button',
          onclick: async () => {
            await retirar('ausencia', ausencia.id);
            cerrarHoja();
            avisar('Ausencia quitada');
            ctx.refrescar();
          },
        }, ['Quitar la ausencia']),
      ]));
    }
  }, [
    persona ? botonIcono('informacion', {
      etiqueta: `Ver la ficha de ${persona.nombre}`, tono: 'discreto',
      onclick: () => abrirFicha(persona.id, ctx),
    }) : null,
  ]);
}

/** Los días de fuera de un viaje: adónde, hasta cuándo, y el vuelo del que sale. */
function abrirFuera(evento, ctx) {
  const extra = evento.extra || {};
  abrirHoja(evento.titulo, (cuerpo) => {
    cuerpo.append(el('div', { class: 'tarjeta-fila' }, [
      el('span', { style: 'font-size:26px', texto: '✈️' }),
      el('div', {}, [
        el('p', { texto: extra.destino ? `En ${extra.destino}` : 'De viaje' }),
        el('p', { class: 'pista', texto: extra.hasta ? `Hasta el ${formatearFechaLarga(parsearMomento(extra.hasta))}.` : '' }),
      ]),
    ]));
    if (extra.viaje) {
      cuerpo.append(el('button', {
        class: 'enlace-discreto', type: 'button',
        onclick: () => abrirDetalleEvento(extra.viaje, ctx),
      }, ['Ver el vuelo de ida ›']));
    }
  });
}

/**
 * El bloque de regalos no es contenido único: se compone para cada observador.
 * Sobre el evento propio se muestra el aviso, **siempre** y con independencia de
 * que haya o no contenido: si apareciera solo cuando hay regalos, su ausencia a
 * mediados de diciembre resultaría tan informativa como su presencia.
 */
/**
 * Las notas de un evento. Un vuelo importado de Flighty se muestra como una
 * tarjeta de embarque —origen y destino con su código de aeropuerto, la ciudad
 * y la hora, y la duración en medio—, más un botón para abrirlo en Flighty. El
 * huso solo se pega a la hora si cambia entre salida y llegada, que es cuando
 * dice algo. Si las notas no tienen forma de vuelo, van tal cual, pero con sus
 * enlaces ya clicables.
 *
 * Es presentación, no dato: el contenido se corrige en el calendario de origen
 * (`specs/calendario-viajes.md` §9); esto solo lo lee. `presentarVuelo` vive en
 * `modelo.js`, junto al título en ciudades que usa `caraDe`.
 */
function bloqueDeNotas(evento) {
  const vuelo = presentarVuelo(evento);
  if (!vuelo) return el('p', {}, enlazar(evento.notas));

  const cambiaHuso = vuelo.husoSalida && vuelo.husoLlegada && vuelo.husoSalida !== vuelo.husoLlegada;
  const conHuso = (hora, huso) => (cambiaHuso && huso ? `${hora} ${huso}` : hora);

  // El código y no la ciudad: el título ya dice «París → Barcelona», y
  // repetirlo aquí sería decir dos veces lo mismo en cuatro centímetros. La
  // ciudad solo sale cuando no hay código, para que el lado no quede mudo.
  const polo = (codigo, ciudad, hora, huso, lado) => el('div', { class: lado ? `polo ${lado}` : 'polo' }, [
    codigo
      ? el('span', { class: 'code', texto: codigo })
      : (ciudad ? el('span', { class: 'code sin-codigo', texto: ciudad }) : null),
    el('span', { class: 'time', texto: conHuso(hora, huso) }),
  ].filter(Boolean));

  const tramo = el('div', { class: 'tramo' }, [
    vuelo.duracion ? el('span', { class: 'dur', texto: vuelo.duracion }) : null,
    el('span', { class: 'via' }),
  ].filter(Boolean));

  const embarque = el('div', { class: 'embarque' }, [
    polo(vuelo.codigoOrigen, vuelo.origen, vuelo.salida, vuelo.husoSalida),
    tramo,
    polo(vuelo.codigoDestino, vuelo.destino, vuelo.llegada, vuelo.husoLlegada, 'der'),
  ]);

  const filas = [embarque];
  if (vuelo.enlaceFlighty) {
    // Enlace y no botón: abrir el vuelo en su aplicación es una salida lateral,
    // no el verbo de esta pantalla. Un botón la anunciaría como si lo fuera.
    filas.push(el('a', { class: 'enlace-discreto', href: vuelo.enlaceFlighty }, ['Abrir en Flighty']));
  }
  return el('div', { class: 'grupo' }, filas);
}

function bloqueDeRegalos(evento, ctx) {
  if (!ctx.vista.llevaRegalos(evento)) return el('div', { hidden: true });

  if (ctx.vista.esMio(evento)) {
    return el('div', { class: 'sello' }, [
      el('strong', { texto: 'Por aquí no se mira' }),
      el('span', { texto: 'Vuelve otro día.' }),
    ]);
  }

  // Un cumpleaños no es una fila de `evento`, así que su ocasión no lo apunta:
  // la busca por fecha y participante quien sabe hacerlo.
  const ocasion = ocasionDeEvento(evento, ctx);
  const regalos = ocasion ? ctx.vista.regalosDe(ocasion.id) : [];

  return el('div', { class: 'grupo' }, [
    el('p', { class: 'grupo-titulo', texto: 'Regalos' }),
    ...regalos.map((regalo) => tarjetaDeRegalo(regalo, ctx)),
    regalos.length ? null : el('p', { class: 'vacio', texto: 'Todavía no hay ninguno.' }),
    el('button', {
      class: 'boton', 'data-tono': 'discreto', type: 'button',
      onclick: () => abrirSelectorDeRegalo(ctx, { evento }),
    }, ['Asociar un regalo']),
  ]);
}

function tarjetaDeRegalo(regalo, ctx) {
  const idea = regalo.idea_id ? ctx.vista.idea(regalo.idea_id) : null;
  return el('button', {
    class: 'tarjeta', type: 'button',
    onclick: () => abrirDetalleRegalo(regalo.id, ctx),
  }, [
    el('div', { class: 'tarjeta-fila' }, [
      el('h3', { texto: idea?.titulo || 'Regalo' }),
      // El mismo texto de estado que la pestaña de Regalos, no el valor crudo de
      // la columna: el mismo regalo no puede decir «pendiente» aquí y «por
      // comprar» allí. Y el pie con su mismo vocabulario, que es el que quedó
      // tras retirar el de «llevar» (specs/ux.md §6.2).
      el('span', { class: 'etiqueta empujar', 'data-tono': 'regalo', texto: textoDeEstado(regalo).toLowerCase() }),
    ]),
    el('p', {
      texto: `Para ${ctx.vista.nombre(regalo.destinatario_principal_id)}` +
        (regalo.responsable_id ? ` · se encarga ${ctx.vista.nombre(regalo.responsable_id)}` : ' · sin encargado'),
    }),
  ]);
}

// --------------------------------------------------------- Crear y editar --

/**
 * La creación tiene dos niveles. La hoja rápida pide título y día, y con eso
 * guarda; el resto de campos aparece solo si se piden (specs/ux.md §10.1).
 *
 * No hay campo de emoji: lo propone el tipo, y quien quiera otro empieza el
 * título por él. Una rejilla de emojis dentro del formulario era un paso más
 * para decir lo mismo que ya se puede escribir en el título.
 */
export function abrirFormularioEvento(ctx, { id = null, fecha = null, hora: horaPedida = null, tipo: tipoPedido = null } = {}) {
  const existente = id ? ctx.vista.evento(id) : null;
  const inicio = existente ? parsearMomento(existente.inicio) : (fecha || hoy());

  const borrador = {
    titulo: existente?.titulo || '',
    dia: iso(inicio),
    // Al crear desde un hueco del día, la hora del hueco tocado.
    hora: existente && !existente.jornada_completa ? `${String(inicio.getHours()).padStart(2, '0')}:${String(inicio.getMinutes()).padStart(2, '0')}` : (horaPedida || ''),
    // El último día, inclusive, que es lo que significa «hasta» cuando lo dice
    // una persona. Vacío es un evento de un día, que es el caso normal.
    hasta: existente?.fin ? iso(parsearMomento(existente.fin)) : '',
    tipo_id: existente?.tipo_id || tipoPedido || 'otro',
    ubicacion: existente?.ubicacion || '',
    notas: existente?.notas || '',
    repeticion: existente?.repeticion || 'ninguna',
    protagonistas: existente ? ctx.vista.protagonistas(existente) : [],
    asistentes: existente
      ? ctx.vista.participantes(existente).filter((p) => !ctx.vista.protagonistas(existente).includes(p))
      : [],
    // La categoría no se edita desde aquí —el formulario ya no la ofrece—, pero
    // se arrastra: si el evento venía reservado, guardarlo desde esta pantalla
    // no puede destaparlo sin que nadie lo haya pedido.
    categoria_id: existente?.categoria_id || null,
    lleva_regalos: existente?.lleva_regalos ?? null,
  };

  // Borrar solo existe sobre un evento que ya existe, y aquí, que es la
  // pantalla donde se cambian sus datos. En el detalle no pinta nada: allí se
  // mira, y un botón de borrar entre lo que se mira solo puede ir a peor.
  const borrarEvento = existente ? botonIcono('borrar', {
    etiqueta: 'Borrar el evento', tono: 'peligro',
    onclick: async () => {
      await retirar('evento', existente.id);
      toque('media');
      cerrarHoja();
      avisar('Evento borrado');
      ctx.refrescar();
    },
  }) : null;

  const deComida = borrador.tipo_id === TIPO_COMIDA;
  abrirHoja(existente ? 'Editar evento' : (deComida ? 'Nueva comida o cena' : 'Nuevo evento'), (cuerpo) => {
    const titulo = entrada({ value: borrador.titulo });
    enfocarAlAbrir(titulo);

    // El calendario propio y no el del sistema: la rueda de iOS tapa media
    // pantalla y no enseña dónde cae el sábado (`ui.js`, `selectorDeFecha`).
    // «Hasta» va aquí y no detrás de «Más opciones»: es la otra mitad del
    // cuándo, y escondido no lo encuentra quien no sepa ya que existe. Vacío no
    // pregunta nada, que es lo que tiene que pasar el 90 % de las veces.
    const hasta = selectorDeFecha({ valor: borrador.hasta, min: borrador.dia, vacio: 'Sin fin, es de un día' });
    const dia = selectorDeFecha({
      valor: borrador.dia,
      alCambiar: (valor) => {
        hasta.min = valor;
        // La hora propuesta era para hoy: en otro día no se sostiene.
        if (horaPropuesta && hora.valor === horaPropuesta && valor !== iso(hoy())) hora.valor = '';
        // Un «hasta» que se queda por detrás del día ya no dice nada: se cae
        // solo en vez de esperar a que el guardado lo reproche.
        if (hasta.valor && hasta.valor < valor) hasta.valor = '';
      },
    });

    // La hora va con el cuándo, arriba: es lo esencial de un evento y no una
    // opción más (A1). Y para hoy se propone la siguiente en punto, que es lo
    // que casi siempre se está apuntando (B1); otro día, ninguna.
    const horaPropuesta = !existente && !borrador.hora && borrador.dia === iso(hoy())
      ? siguienteEnPunto() : '';
    const hora = selectorDeHora({ valor: borrador.hora || horaPropuesta, vacio: 'Todo el día' });

    cuerpo.append(
      campo('Qué', titulo),
      campo('Cuándo', dia.nodo),
      campo('A qué hora', hora.nodo, 'Sin hora, dura todo el día.'),
      campo('Hasta', hasta.nodo, 'Con fecha, el evento sale en la agenda todos los días que dura.'),
    );

    const mas = masOpciones('qué es, de quién, quién va, dónde, si se repite', { abierto: Boolean(existente) });
    const avanzado = mas.cuerpo;
    cuerpo.append(mas.boton, avanzado);

    // El tipo va después de la fecha: quien crea un evento tiene en la cabeza el
    // qué y el cuándo, no la taxonomía (specs/ux.md §10.1). Y son pastillas y
    // no un desplegable: solo los tipos que la casa tiene marcados en la hoja
    // de Puntuales, que con cuatro se eligen de un toque sin abrir la rueda de
    // iOS (`specs/propuesta-plugins-hojas.html`, I1).
    let tipoElegido = borrador.tipo_id;
    const tipo = el('div', { class: 'opciones', role: 'group', 'aria-label': 'Qué es' });
    const pintarTipos = () => {
      vaciar(tipo);
      ensenarComensales();
      for (const t of tiposVisibles(ctx, tipoElegido)) {
        tipo.append(el('button', {
          class: 'opcion', type: 'button',
          'aria-pressed': t.id === tipoElegido ? 'true' : 'false',
          onclick: () => { tipoElegido = t.id; pintarTipos(); },
        }, [`${t.emoji} ${t.nombre}`]));
      }
    };
    // Cuántos son, solo cuando es una comida con invitados. Va
    // justo debajo del tipo, que es quien lo pide.
    const comensales = entrada({ value: comensalesDe(existente) || '', inputmode: 'numeric' });
    const campoComensales = campo('Comensales', comensales, 'Cuántos sois; las cantidades de la compra salen de aquí.');
    const ensenarComensales = () => { campoComensales.hidden = tipoElegido !== TIPO_COMIDA; };
    pintarTipos();
    // Si ya se entra en una comida, cuántos sois es de lo esencial y sube.
    if (deComida) mas.boton.before(campoComensales);
    const lugar = entrada({ value: borrador.ubicacion });
    const notas = el('textarea', {});
    notas.value = borrador.notas;
    const repite = seleccion(REPETICIONES.map((r) => ({ valor: r.valor, texto: r.texto })), borrador.repeticion);

    avanzado.append(
      campo('Qué es', tipo, 'El tipo elige el emoji y propone si el evento lleva regalos. Para otro emoji, empieza el título con él.'),
      ...(deComida ? [] : [campoComensales]),
      campoDeGente(ctx, {
        etiqueta: 'De quién es',
        pista: 'Determina a quién se le ocultan los regalos de este evento y qué ideas se proponen al asociarlos.',
        elegidos: borrador.protagonistas,
        alCambiar: (ids) => { borrador.protagonistas = ids; },
        memoria: 'evento',
      }),
      campoDeGente(ctx, {
        etiqueta: 'Quién más va',
        pista: 'Solo informativo.',
        elegidos: borrador.asistentes,
        alCambiar: (ids) => { borrador.asistentes = ids; },
        memoria: 'evento',
      }),
      campo('Dónde', lugar),
      campo('Se repite', repite),
      campo('Notas', notas),
    );

    cuerpo.append(el('div', { class: 'acciones' }, [
      el('button', {
        class: 'boton crecer', type: 'button',
        onclick: async () => {
          if (!titulo.value.trim()) { avisar('Ponle un título'); titulo.focus(); return; }
          if (!dia.valor) { avisar('Falta el día'); return; }
          if (hasta.valor && hasta.valor < dia.valor) {
            avisar('«Hasta» no puede ir antes del día');
            return;
          }
          const cuantos = Number(comensales.value.trim() || 0);
          if (tipoElegido === TIPO_COMIDA && (!Number.isInteger(cuantos) || cuantos < 0 || cuantos > 200)) {
            avisar('Los comensales son un número');
            comensales.focus();
            return;
          }
          // Un «hasta» igual al día es un evento de un día escrito de dos
          // maneras: se guarda como lo que es, sin fin, para que la agenda no
          // tenga que distinguir dos formas del mismo caso.
          const finEscrito = hasta.valor && hasta.valor > dia.valor ? hasta.valor : null;
          const jornadaCompleta = !hora.valor;
          const momento = parsearMomento(jornadaCompleta ? dia.valor : `${dia.valor}T${hora.valor}:00`);
          const campos = {
            titulo: titulo.value.trim(),
            tipo_id: tipoElegido,
            inicio: jornadaCompleta ? dia.valor : isoConHora(momento),
            // El fin lleva la misma hora que el inicio: para el reparto por días
            // solo cuenta su fecha, y con la hora puesta la duración que guarda
            // el evento es la de verdad y no una de madrugada.
            fin: finEscrito
              ? (jornadaCompleta ? finEscrito : `${finEscrito}T${hora.valor}:00`)
              : null,
            jornada_completa: jornadaCompleta ? 1 : 0,
            ubicacion: lugar.value.trim(),
            notas: notas.value.trim(),
            repeticion: repite.value,
            ...(tipoElegido === TIPO_COMIDA ? { extra: { ...(existente?.extra || {}), comensales: cuantos || null } } : {}),
            categoria_id: borrador.categoria_id,
            origen: 'manual',
            autor_id: ctx.vista.yo.id,
            activo: 1,
            participantes: [
              ...borrador.protagonistas.map((persona_id) => ({ persona_id, rol: 'protagonista' })),
              ...borrador.asistentes
                .filter((persona_id) => !borrador.protagonistas.includes(persona_id))
                .map((persona_id) => ({ persona_id, rol: 'asistente' })),
            ],
          };
          const id = existente ? existente.id : nuevoId();
          await guardar('evento', id, campos);
          recordarElegidos('evento', [...borrador.protagonistas, ...borrador.asistentes]);
          toque('media');
          cerrarHoja();
          avisar(existente ? 'Evento actualizado' : 'Evento creado');
          ctx.refrescar();
          // Lo siguiente que se hace con una comida nueva es su menú.
          if (!existente && tipoElegido === TIPO_COMIDA) abrirDetalleEvento(id, ctx);
        },
      }, [existente ? 'Guardar' : 'Crear']),
      el('button', { class: 'boton', 'data-tono': 'discreto', type: 'button', onclick: cerrarHoja }, ['Cancelar']),
    ]));
  }, [borrarEvento]);
}

/** La siguiente hora en punto, o ninguna pasadas las once de la noche. */
function siguienteEnPunto() {
  const siguiente = new Date().getHours() + 1;
  return siguiente > 23 ? '' : `${String(siguiente).padStart(2, '0')}:00`;
}

export const anclaActual = () => ancla;
