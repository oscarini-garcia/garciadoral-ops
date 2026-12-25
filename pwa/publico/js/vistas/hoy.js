/**
 * Hoy: la pantalla con la que abre la aplicación.
 *
 * Es la síntesis que `specs/ux.md` §11 dejaba apuntada entre la opción B y la
 * D: la pantalla compuesta pasa a ser el inicio y la semana queda justo detrás,
 * en la pestaña siguiente, sin renunciar a su marco fijo. Compone a quién
 * saluda, la frase del día, lo de Lío y qué hay para hoy, y deja el sitio hecho
 * para los bloques estacionales, que son los que le darán forma en diciembre.
 * Está en `specs/ux.md` §6.5.
 *
 * **El saludo ocupa la línea del título**, igual que en la agenda la ocupa el
 * periodo. Escribir «Hoy» arriba y saludar debajo diría dos veces lo mismo
 * gastando dos líneas, y la de arriba ya está puesta.
 *
 * **La versión va abajo del todo y a la derecha**, que es donde no estorba a lo
 * que se viene a leer. Es a la vez el dato y el verbo: se toca y busca si hay
 * una nueva, contando por dónde va en la misma línea. Un botón aparte diciendo
 * «Buscar actualización» pediría sitio en la pantalla de inicio para algo que
 * se hace tres veces al año; el mismo texto, tocable, no pide ninguno.
 */

import { el, vaciar, avisar } from '../ui.js';
import { abrirPantalla } from '../pantallas.js';
import { formatearFechaLarga, hoy, horaDe, instanciasEn, iso, repartirPorDia, sumarDias } from '../semana.js';
import { comprobarActualizacion, esNativo, toque, versionInstalada } from '../native.js';
import { escribirLaChispa, escribirLoDeLio, estado, guardar } from '../sincronizacion.js';
import { frasesGuardadas, guardarFrases } from '../almacen.js';
import { VERSION_APP } from '../version.js';
import {
  abrirDetalleEvento, abrirFormularioEvento, bloqueDePropuesta, bloqueDePropuestaDeDia, escribirDiaDeTrato, monedaDeLio, textoDeLinea, textoDePropuesta, textoDeTratoDia,
} from './semana.js';
import { hayLio, resolverPropuesta, tratosParaMi, turnosDe } from '../lio.js';
import { aplicarLioDeEscapada, escapadasDe } from './plugins.js';
import { irALugar } from './sitios.js';
import { porClase, estaHecho } from '../sitios.js';
import { pluginDeEvento, pluginOculto, tratosDeDiaParaMi, resolverTratoDeDia } from '../plugins.js';
import { cenaDe, escribirNoche, hayCenas, platoDe, platoDeLasNinas } from '../cenas.js';
import { abrirNoche } from './cenas.js';

/** El bundle OTA que está aplicado, si se ha llegado a preguntar. Se guarda
 *  aquí para que volver a la pestaña no vuelva a enseñar la de origen mientras
 *  la consulta viaja. */
let versionEnUso = null;

/**
 * El pie con la versión, que se construye una sola vez y se reutiliza.
 *
 * La pantalla se repinta entera con cada sincronización, y una descarga dura
 * varios segundos: si el pie se rehiciera, el relato se esfumaría a media
 * cuenta y en su sitio aparecería otra vez la versión de antes, como si el
 * toque no hubiera hecho nada. Volver a añadir el mismo nodo lo mueve, no lo
 * duplica.
 */
let pie = null;

/** Lo mismo que el pie, y por lo mismo: la pantalla se repinta con cada
 *  sincronización y la frase no puede desaparecer y volver mientras se pide. */
let chispa = null;
let vozDeLio = null;

export function reiniciarHoy() {
  versionEnUso = null;
  pie = null;
  chispa = null;
  vozDeLio = null;
}

/**
 * El saludo, que es el título de la pantalla.
 *
 * Con el nombre de quien mira, que es el único sitio de la aplicación donde se
 * le llama por él: en todo lo demás uno es «yo» y no hace falta nombrarlo.
 */
export function tituloDeHoy(ctx) {
  const nombre = ctx?.vista?.yo?.nombre;
  const saludo = saludoDeLaHora(new Date().getHours());
  return nombre ? `${saludo}, ${nombre}` : saludo;
}

/**
 * Qué decir de la sincronización, o `null` si no hay nada que decir.
 *
 * «Sincronizando» no se cuenta: dura un segundo y aparecería y desaparecería
 * sola en cada apertura, que es exactamente el parpadeo que hace que la gente
 * deje de mirar un indicador. Salvo que suba una lista larga: entonces dura, y
 * cerrar la aplicación a mitad la deja a medias.
 */
function avisoDeSincronizacion() {
  const situacion = estado();
  if (situacion.estado === 'sin-conexion') return 'Sin conexión · lo escrito se subirá solo';
  if (situacion.estado === 'error') return 'Sin sincronizar · se reintenta solo';
  if (situacion.estado === 'sincronizando' && situacion.porSubir >= 40) return `Subiendo · quedan ${situacion.porSubir} cambios`;
  return null;
}

/** Y por qué, para el `title` de esa línea: la subcabecera no es sitio para un
 *  mensaje de servidor, pero quien lo busque no tiene por qué abrir Ajustes. */
const motivoDeSincronizacion = () => estado().motivo || null;

/** Las tres franjas de siempre, con la madrugada contada como noche: a las tres
 *  de la mañana nadie da los buenos días. */
function saludoDeLaHora(hora) {
  if (hora >= 6 && hora < 13) return 'Buenos días';
  if (hora >= 13 && hora < 21) return 'Buenas tardes';
  return 'Buenas noches';
}

export function pintarHoy(pantalla, subcabecera, ctx) {
  const dia = hoy();
  vaciar(subcabecera).append(el('p', { class: 'hoy-fecha', texto: formatearFechaLarga(dia) }));
  vaciar(pantalla);
  pantalla.classList.add('pantalla-hoy');
  pantalla.append(cuerpoDelDia(dia, ctx));
}

/**
 * El día entero, para la vista «Día» de la agenda: lo que era la pantalla de
 * Hoy, que dejó la barra y pasó a ser la primera posición del conmutador.
 *
 * Lo que espera respuesta va lo primero; después Lío, el riel del día, la
 * cena y, al pie, la versión. Las bandas que hablan de hoy —peticiones,
 * escapadas, la frase del día— solo salen si el día mirado es hoy: mirando el
 * jueves que viene no hay a quién contestarle ni frase que leer.
 */
export function cuerpoDelDia(dia, ctx) {
  const esHoy = iso(dia) === iso(hoy());
  const cuerpo = el('div', { class: 'cuerpo-dia pantalla-hoy' });

  // Que algo lleve un rato sin subir: antes iba en la subcabecera de Hoy, que
  // en la agenda ocupa el conmutador.
  const aviso = avisoDeSincronizacion();
  if (aviso && esHoy) {
    cuerpo.append(el('p', { class: 'hoy-sync', texto: aviso, title: motivoDeSincronizacion() || null }));
  }

  // El orden pedido: Lío, la cena, el día y, al final, las notas —la frase
  // del día y la voz de Lío—, que se leen después de lo que se consulta.
  const notas = esHoy ? [laChispa(dia, ctx), ...(hayLio(ctx.vista.datos) ? [laVozDeLio(dia, ctx)] : [])] : [];
  const deCasa = [...bloqueDeLio(dia, ctx), ...bloqueDeCenas(dia, ctx)];
  cuerpo.append(...[
    ...(esHoy ? bandaDePeticiones(ctx) : []),
    ...(esHoy ? bandaDeEscapadas(dia, ctx) : []),
    deCasa.length ? el('div', { class: 'acordeon-lista hoy-casa' }, deCasa) : null,
    bloqueDelDia(dia, ctx),
    notas.length ? el('div', { class: 'hoy-notas' }, notas) : null,
  ].filter(Boolean));
  return cuerpo;
}

/** El saludo cuando se mira hoy; el día escrito cuando se mira otro. Es el
 *  título de la agenda en la vista «Día». */
export function tituloDelDia(dia) {
  const texto = formatearFechaLarga(dia);
  const largo = texto.charAt(0).toUpperCase() + texto.slice(1);
  // Con las dos flechas al lado, «Miércoles 30 de Septiembre» no cabe: el
  // mes se abrevia y pierde el «de» antes que recortar la fecha
  // («Domingo 4 Oct»).
  if (largo.length <= 23) return largo;
  return largo.replace(/ de (\p{L})(\p{L}{2})\p{L}*$/u, (_, a, b) => ` ${a}${b}`);
}

// ------------------------------------------------------- Las escapadas --

/**
 * Lo que una escapada le pone a Hoy antes de irse
 * (`specs/propuesta-plugins-hojas.html`, N2 y O2).
 *
 * **La víspera**, la banda con el recuento de la lista de Llevar del sitio
 * —«faltan 3 de 7»— y la lista a un toque: Llevar existe para mirarse de pie
 * antes de salir, y Hoy es la pantalla que se mira antes de salir.
 *
 * **Dos días antes**, la pregunta que se hace en voz alta el jueves: «¿Lío
 * viene?». Contestada, desaparece; «se queda con Ana» escribe una ausencia
 * de cada uno de los que van, con Ana cubriendo. Solo para quien es de casa y
 * mientras la escapada no lo tenga decidido.
 */
function bandaDeEscapadas(dia, ctx) {
  if (pluginOculto('finde')) return [];
  const hoyIso = iso(dia);
  const bandas = [];

  for (const escapada of escapadasDe(ctx)) {
    const salida = soloFechaDe(escapada.inicio);
    if (!salida) continue;
    const vispera = iso(sumarDias(salida, -1));
    const salidaIso = iso(salida);
    const extra = escapada.extra || {};
    const titulo = ctx.vista.caraDe(escapada).titulo;
    const emoji = ctx.vista.caraDe(escapada).emoji;

    // La banda va la víspera de salir y el propio día de salir: con «salimos
    // la víspera» el evento arranca ya en esa víspera, y lo que se prepara se
    // prepara ese mismo día, antes de coger el coche.
    const cuando = hoyIso === vispera ? 'Mañana' : hoyIso === salidaIso ? 'Hoy' : null;
    if (cuando) {
      const lugar = extra.lugar_id ? (ctx.vista.datos.lugares || []).find((l) => l.id === extra.lugar_id) : null;
      const llevar = lugar ? (porClase(ctx.vista.datos, lugar.id).find((g) => g.clase.id === 'llevar')?.apuntes || []) : [];
      const faltan = llevar.filter((a) => !estaHecho(a)).length;
      const recuento = lugar
        ? (llevar.length ? `Llevar: ${faltan ? `faltan ${faltan} de ${llevar.length}` : 'todo metido'} ›` : 'Ver el sitio ›')
        : null;
      bandas.push(el('button', {
        class: 'hoy-escapada', type: 'button',
        onclick: () => { toque(); if (lugar) irALugar(lugar.id, ctx); else abrirDetalleEvento(escapada.id, ctx); },
      }, [
        el('span', { class: 'hoy-escapada-titulo', texto: `${emoji} ${cuando}, ${titulo.toLowerCase().startsWith('la ') || titulo.toLowerCase().startsWith('el ') ? titulo.toLowerCase() : titulo}` }),
        recuento ? el('span', { class: 'hoy-escapada-pie', texto: recuento }) : null,
      ]));
    }

    const pregunta = hayLio(ctx.vista.datos) && !extra.lio
      && hoyIso >= iso(sumarDias(salida, -2)) && hoyIso <= salidaIso;
    if (pregunta) bandas.push(preguntaDeLio(escapada, ctx));
  }
  return bandas;
}

const soloFechaDe = (texto) => {
  const partes = String(texto || '').match(/^(\d{4})-(\d{2})-(\d{2})/);
  return partes ? new Date(Number(partes[1]), Number(partes[2]) - 1, Number(partes[3])) : null;
};

function preguntaDeLio(escapada, ctx) {
  const extra = escapada.extra || {};
  const van = new Set(ctx.vista.participantes(escapada));
  const seQuedan = ctx.vista.personasDe('familia').filter((p) => p.tiene_cuenta && !van.has(p.id));
  const titulo = ctx.vista.caraDe(escapada).titulo;
  const cuando = formatearFechaLarga(soloFechaDe(extra.primer_dia || escapada.inicio) || new Date());

  const contestar = async (lio, lioCon) => {
    toque();
    const nuevoExtra = { ...extra, lio, lio_con: lioCon || null };
    await guardar('evento', escapada.id, { extra: nuevoExtra });
    await aplicarLioDeEscapada(ctx, { ...escapada, extra: nuevoExtra });
    avisar(lio === 'viene' ? 'Anotado: Lío viene' : `Anotado: Lío se queda${lioCon ? ` con ${ctx.vista.nombre(lioCon)}` : ''}`);
    ctx.refrescar();
  };

  return el('div', { class: 'lio-peticion' }, [
    el('p', { texto: `🐾 El ${cuando} ${van.size === 1 && van.has(ctx.vista.yo.id) ? 'te vas' : 'os vais'} a ${titulo}. ¿Lío viene?` }),
    el('div', { class: 'acciones' }, [
      el('button', { class: 'boton crecer', type: 'button', onclick: () => contestar('viene', null) }, ['Viene']),
      ...seQuedan.map((persona) => el('button', {
        class: 'boton', 'data-tono': 'discreto', type: 'button', onclick: () => contestar('se_queda', persona.id),
      }, [`Se queda con ${persona.nombre}`])),
      seQuedan.length ? null : el('button', {
        class: 'boton', 'data-tono': 'discreto', type: 'button', onclick: () => contestar('se_queda', null),
      }, ['Se queda']),
    ]),
  ]);
}

// ------------------------------------------------------- La frase del día --

/**
 * Dos líneas con guasa sobre el día, escritas por el modelo.
 *
 * Va detrás de las peticiones de Lío y delante de todo lo demás. Detrás, porque
 * una broma por encima de lo único de esta pantalla que espera respuesta es una
 * broma a destiempo; delante de lo demás, porque los días con peticiones son los
 * menos y el resto queda justo bajo el saludo, que es donde se pidió.
 *
 * **Cinco de golpe, de una en una y guardadas en el teléfono.** Lo primero es lo
 * que la hace la frase *del día*: pedida en cada apertura cambiaría al volver de
 * la pestaña de al lado y dejaría de ser nada. Lo segundo es lo que hace que
 * tocarla conteste en el acto: la siguiente ya está aquí, y solo al gastar las
 * cinco se pide otra tanda —diciéndole al modelo cuáles ha escrito ya, para que
 * la segunda no repita a la primera—.
 *
 * Sin frase no hay hueco, ni rótulo, ni mensaje: sin clave de Anthropic puesta
 * esta línea no existe, igual que no existe el botón de la IA al compartir.
 */
function laChispa(dia, ctx) {
  if (!chispa) {
    chispa = construirVoz({
      voz: 'chispa',
      clase: 'hoy-chispa',
      pedirTanda: ({ fecha, dia: cuando, ctx: contexto, frases }) => {
        const { eventos, proximos } = loQueHayAlrededor(cuando, contexto);
        return escribirLaChispa(fecha, eventos, proximos, frases);
      },
    });
  }

  // El contexto se renueva en cada repintado, que es lo que hace que el toque
  // de esta tarde no pida la frase con la instantánea de esta mañana.
  chispa.apuntar(dia, ctx);

  const guardadas = frasesGuardadas('chispa', iso(dia));
  if (guardadas) chispa.poner(guardadas.frases, guardadas.cual);
  else chispa.pedir();

  return chispa.nodo;
}

/** Lo de hoy y lo que viene en la semana, en identificadores: el título, la hora
 *  y el sitio los pone el Worker desde la instantánea filtrada de quien pide. */
function loQueHayAlrededor(dia, ctx) {
  const idsDe = (desde, hasta) => [...new Set(
    instanciasEn(ctx.vista.datos, desde, hasta).map((instancia) => instancia.evento.id),
  )];
  const hoyMismo = idsDe(dia, dia);
  return {
    eventos: hoyMismo,
    proximos: idsDe(sumarDias(dia, 1), sumarDias(dia, 7)).filter((id) => !hoyMismo.includes(id)),
  };
}

function construirVoz({ voz, clase, pedirTanda }) {
  const nodo = el('button', { class: clase, type: 'button', hidden: true });
  let dia = null;
  let ctx = null;
  let frases = [];
  let cual = 0;
  let pidiendo = false;

  const escribir = () => {
    const frase = frases[cual] || '';
    nodo.textContent = frase;
    nodo.hidden = !frase;
    nodo.dataset.estado = 'lista';
    nodo.setAttribute('aria-label', frase ? `${frase}. Tocar para otra.` : '');
    nodo.setAttribute('title', 'Otra frase');
  };

  const poner = (lista, desde = 0) => {
    frases = lista;
    cual = desde;
    escribir();
  };

  const pedir = async () => {
    if (pidiendo || !ctx) return;
    pidiendo = true;
    // Mientras llega no se enseña nada nuevo: lo que hubiera se queda puesto y
    // se apaga un poco. Un «pensando…» ocuparía la línea para no decir nada.
    if (!nodo.hidden) nodo.dataset.estado = 'pidiendo';

    const fecha = iso(dia);
    // Las que ya se han enseñado hoy viajan con la petición: sin ellas, la
    // segunda tanda es la primera otra vez con otras palabras.
    const nuevas = await pedirTanda({ fecha, dia, ctx, frases });
    pidiendo = false;

    // Solo se guarda lo que ha salido. Un día sin clave o sin cobertura no
    // escribe una tanda vacía en el almacén: se vuelve a intentar al abrir, y
    // mientras tanto se queda lo que hubiera.
    if (!nuevas.length) { escribir(); return; }
    guardarFrases(voz, fecha, nuevas, 0);
    poner(nuevas, 0);
  };

  /** Tocar enseña la siguiente de la tanda, y solo al gastarla pide otra. */
  const siguiente = () => {
    if (cual + 1 < frases.length) {
      cual += 1;
      guardarFrases(voz, iso(dia), frases, cual);
      escribir();
      return;
    }
    pedir();
  };

  nodo.onclick = () => { toque(); siguiente(); };

  return {
    nodo,
    poner,
    pedir,
    apuntar: (cuando, contexto) => { dia = cuando; ctx = contexto; },
  };
}

// ---------------------------------------------------------------- Lío --

/**
 * Cuántas peticiones se enseñan de golpe.
 *
 * Con dos, lo excepcional grita cuando toca sin quitarle el sitio a la lista del
 * día; a partir de ahí se cuentan y se abren aparte. Sin tope, una tarde de
 * cambios dejaría «Para hoy» por debajo del pliegue, que es justo lo que se
 * viene a leer.
 */
const TOPE_PETICIONES = 2;

function bandaDePeticiones(ctx) {
  // Las de Lío y las de un día de actividad, juntas y por fecha: para quien
  // tiene que contestar son la misma cosa, alguien esperando.
  const pendientes = porContestar(ctx);
  if (!pendientes.length) return [];

  const banda = el('div', { class: 'lio-banda' });
  for (const peticion of pendientes.slice(0, TOPE_PETICIONES)) {
    banda.append(tarjetaDePeticion(peticion, ctx));
  }

  const restantes = pendientes.length - TOPE_PETICIONES;
  if (restantes > 0) {
    banda.append(el('button', {
      class: 'desbordamiento', type: 'button',
      onclick: () => abrirPorContestar(ctx),
    }, [`y ${restantes} más`]));
  }
  return [banda];
}

const porContestar = (ctx) => [
  ...tratosParaMi(ctx.vista.datos).map((trato) => ({ trato, de: 'lio' })),
  ...tratosDeDiaParaMi(ctx.vista.datos).map((trato) => ({ trato, de: 'dia' })),
].sort((a, b) => a.trato.fecha.localeCompare(b.trato.fecha));

/** Todo lo que espera respuesta. Contestado lo último, la pantalla se va sola. */
function abrirPorContestar(ctx) {
  const pendientes = porContestar(ctx);
  if (!pendientes.length) return;
  abrirPantalla('Por contestar', (cuerpo) => {
    for (const { trato, de } of pendientes) {
      cuerpo.append(de === 'lio' ? bloqueDePropuesta(trato, ctx) : bloqueDePropuestaDeDia(trato, ctx));
    }
  }, [], { clave: 'por-contestar', otraVez: () => abrirPorContestar(ctx) });
}

/** Una petición, con sus dos respuestas escritas enteras y del mismo tamaño. */
function tarjetaDePeticion({ trato, de }, ctx) {
  const responder = async (acepta) => {
    toque();
    if (de === 'lio') await resolverPropuesta(trato, acepta);
    else await resolverTratoDeDia(trato, acepta, (t) => escribirDiaDeTrato(t, ctx));
    avisar(acepta ? 'Contestado' : 'Se queda como estaba');
    ctx.refrescar();
  };
  const correccion = de === 'lio' && trato.clase !== 'cambio';

  return el('div', { class: 'lio-peticion' }, [
    el('p', { texto: de === 'lio' ? textoDePropuesta(trato, ctx) : textoDeTratoDia(trato, ctx) }),
    el('div', { class: 'acciones' }, [
      el('button', { class: 'boton crecer', type: 'button', onclick: () => responder(true) },
        [correccion ? 'Es verdad' : 'Acepto']),
      el('button', { class: 'boton', type: 'button', onclick: () => responder(false) },
        [correccion ? 'No fue así' : 'No puedo']),
    ]),
  ]);
}

/**
 * Los dos turnos de hoy, y el de ayer que se quedó sin marcar.
 *
 * Lo de ayer sube una sola vez, al día siguiente, y con la pregunta puesta
 * —«¿sacaste a Lío?»— en lugar de la afirmación. Arrastrarlo más días convertiría
 * Hoy en una lista de reproches, y afirmar que el perro no salió sería casi
 * siempre falso: lo que faltó fue el gesto en el teléfono.
 *
 * Está en `specs/ux.md` §6.5 y §10.3.
 */
function bloqueDeLio(dia, ctx) {
  if (!hayLio(ctx.vista.datos)) return [];

  // Solo las monedas, como en la agenda: el sol o la luna, las iniciales y el
  // borde que dice cómo va; marcar es tocarlas y contestar en la hoja del
  // turno (specs/propuesta-hoy-como-la-agenda.html, B3). Lo de ayer que quedó
  // sin marcar sube detrás, con su rótulo, una vez.
  const ayer = sumarDias(dia, -1);
  // Solo mirando hoy: mirando mañana, «ayer» sería hoy, que aún está abierto.
  const esHoy = iso(dia) === iso(hoy());
  const rezagados = esHoy ? turnosDe(ctx.vista.datos, ayer).filter((turno) => turno.estado === 'sin-marcar' && !turno.trato) : [];
  const monedas = el('div', { class: 'hoy-lio' }, [
    ...turnosDe(ctx.vista.datos, dia).map((turno) => monedaDeLio(turno, ctx, { nombre: true })),
  ]);

  // Una fila con su nombre a la izquierda, como la de la cena: así se sabe
  // de un vistazo qué son el sol y la luna.
  return [el('div', { class: 'hoy-fila' }, [
    el('span', { class: 'hoy-fila-eti', texto: 'Lío' }),
    monedas,
  ]), rezagados.length ? el('div', { class: 'hoy-fila', 'data-ayer': 'si' }, [
    el('span', { class: 'hoy-fila-eti', texto: 'Ayer' }),
    el('div', { class: 'hoy-lio' }, rezagados.map((turno) => monedaDeLio(turno, ctx, { nombre: true }))),
  ]) : null].filter(Boolean);
}

/**
 * Lo que dice Lío de su propio día, debajo de su rótulo y encima de sus turnos.
 *
 * La idea es de `lio-ops`, la aplicación del perro que se quedó en inspiración:
 * allí Lío tenía voz propia y era lo mejor que tenía. Aquí, además, hay de dónde
 * sacarla, porque los turnos son datos: quién lo tiene hoy, qué quedó sin marcar
 * y cuántos días seguidos ha salido.
 *
 * Misma maquinaria que la frase del día —cinco de golpe, de una en una, guardadas
 * con su fecha, y se toca para pasar— y mismo silencio cuando no hay nada que
 * decir. Va dentro del grupo y no encima porque **es de Lío y no de la
 * pantalla**: fuera del rótulo sería otra frase del día, y ya hay una.
 */
function laVozDeLio(dia, ctx) {
  if (!vozDeLio) {
    vozDeLio = construirVoz({
      voz: 'lio',
      clase: 'lio-voz',
      pedirTanda: ({ fecha, frases }) => escribirLoDeLio(fecha, frases),
    });
  }

  vozDeLio.apuntar(dia, ctx);

  const guardadas = frasesGuardadas('lio', iso(dia));
  if (guardadas) vozDeLio.poner(guardadas.frases, guardadas.cual);
  else vozDeLio.pedir();

  return vozDeLio.nodo;
}

// ------------------------------------------------------------ Lo de hoy --

/**
 * El día como una línea del tiempo (specs/propuesta-hoy-como-la-agenda.html,
 * A2): una fila por hora, de las ocho —o antes, si algo empieza antes— a las
 * diez de la noche —o después—, cada cosa en la fila de su hora, lo pasado
 * atenuado y una raya en tinta a la hora de ahora. Lo que dura todo el día
 * (un cumpleaños, un viaje, alguien fuera) va encima, sin hora.
 *
 * Es lo visible para quien mira, sin volver a filtrar nada: lo que está en el
 * almacén local ya pasó por la visibilidad en el servidor.
 */
function bloqueDelDia(dia, ctx) {
  const apariciones = repartirPorDia(instanciasEn(ctx.vista.datos, dia, dia, { conCanceladas: true }), [dia]).get(iso(dia)) || [];
  const sinHora = apariciones.filter((a) => !horaDe(a));
  const conHora = apariciones.filter((a) => horaDe(a));

  const esHoy = iso(new Date()) === iso(dia);
  // Un festivo tiñe el día entero (specs/propuesta-festivos.html, D3).
  const festivo = apariciones.some((a) => pluginDeEvento(a.evento) === 'festivos');
  const grupo = el('div', { class: 'grupo', 'data-festivo': festivo ? 'si' : 'no' }, [el('p', { class: 'grupo-titulo', texto: esHoy ? 'Para hoy' : 'Este día' })]);
  for (const aparicion of sinHora) grupo.append(lineaDelRiel(aparicion, ctx));
  // Sin nada con hora, el riel no se dibuja: catorce filas vacías ocupaban
  // media pantalla para decir que no había nada.
  if (!conHora.length) {
    if (!apariciones.length) grupo.append(el('p', { class: 'hoy-nada', texto: esHoy ? 'Hoy no hay nada apuntado.' : 'Nada apuntado.' }));
    dobleToqueEnHueco(grupo, () => abrirFormularioEvento(ctx, { fecha: dia }));
    return grupo;
  }

  const horas = conHora.map((a) => a.instancia.inicio.getHours());
  const desde = Math.min(8, ...horas);
  const hasta = Math.max(22, ...horas);
  const ahora = new Date();

  const riel = el('div', { class: 'riel' });
  for (let hora = desde; hora <= hasta; hora += 1) {
    const deEsta = conHora.filter((a) => a.instancia.inicio.getHours() === hora);
    const pasada = esHoy && hora < ahora.getHours();
    const fila = el('div', { class: 'riel-fila', 'data-pasada': pasada ? 'si' : 'no' }, [
      el('span', { class: 'riel-hora', texto: String(hora).padStart(2, '0') }),
      el('div', { class: 'riel-cosas' }, deEsta.map((a) => lineaDelRiel(a, ctx))),
    ]);
    // Doble toque en el hueco de una hora: un evento nuevo ese día, a esa hora
    // —o a la media, si se ha tocado en la mitad de abajo de la fila—.
    dobleToqueEnHueco(fila, (evento) => {
      const caja = fila.getBoundingClientRect();
      const media = evento && evento.clientY > caja.top + caja.height / 2;
      abrirFormularioEvento(ctx, { fecha: dia, hora: `${String(hora).padStart(2, '0')}:${media ? '30' : '00'}` });
    });
    if (esHoy && hora === ahora.getHours()) {
      fila.append(el('span', {
        class: 'riel-ahora', 'aria-hidden': 'true',
        style: `top:${Math.round((ahora.getMinutes() / 60) * 100)}%`,
      }));
    }
    riel.append(fila);
  }
  grupo.append(riel);
  return grupo;
}

/** Un doble toque sobre lo que está en blanco: lo que cae en un botón —una
 *  línea, una moneda— es de ese botón, y no cuenta. */
function dobleToqueEnHueco(nodo, accion) {
  let anterior = 0;
  nodo.addEventListener('click', (evento) => {
    if (evento.target.closest('button')) { anterior = 0; return; }
    const ahora = performance.now();
    if (ahora - anterior < 400) { anterior = 0; toque(); accion(evento); return; }
    anterior = ahora;
  });
}

/** Una cosa del día en el riel: la misma línea que en la semana —emoji,
 *  título con su paréntesis y la hora— y abre su hoja. */
function lineaDelRiel(aparicion, ctx) {
  const hora = horaDe(aparicion);
  const texto = textoDeLinea(aparicion, ctx);
  return el('button', {
    class: 'linea', type: 'button',
    'data-banda': texto.banda ? 'si' : 'no',
    'data-suave': texto.suave ? 'si' : 'no',
    'data-cancelada': texto.cancelada ? 'si' : 'no',
    'data-festivo': texto.festivo ? 'si' : 'no',
    onclick: () => abrirDetalleEvento(aparicion.evento.id, ctx, aparicion),
  }, [
    el('span', { class: 'linea-emoji', texto: texto.emoji }),
    el('span', { class: 'linea-titulo' }, [
      texto.titulo + (aparicion.continuacion ? ' (cont.)' : ''),
      texto.parentesis ? el('span', { class: 'linea-de', texto: ` (${texto.parentesis})` }) : null,
      texto.tras ? el('span', { class: 'linea-de', texto: ` ${texto.tras}` }) : null,
      texto.de ? el('span', { class: 'linea-de', texto: ` · ${texto.de}` }) : null,
    ]),
    hora ? el('span', { class: 'linea-hora', texto: hora }) : null,
  ]);
}

// ------------------------------------------------------------ La cena --

/**
 * «Esta noche»: lo que hay planeado y el verbo para cambiarlo, que es donde se
 * corrige la noche (`specs/propuesta-cenas.html`, E1). Y la pregunta de ayer,
 * una vez (F1): lo planeado cuenta como cenado sin tocar nada, y lo único que
 * se pide es si se repetiría. Contestada, o pasado el día, se calla.
 */
function bloqueDeCenas(dia, ctx) {
  const datos = ctx.vista.datos;
  if (!hayCenas(datos)) return [];

  const esta = iso(dia);
  const cena = cenaDe(datos, esta);
  const plato = platoDe(datos, cena);
  const ninas = platoDeLasNinas(datos, cena);

  // Una fila como la de Lío: «Cena», el plato y el verbo.
  const filas = [
    el('div', { class: 'hoy-fila' }, [
      el('span', { class: 'hoy-fila-eti', texto: 'Cena' }),
      el('button', {
        class: 'cena-hoy-texto', type: 'button', 'data-abre': 'si',
        onclick: () => { toque(); abrirNoche(esta, ctx); },
      }, [
        el('span', { class: 'cena-plato', texto: plato || 'Sin decidir: proponer' }),
        ninas ? el('span', { class: 'cena-ninas', texto: `Las niñas: ${ninas}` }) : null,
      ]),
    ]),
  ];

  const ayer = iso(sumarDias(dia, -1));
  const deAyer = cenaDe(datos, ayer);
  const platoDeAyer = platoDe(datos, deAyer);
  if (esta === iso(hoy()) && platoDeAyer && !deAyer.veredicto) {
    const contestar = async (veredicto) => {
      toque();
      await escribirNoche(datos, ayer, { veredicto }, ctx.vista.yo.id);
      avisar(veredicto === 'repetir' ? 'Anotado: se repite' : 'Anotado: no más');
      ctx.refrescar();
    };
    filas.push(el('div', { class: 'hoy-fila', 'data-ayer': 'si' }, [
      el('span', { class: 'hoy-fila-eti', texto: 'Ayer' }),
      el('button', {
        class: 'cena-hoy-texto', type: 'button',
        'aria-label': `Ayer: ${platoDeAyer}. Cambiar lo que se cenó`,
        onclick: () => { toque(); abrirNoche(ayer, ctx); },
      }, [
        el('span', { class: 'cena-plato', texto: platoDeAyer }),
        el('span', { class: 'cena-ninas', texto: '¿Repetir? Si fue otra cosa, tócalo.' }),
      ]),
      el('button', { class: 'boton-mini empujar', type: 'button', onclick: () => contestar('repetir') }, ['Sí']),
      el('button', { class: 'boton-mini', type: 'button', onclick: () => contestar('no_mas') }, ['No']),
    ]));
  }

  return filas;
}

// ------------------------------------------------------------- La versión --

/**
 * Cada fase de la actualización en una línea, que sustituye a la anterior.
 *
 * Es el mismo relato que cuenta el panel de Ajustes, contado de otra manera:
 * allí las fases se apilan y se leen como lo que ha ido pasando, y aquí hay
 * sitio para una sola, así que va la de ahora y las anteriores se olvidan.
 */
const RELATO = {
  comprobando: () => 'Buscando si hay versión nueva…',
  'al-dia': ({ version }) => `Ya tienes lo último${version ? ` (${version})` : ''}`,
  'hay-version': ({ version }) => `Hay una versión nueva: ${version}`,
  descargando: ({ porcentaje }) => (porcentaje === undefined || porcentaje === null
    ? 'Descargando…'
    : `Descargando… ${Math.round(porcentaje)} %`),
  instalando: () => 'Instalando…',
  descargada: ({ version }) => `Versión ${version} lista: se aplica al volver a abrir`,
  'sin-manifiesto': () => 'No he podido comprobar si hay versión nueva',
  error: ({ detalle }) => `No he podido actualizar: ${detalle || 'error'}`,
  'no-aplica': () => 'Aquí no hay nada que actualizar',
};

const FALLIDAS = new Set(['sin-manifiesto', 'error']);

/** Cuánto se queda en pantalla lo último que se contó antes de volver a decir
 *  qué versión hay. Lo justo para leerlo sin tener que darse prisa. */
const DESCANSO_MS = 4000;

function pieDeVersion() {
  if (!pie) pie = construirPie();
  return pie;
}

/**
 * Otro pie igual, para la sala de espera.
 *
 * Se construye uno nuevo y no se reaprovecha el de aquí porque un nodo solo
 * puede estar en un sitio, y la sala de espera vacía su marco cada vez que se
 * repinta. Comparten el `versionEnUso` que ya se haya averiguado, que es lo
 * único que merece la pena no volver a preguntar.
 *
 * Allí importa más que aquí: quien espera a que le aprueben no tiene barra de
 * pestañas ni Ajustes, así que sin esto no tendría forma de traerse una versión
 * nueva —justo cuando lo que falla puede ser el propio acceso—.
 */
export const nuevoPieDeVersion = () => construirPie();

function construirPie() {
  const boton = el('button', { class: 'version', type: 'button' });
  let temporizador = null;
  let ocupado = false;

  const reposo = () => {
    const texto = `Versión ${versionEnUso || VERSION_APP}`;
    boton.dataset.estado = 'reposo';
    boton.textContent = texto;
    boton.setAttribute('aria-label', `${texto}. Tocar para buscar una versión nueva.`);
    boton.setAttribute('title', 'Buscar una versión nueva');
  };

  const contar = (texto, estado = 'curso') => {
    clearTimeout(temporizador);
    boton.dataset.estado = estado;
    boton.textContent = texto;
    boton.setAttribute('aria-label', texto);
  };

  reposo();

  // Dentro de la cáscara la versión que cuenta es la del bundle aplicado, y esa
  // solo se sabe preguntándole al complemento. Mientras contesta se enseña la de
  // origen, que es la que hay si no hay ninguno encima.
  versionInstalada().then((version) => {
    if (!version || version === versionEnUso) return;
    versionEnUso = version;
    if (boton.dataset.estado === 'reposo') reposo();
  });

  boton.onclick = async () => {
    if (ocupado) return;
    ocupado = true;
    toque();
    try {
      // La web se recarga al terminar, así que allí no hay reposo al que
      // volver: lo que venga después lo pinta ya la página nueva.
      if (!esNativo()) {
        await actualizarLaWeb(contar);
        return;
      }
      await actualizarElBundle(contar);
      temporizador = setTimeout(reposo, DESCANSO_MS);
    } finally {
      ocupado = false;
    }
  };

  return el('div', { class: 'pie-version' }, [boton]);
}

/**
 * La cáscara: se lee el manifiesto y, si hay bundle nuevo, se descarga.
 *
 * `comprobarActualizacion` avisa de cada fase mientras trabaja —incluida la
 * última—, así que basta con escribir lo que llega; lo devuelto solo se usa para
 * apuntar la versión que ha quedado instalada.
 */
async function actualizarElBundle(contar) {
  const resultado = await comprobarActualizacion({
    alAvanzar: (avance) => {
      const escribir = RELATO[avance.fase];
      if (escribir) contar(escribir(avance), FALLIDAS.has(avance.fase) ? 'fallo' : 'curso');
    },
  });
  if (resultado.estado === 'descargada' && resultado.version) versionEnUso = resultado.version;
}

/**
 * El navegador: aquí no hay bundle que descargar. Lo que hace que llegue lo
 * último es que el service worker vuelva a preguntar y la página se recargue,
 * de modo que eso es lo que hace el mismo toque.
 *
 * Las dos fases se sostienen un momento a propósito. Preguntarle al service
 * worker no tarda nada, así que sin esa pausa el toque sería una recarga a
 * secas: la pantalla parpadearía y nadie habría visto que llegó a comprobar
 * algo.
 */
async function actualizarLaWeb(contar) {
  contar(RELATO.comprobando());
  try {
    const registro = await navigator.serviceWorker?.getRegistration();
    await Promise.all([registro?.update(), esperar(700)]);
  } catch {
    /* sin service worker registrado: la recarga sola ya trae lo último */
  }
  contar('Recargando…');
  await esperar(500);
  window.location.reload();
}

const esperar = (ms) => new Promise((seguir) => { setTimeout(seguir, ms); });
