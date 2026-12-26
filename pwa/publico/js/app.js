/**
 * Arranque y navegación.
 *
 * La arquitectura es la opción D de `specs/ux.md` con la síntesis que su §11
 * dejaba apuntada: **Hoy abre la aplicación** y la semana queda justo detrás,
 * en la pestaña siguiente, con su marco fijo intacto. La coordinación de
 * regalos vive en su propia pestaña —se visita con intención, no de paso— y la
 * ficha de persona de la opción C hace de pantalla de detalle dentro de Gente.
 *
 * El «+» está en la cabecera y pertenece a la pestaña: abre el menú de lo que
 * esa pestaña crea (`specs/aplicacion-nativa.md` §5). Un botón genérico
 * obligaría a elegir el tipo antes de escribir, que es justo la fricción que la
 * captura rápida trata de evitar.
 */

import { atenderTeclado } from './teclado.js';
import {
  el, vaciar, abrirHoja, agruparCampos, cerrarDeslizada, cerrarHoja, avisar, campo, enfocarAlAbrir, entrada,
  filaConFlecha, icono, seleccion,
} from './ui.js';
import {
  abrirFormulario, abrirMenu, abrirPantalla, alSalirDeTodo, cerrarFormulario, encogerTitulo, hayPantallaAbierta,
  repintarLaCima, vaciarPila,
} from './pantallas.js';
import { borrarSesion, guardarSesion, leerSesion, olvidarTodo } from './almacen.js';
import { crearVista, nuevoId } from './modelo.js';
import {
  crearEnlaceDeClaude, cuantosPendientes, darDeAltaLosAvisos, darDeBajaLosAvisos, detener, estado, guardar, guardarAjustesDeIa,
  iniciar, instantanea, leerAjustesDeIa, leerEnlaceDeClaude, probarRedaccion, quitarEnlaceDeClaude, revisarModelosDeIa,
  refrescarViajes, retirar, sincronizar, suscribir,
} from './sincronizacion.js';
import { cargarConfiguracion, codigoDeAutorizacion, eliminarLaCuenta } from './sesion.js';
import { iniciarAcceso, mostrarAcceso, volverALaEspera } from './acceso.js';
import { cargarRegistroDemo, componerDemo } from './demo.js';
import {
  HORIZONTE_RECORDATORIOS_DIAS,
  activarAvisosRemotos,
  alTocarUnAviso,
  cancelarRecordatorios,
  comprobarActualizacion,
  compartir,
  copiar,
  desactivarAvisosRemotos,
  esNativo,
  hayAvisosRemotos,
  iniciarNativo,
  permisoDeAvisos,
  ponerElGlobo,
  programarRecordatorios,
  toque,
  versionInstalada,
} from './native.js';
import { formatearHace, hoy, instanciasEn, iso, momentosDeVuelo, sumarDias } from './semana.js';
import { VERSION_APP } from './version.js';
import { NOVEDADES } from './novedades.js';
import { hayLio, inicioDeVentana, resolverPropuesta, rotuloDeTurno, turnosDe } from './lio.js';
import { nuevoPieDeVersion, reiniciarHoy } from './vistas/hoy.js';
import {
  abrirDetalleEvento, abrirTurnoDeLio, bloqueDePropuesta, bloqueDePropuestaDeDia, escribirDiaDeTrato, pintarAgenda, reiniciarAgenda, tituloDeAgenda, volverAHoyEnAgenda,
} from './vistas/semana.js';
import {
  abrirDetalleIdea, abrirDetalleRegalo, nuevoEnRegalos, pintarRegalos, reiniciarRegalos,
} from './vistas/regalos.js';
import { nuevoEnFamilia, pintarFamilia, reiniciarFamilia } from './vistas/familia.js';
import { abrirBandeja as abrirBandejaDeSolicitudes } from './bandeja.js';
import {
  abrirApunte, nuevoEnSitios, pintarSitios, reiniciarSitios,
} from './vistas/sitios.js';
import { abrirCesta } from './vistas/compra.js';
import { hayCuaderno, nuevoEnCelebraciones, pintarCelebraciones } from './vistas/celebraciones.js';
import { hayCompra } from './compra.js';
import { numeroDeLaCesta } from './compra-reglas.js';
import { nuevoEnCenas, pintarCenas, reiniciarCenas } from './vistas/cenas.js';
import { hayCenas } from './cenas.js';
import { marcarVisto, novedades, porContestar } from './avisos.js';
import { antelacionDe, avisosDePlugins, resolverTratoDeDia } from './plugins.js';
import { opcionesDeNuevo } from './vistas/plugins.js';

/**
 * Las secciones: cómo se titulan, quién las pinta y qué ofrece su «+».
 *
 * `nuevo` devuelve las opciones del menú, y con una sola se hace sin menú. Va
 * en la misma esquina en todas (specs/aplicacion-nativa.md §5): antes era un
 * botón flotante en unas, la primera fila de la lista en otra y la última en
 * otra.
 *
 * La pestaña se llama Gente en la barra; la clave conserva el nombre del módulo
 * que la pinta. Y Cenas es la sexta, a sabiendas de que los rótulos se estrechan
 * (`specs/propuesta-cenas.html`, A4).
 */
const PESTANAS = {
  // El título de la agenda es el periodo que se mira: en qué vista se está ya
  // lo dice el conmutador.
  semana: { titulo: tituloDeAgenda, pintar: pintarAgenda, nuevo: opcionesDeNuevo },
  regalos: { titulo: 'Regalos', pintar: pintarRegalos, nuevo: nuevoEnRegalos },
  familia: { titulo: 'Gente', pintar: pintarFamilia, nuevo: nuevoEnFamilia },
  sitios: { titulo: 'Sitios', pintar: pintarSitios, nuevo: nuevoEnSitios },
  celebraciones: { titulo: 'Celebraciones', pintar: pintarCelebraciones, nuevo: nuevoEnCelebraciones },
  cenas: { titulo: 'Cenas', pintar: pintarCenas, nuevo: nuevoEnCenas },
};

let pestana = 'semana';
let configuracion = {};
let sesionActual = null;
const ctx = {
  vista: null,
  refrescar: refrescarTodo,
  /** Cambiar de pestaña desde dentro de una pantalla: la escapada abre su sitio. */
  irA: (cual) => {
    const boton = document.querySelector(`.tab[data-pestana="${cual}"]`);
    if (boton) boton.click();
  },
  /** Volver a programar los recordatorios con lo que hay: un plugin apagado o
   *  un aviso cambiado no puede esperar a la siguiente sincronización. */
  reprogramarAvisos: () => {
    const datos = instantanea();
    if (datos) refrescarRecordatorios(datos);
    // Y el servidor se entera de la antelación nueva por el mismo camino que
    // el token: volver a dar el alta.
    renovarAvisos().catch(() => {});
  },
};

arrancar();

async function arrancar() {
  registrarServiceWorker();
  iniciarNativo();
  configuracion = await cargarConfiguracion();

  // La puerta es un módulo aparte (`acceso.js`) y esto son sus enganches: qué
  // hacer cuando alguien entra con cuenta, qué demostración ofrecer y qué pie
  // ponerle a la sala de espera.
  iniciarAcceso({
    configuracion,
    alEntrar: (respuesta) => arrancarAplicacion(respuesta),
    verDemo: () => elegirObservadorDemo(),
    pie: () => nuevoPieDeVersion(),
  });

  const sesion = leerSesion();
  if (sesion?.demostracion) return arrancarDemostracion(sesion.observador);
  if (sesion?.token) return arrancarAplicacion(sesion);
  // Quien dejó una solicitud vuelve a su sala de espera sin pasar otra vez por
  // Apple, y de paso se comprueba sola si ya le han aprobado.
  if (sesion?.espera) return volverALaEspera(sesion.espera);
  return mostrarAcceso();
}

/**
 * En el navegador, el service worker guarda el armazón para que la aplicación
 * abra sin red. Dentro de la cáscara de iOS **no se registra**: allí el armazón
 * ya viene empaquetado y quien decide cuándo cambia es el mecanismo de
 * actualización por OTA. Dos cachés compitiendo por lo mismo solo producen
 * pantallas viejas que nadie sabe por qué no se van.
 */
function registrarServiceWorker() {
  if (!('serviceWorker' in navigator) || esNativo()) return;
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => { /* sin caché, pero funcional */ });
  });
}

async function elegirObservadorDemo() {
  let registro;
  try {
    registro = await cargarRegistroDemo();
  } catch (error) {
    mostrarAcceso(error.message);
    return;
  }

  const conCuenta = registro.personas.filter((p) => p.tiene_cuenta);
  abrirHoja('Ver la demostración como…', (cuerpo) => {
    cuerpo.append(el('p', {
      class: 'pista',
      texto: 'La misma semana se ve distinta según quién mire. Prueba a entrar como madre y como hija: el viernes cambia.',
    }));
    for (const persona of conCuenta) {
      cuerpo.append(el('button', {
        class: 'tarjeta', type: 'button',
        onclick: async () => {
          cerrarHoja();
          // La demostración sustituye a la sesión que hubiera, incluida la de
          // espera: se sale de ella y se vuelve entrando otra vez con Apple.
          guardarSesion({ demostracion: true, observador: persona.id });
          document.getElementById('acceso').hidden = true;
          document.getElementById('espera').hidden = true;
          await arrancarDemostracion(persona.id);
        },
      }, [
        el('h3', { texto: persona.nombre }),
        el('p', { texto: persona.rol === 'administrador' ? 'administradora: ve la coordinación' : 'miembro' }),
      ]));
    }
  });
}

// --------------------------------------------------------------- Arranque --

async function arrancarDemostracion(observadorId) {
  const registro = await cargarRegistroDemo();
  await iniciar({ demostracion: true, inicial: componerDemo(registro, observadorId) });
  prepararInterfaz();
}

atenderTeclado(document.getElementById('aplicacion'));

/** Si algo del arranque se cuelga, a los dos segundos se pinta con lo que haya. */
const VIGILANTE_MS = 2000;
let interfazLista = false;

async function arrancarAplicacion(sesion) {
  sesionActual = sesion;
  // El vigilante (A4): el arranque ya no espera a la red, pero cualquier otra
  // cosa que se cuelgue —una petición que no contesta, un almacén que no
  // abre— dejaría la pantalla en negro igual. A los dos segundos se enseña lo
  // que haya y se dice por qué, en vez de esperar a que vuelva la cobertura.
  const reloj = setTimeout(() => {
    if (interfazLista) return;
    prepararInterfaz();
    avisar('No he podido arrancar del todo: se enseña lo último guardado');
  }, VIGILANTE_MS);
  try {
    await iniciar({ base: configuracion.api || '', token: sesion.token });
  } finally {
    clearTimeout(reloj);
  }
  if (!interfazLista) prepararInterfaz();
}

function prepararInterfaz() {
  interfazLista = true;
  document.getElementById('acceso').hidden = true;
  document.getElementById('aplicacion').hidden = false;

  for (const boton of document.querySelectorAll('.tab')) {
    // Quien vuelve a entrar después de cerrar sesión lo hace por Hoy, y la
    // barra tiene que estar de acuerdo con eso: el marcado la deja en Hoy, pero
    // en memoria podía haber quedado otra de la sesión anterior.
    if (boton.dataset.pestana === pestana) boton.setAttribute('aria-current', 'page');
    else boton.removeAttribute('aria-current');

    // Con un formulario a medias encima, cambiar de sección lo guarda o pregunta.
    boton.onclick = () => alSalirDeTodo(() => {
      const habia = hayPantallaAbierta();
      const otra = boton.dataset.pestana !== pestana;
      vaciarPila();
      const desplazador = document.getElementById('desplazador');

      // Tocar la pestaña en la que se está vuelve a su principio, como en el
      // teléfono: primero quita lo que haya encima, y solo si no había nada
      // sube del todo —y en la agenda, además, vuelve a hoy—.
      if (!otra) {
        if (habia) { refrescar(); return; }
        toque();
        if (pestana === 'semana') volverAHoyEnAgenda();
        refrescar();
        desplazador.scrollTo({ top: 0, behavior: 'smooth' });
        return;
      }
      pestana = boton.dataset.pestana;
      for (const otro of document.querySelectorAll('.tab')) otro.removeAttribute('aria-current');
      boton.setAttribute('aria-current', 'page');
      desplazador.scrollTo(0, 0);
      refrescar();
    });
  }

  // El «+», siempre en la misma esquina. Cada pestaña dice qué ofrece, y con
  // una sola cosa no hay menú: se abre su formulario.
  const nuevo = document.getElementById('botonNuevo');
  nuevo.onclick = () => {
    toque();
    cerrarDeslizada();
    abrirMenu(nuevo, PESTANAS[pestana].nuevo(ctx));
  };
  encogerTitulo(document.getElementById('desplazador'), document.getElementById('barra'));

  document.getElementById('botonCesta').onclick = () => { toque(); abrirCesta(ctx); };
  document.getElementById('botonAjustes').onclick = abrirAjustes;

  // Los avisos remotos, en la demostración, no: allí no hay servidor al que dar
  // un token ni nadie que pueda pedir un turno.
  if (estado().estado !== 'demostracion') {
    alTocarUnAviso(atenderUnAviso);
    renovarAvisos();
  }

  let ultimaInstantanea = null;
  let ultimosRechazos = null;

  suscribir((datos, situacion) => {
    if (situacion.estado === 'sesion-caducada') {
      vaciarPila();
      borrarSesion();
      mostrarAcceso('La sesión ha caducado. Vuelve a entrar.');
      return;
    }
    pintarCabecera();

    // Lo que el servidor no ha aplicado se dice, y una sola vez por lote: se vio
    // guardado —la interfaz es optimista— y desaparece con esta instantánea. En
    // silencio no parece un error, parece que la aplicación pierde cosas.
    if (situacion.rechazados?.length && situacion.rechazados !== ultimosRechazos) {
      ultimosRechazos = situacion.rechazados;
      const cuantos = situacion.rechazados.length;
      const { motivo } = situacion.rechazados[0];
      avisar(cuantos === 1 ? `Un cambio no se ha podido guardar${motivo ? `: ${motivo}` : ''}` : `${cuantos} cambios no se han podido guardar`);
    }

    if (!datos) return;
    refrescar();
    repintarLaCima({ soloVivas: true });

    // La instantánea se sustituye entera en cada sincronización correcta, de
    // modo que basta comparar la referencia para no reprogramar los avisos en
    // cada cambio de estado de la sincronización.
    if (datos !== ultimaInstantanea) {
      ultimaInstantanea = datos;
      refrescarRecordatorios(datos);
      // El globo, con lo mismo que el grupo de arriba del sobre. El servidor ya
      // lo manda en cada aviso, pero contestar desde dentro no genera ninguno:
      // sin esta línea, el número se quedaría contando lo que acabas de resolver.
      ponerElGlobo(porContestar(ctx).length);
    }
  });

  refrescar();
}

/**
 * Reprograma los recordatorios previos con lo que hay en la instantánea.
 *
 * Se expande la recurrencia igual que para pintar la agenda, porque un
 * cumpleaños anual o una actividad semanal tienen que avisar en cada
 * aparición, no solo en la primera. Fuera de la cáscara no hace nada.
 */
function refrescarRecordatorios(datos) {
  if (!esNativo()) return;
  const desde = hoy();
  // Cada instancia lleva con cuántos días de antelación se avisa, que sale
  // del plugin del que viene: es el mando común de «avisar», resuelto aquí y
  // no en la cáscara, que no sabe de plugins.
  //
  // Con los avisos remotos puestos, el aviso previo lo empuja el servidor cada
  // mañana con estas mismas antelaciones (`api/src/recordatorios.js`), y aquí
  // no se programa: sonarían dos por lo mismo. El turno de Lío sigue siendo
  // local en los dos casos, que dice otra cosa y funciona sin red.
  const todas = instanciasEn(datos, desde, sumarDias(desde, HORIZONTE_RECORDATORIOS_DIAS));
  const previos = losQuiere() && hayAvisosRemotos()
    ? []
    : todas.filter((instancia) => instancia.tramo !== 'llegada')
      .map((instancia) => ({ ...instancia, antelacion: antelacionDe(datos, instancia) }));
  programarRecordatorios([...previos, ...avisosDeVuelo(datos, todas)], turnosPropios(datos, desde));
}

/**
 * Un vuelo suena al despegar y al aterrizar, a su hora y en hora de Madrid
 * (specs/propuesta-avisos-de-vuelo.html, A3 · B1 · C1 · D1).
 *
 * Suenan todos los vuelos que quien mira ve en su agenda, con el nombre de
 * quien vuela: que Óscar ha aterrizado es justo lo que le sirve a Ana. Va
 * aparte del aviso previo y también con los avisos remotos puestos, porque el
 * servidor solo avisa por la mañana de lo de mañana. Encendido de origen en
 * todos los teléfonos; se apaga en Ajustes › Notificaciones.
 */
function avisosDeVuelo(datos, instancias) {
  if (!quiereVuelos()) return [];
  const vista = crearVista(datos);
  return instancias
    .flatMap(momentosDeVuelo)
    .map((instancia) => {
      const despega = instancia.tramo === 'salida';
      const hora = `${String(instancia.inicio.getHours()).padStart(2, '0')}:${String(instancia.inicio.getMinutes()).padStart(2, '0')}`;
      return {
        ...instancia,
        antelacion: 'momento',
        aviso: {
          title: `${despega ? '🛫 Despega' : '🛬 Aterriza'}: ${vista.caraDe(instancia.evento).titulo}`,
          body: [quienVuela(vista, instancia.evento), `a las ${hora}`].filter(Boolean).join(' · ')
            .replace(/^a las/, 'A las'),
        },
      };
    });
}

/**
 * Los turnos de Lío que le tocan a quien mira en los próximos días, aplanados a
 * lo que el aviso necesita saber.
 *
 * El horizonte es más corto que el de la agenda —una semana— porque el cuadro
 * cambia y un aviso programado con un mes de antelación diría lo que decía el
 * reparto de hace un mes.
 */
function turnosPropios(datos, desde) {
  if (!hayLio(datos)) return [];
  const turnos = [];
  for (let dia = 0; dia < 7; dia += 1) {
    for (const turno of turnosDe(datos, sumarDias(desde, dia))) {
      turnos.push({
        mio: turno.mio,
        estado: turno.estado,
        trato: turno.trato,
        fechaIso: turno.fechaIso,
        turnoId: turno.turno.id,
        rotulo: rotuloDeTurno(turno.turno),
        inicio: inicioDeVentana(turno.fecha, turno.turno.id),
      });
    }
  }
  return turnos;
}

// -------------------------------------------------------------- Pintado --

/**
 * Repinta la pestaña y también la pantalla que haya encima. Es lo que se llama
 * después de guardar algo; lo que llega solo, con cada sincronización, repinta
 * la pestaña y deja en paz lo que se esté mirando (`soloVivas`).
 */
function refrescarTodo({ pantallas = true } = {}) {
  refrescar();
  if (pantallas) repintarLaCima();
}

function refrescar() {
  const datos = instantanea();
  if (!datos) return;

  ctx.vista = crearVista(datos);

  // Cenas es de quien vive en casa, y Celebraciones, de quien además la
  // administra (`specs/celebraciones.md` §2): a los demás la instantánea no les
  // trae nada, y la pestaña no está en vez de salir vacía.
  for (const [cual, hay] of [['cenas', hayCenas(datos)], ['celebraciones', hayCuaderno(datos)]]) {
    document.querySelector(`.tab[data-pestana="${cual}"]`).hidden = !hay;
    if (!hay && pestana === cual) {
      pestana = 'semana';
      for (const tab of document.querySelectorAll('.tab')) {
        if (tab.dataset.pestana === pestana) tab.setAttribute('aria-current', 'page');
        else tab.removeAttribute('aria-current');
      }
    }
  }

  const definicion = PESTANAS[pestana];

  const titulo = typeof definicion.titulo === 'function' ? definicion.titulo(ctx) : definicion.titulo;
  document.getElementById('tituloPantalla').textContent = titulo;
  document.getElementById('tituloBarra').textContent = titulo;
  document.getElementById('botonNuevo').hidden = !definicion.nuevo(ctx).filter(Boolean).length;

  // Cada pestaña parte de la pantalla desnuda y le añade las clases de
  // disposición que necesite, sin heredar las de la anterior.
  const pantalla = document.getElementById('pantalla');
  pantalla.className = 'pantalla';
  const desplazador = document.getElementById('desplazador');
  desplazador.className = 'desplazador';

  // `refrescar` vacía y reconstruye `pantalla` entera, y eso por sí solo deja
  // el scroll a 0 —no queda nada que desplazar mientras está vacía—. Sin
  // conservarlo, marcar hecho o añadir algo en Sitios saltaba al principio de
  // la pantalla en cada guardado: el cambio se veía al volver a entrar, pero
  // no en el sitio donde se acababa de tocar. Al cambiar de pestaña el propio
  // botón ya deja `pantalla` en 0 antes de llamar aquí, así que capturarlo y
  // devolverlo sirve para los dos casos sin distinguirlos.
  const scroll = desplazador.scrollTop;

  definicion.pintar(
    pantalla,
    document.getElementById('subcabecera'),
    ctx,
  );
  agruparCampos(pantalla);
  desplazador.scrollTop = scroll;
  pintarCabecera();
}

export const TEXTO_SINCRONIZACION = {
  'al-dia': 'al día',
  sincronizando: 'sincronizando',
  'sin-conexion': 'sin conexión',
  error: 'sin sincronizar',
  demostracion: 'demostración',
  // Este estado no se ve casi nunca —caer en él manda a la pantalla de acceso—,
  // pero sin su renglón el último recurso escribe el propio identificador y la
  // pantalla acaba diciendo «No se ha podido: sesion-caducada». Ningún estado
  // debería poder llegar a la pantalla sin pasar por aquí.
  'sesion-caducada': 'la sesión ha caducado',
};

/**
 * Lo que la barra dice de un vistazo: quién mira, cuánto le espera y cuánto
 * falta por comprar.
 *
 * Los avisos van contados sobre el nombre y se leen en la primera fila de
 * Ajustes. Antes eran un sobre que aparecía y desaparecía a la derecha, y con el
 * «+» y la cesta en esa esquina ya no cabía nada que se mueva.
 */
const cuantosAvisos = () => porContestar(ctx).length + novedades(ctx).length;

function pintarCabecera() {
  const demostracion = estado().estado === 'demostracion';
  document.getElementById('pastillaDemo').hidden = !demostracion;

  // Quién mira, con lo que le espera encima.
  const yo = ctx.vista?.yo && ctx.vista.persona(ctx.vista.yo.id);
  const nombre = yo ? (yo.apodo || String(yo.nombre || '').trim().split(/\s+/)[0] || '').trim() : '';
  document.getElementById('nombreYo').textContent = nombre || '·';
  const esperan = ctx.vista ? cuantosAvisos() : 0;
  const cuenta = document.getElementById('numeroAvisos');
  cuenta.textContent = esperan > 9 ? '9+' : String(esperan);
  cuenta.hidden = !esperan;
  const ajustes = nombre ? `${nombre}, ajustes` : 'Ajustes';
  document.getElementById('botonAjustes').setAttribute('aria-label', esperan
    ? `${ajustes}, con ${esperan} ${esperan === 1 ? 'aviso' : 'avisos'}` : ajustes);

  // La cesta está siempre, también vacía, para quien vive en casa; el número,
  // solo si falta algo (`specs/compra-y-comidas-con-invitados.md` §3).
  const cesta = document.getElementById('botonCesta');
  cesta.hidden = !ctx.vista || !hayCompra(ctx.vista.datos);
  const faltan = cesta.hidden ? 0 : numeroDeLaCesta(ctx.vista.datos, iso(hoy()));
  const numero = document.getElementById('numeroCesta');
  numero.textContent = faltan > 99 ? '99+' : String(faltan);
  numero.hidden = !faltan;
  cesta.setAttribute('aria-label', faltan ? `La compra, ${faltan} por comprar` : 'La compra');
}

// ------------------------------------------------------ El sobre de avisos --

/**
 * Lo que espera, en dos grupos y con una diferencia que no es de forma: lo de
 * arriba se contesta y lo de abajo se descarta.
 *
 * Descartar una petición de turno dejaría a quien la hizo esperando una
 * respuesta que ya nadie va a dar, y sin rastro de que existió. Por eso «Por
 * contestar» no lleva aspa: se contesta o se queda.
 */
function abrirAvisos() {
  const pendientes = porContestar(ctx);
  const nuevos = novedades(ctx);

  abrirPantalla('Pendiente', (cuerpo) => {
    if (pendientes.length) {
      cuerpo.append(el('div', { class: 'grupo' }, [
        el('p', { class: 'grupo-titulo', texto: 'Por contestar' }),
        ...pendientes.map((aviso) => {
          if (aviso.solicitudes) return filaDeSolicitudes(aviso);
          if (aviso.tratoDia) return bloqueDePropuestaDeDia(aviso.tratoDia, ctx);
          return bloqueDePropuesta(aviso.trato, ctx);
        }),
      ]));
    }

    if (nuevos.length) {
      cuerpo.append(el('div', { class: 'grupo' }, [
        el('p', { class: 'grupo-titulo', texto: 'Nuevo' }),
        el('div', {}, nuevos.map((aviso) => filaDeAviso(aviso))),
        // El verbo de quien vuelve de una semana fuera. Sin él, la única salida
        // sería ir tocando el aspa siete veces.
        nuevos.length > 1 ? el('button', {
          class: 'enlace-discreto', type: 'button',
          onclick: async () => {
            for (const aviso of nuevos) await marcarVisto(ctx, aviso.tipo, aviso.objetoId);
            ctx.refrescar();
          },
        }, ['Vaciar']) : null,
      ]));
    }

    // Descartar el último con la hoja abierta haría desaparecer el icono debajo,
    // así que la hoja se queda puesta y lo dice. Cerrarse sola en la cara de
    // quien acaba de tocar es peor que una línea de más.
    if (!pendientes.length && !nuevos.length) {
      cuerpo.append(el('p', { class: 'vacio', texto: 'Nada más.' }));
    }
  }, [], { clave: 'avisos', otraVez: abrirAvisos });
}

/**
 * Quien espera a que le dejen entrar. Lleva a la bandeja, que es donde están
 * los nombres y los verbos; aquí no cabe decidir nada.
 */
function filaDeSolicitudes(aviso) {
  return el('div', { class: 'aviso-fila' }, [
    el('span', { class: 'aviso-emoji', 'aria-hidden': 'true', texto: aviso.emoji }),
    el('button', {
      class: 'aviso-cuerpo', type: 'button',
      onclick: () => abrirBandejaDeSolicitudes(ctx),
    }, [
      el('span', {
        texto: aviso.solicitudes === 1
          ? 'Alguien quiere entrar en la agenda'
          : `${aviso.solicitudes} personas quieren entrar en la agenda`,
      }),
      el('span', { class: 'aviso-cuando', texto: 'Toca para verlo' }),
    ]),
  ]);
}

function filaDeAviso(aviso) {
  const ir = () => abrirLoComentado(aviso);

  return el('div', { class: 'aviso-fila' }, [
    el('span', { class: 'aviso-emoji', 'aria-hidden': 'true', texto: aviso.emoji }),
    el('button', { class: 'aviso-cuerpo', type: 'button', onclick: ir }, [
      el('span', { texto: `${listaDeNombres(aviso.quienes)}, en «${aviso.donde}»` }),
      el('span', { class: 'aviso-cuando', texto: formatearHace(aviso.cuando) }),
    ]),
    el('button', {
      class: 'aviso-descartar', type: 'button', 'aria-label': 'Descartar',
      onclick: async () => {
        await marcarVisto(ctx, aviso.tipo, aviso.objetoId);
        ctx.refrescar();
      },
    }, ['×']),
  ]);
}

const listaDeNombres = (nombres) => (nombres.length > 1
  ? `${nombres.slice(0, -1).join(', ')} y ${nombres[nombres.length - 1]}`
  : nombres[0] || 'Alguien');

/** Abrir el aviso lo descarta también, porque ir a leerlo es la manera larga de
 *  decir lo mismo. Lo escribe la hoja de destino al abrirse. */
function abrirLoComentado(aviso) {
  if (aviso.tipo === 'apunte') return abrirApunte(aviso.objetoId, ctx);
  if (aviso.tipo === 'idea') return abrirDetalleIdea(aviso.objetoId, ctx);
  if (aviso.tipo === 'regalo') return abrirDetalleRegalo(aviso.objetoId, ctx);
  if (aviso.tipo === 'evento') return abrirDetalleEvento(aviso.objetoId, ctx);
  return null;
}

// ------------------------------------------------------- Avisos remotos --

/**
 * Que suene el teléfono cuando alguien de casa hace algo que te toca.
 *
 * La marca de que están puestos vive aquí y no en el servidor porque contesta a
 * otra pregunta: el servidor sabe si este aparato tiene token, y esto sabe si
 * quien lo usa los quiere. Se separan porque el token caduca solo —al restaurar
 * una copia, al reinstalar— y hay que volver a darlo sin volver a preguntar.
 */
const CLAVE_AVISOS = 'agenda.avisos';

const losQuiere = () => localStorage.getItem(CLAVE_AVISOS) === 'si';

/** Los avisos al despegar y al aterrizar: encendidos salvo que se apaguen. */
const CLAVE_AVISOS_VUELOS = 'agenda.avisos.vuelos';
const quiereVuelos = () => {
  try { return localStorage.getItem(CLAVE_AVISOS_VUELOS) !== 'no'; } catch { return true; }
};

/** De quién es un vuelo, con el apodo si lo hay. */
function quienVuela(vista, evento) {
  const dueno = vista.duenyoDelCalendario?.(evento) || null;
  return dueno ? (dueno.apodo || dueno.nombre) : null;
}

/**
 * Vuelve a dar el token en cada arranque, si se han pedido.
 *
 * En silencio y sin preguntar nada: el permiso ya está concedido, y lo único que
 * puede haber cambiado es el token, que es justo lo que nadie más sabe. Si el
 * permiso se retiró desde los Ajustes de iOS, se apaga también aquí para que el
 * interruptor no mienta.
 */
async function renovarAvisos() {
  if (!hayAvisosRemotos() || !losQuiere()) return;
  if (await permisoDeAvisos() !== 'concedido') {
    localStorage.removeItem(CLAVE_AVISOS);
    return;
  }
  const alta = await activarAvisosRemotos();
  if (alta.estado === 'registrado') await darDeAltaLosAvisos(alta.token, 'ios', avisosDePlugins()).catch(() => {});
}

function bloqueDeAvisos(dentro) {
  const linea = el('p', { class: 'pista' });

  // En el navegador no hay dónde entregar un aviso. Se dice, en lugar de
  // esconder el apartado: quien viene a buscarlo merece saber por qué no está,
  // y no que el sitio donde debería estar no exista.
  if (!hayAvisosRemotos()) {
    dentro.append(el('p', {
      class: 'pista',
      texto: 'Los avisos suenan en la aplicación del iPhone. En el navegador no hay dónde entregarlos.',
    }));
    return;
  }

  const casilla = el('input', { type: 'checkbox' });
  casilla.checked = losQuiere();

  const escribir = (texto) => { linea.textContent = texto; };

  escribir(casilla.checked
    ? 'Te avisamos de lo que te toca contestar.'
    : 'Hoy solo lo ves al abrir la aplicación.');

  casilla.addEventListener('change', async () => {
    casilla.disabled = true;
    if (casilla.checked) {
      escribir('Pidiendo permiso…');
      const alta = await activarAvisosRemotos();
      if (alta.estado === 'registrado') {
        try {
          await darDeAltaLosAvisos(alta.token, 'ios', avisosDePlugins());
          localStorage.setItem(CLAVE_AVISOS, 'si');
          escribir('Listo: te avisamos en este teléfono.');
        } catch (error) {
          casilla.checked = false;
          escribir(`No he podido darlo de alta: ${error.message}`);
        }
      } else {
        casilla.checked = false;
        escribir({
          'sin-permiso': 'iOS los tiene denegados para esta aplicación. Se cambia en Ajustes de iOS → Agenda → Notificaciones.',
          'sin-token': 'No he conseguido el permiso de Apple. Inténtalo con red.',
          'no-aplica': 'Aquí no hay avisos que activar.',
        }[alta.estado] || `No he podido activarlos: ${alta.detalle || alta.estado}`);
      }
    } else {
      escribir('Apagando…');
      localStorage.removeItem(CLAVE_AVISOS);
      await darDeBajaLosAvisos().catch(() => {});
      await desactivarAvisosRemotos();
      escribir('Apagados. Lo verás al abrir la aplicación.');
    }
    casilla.disabled = false;
  });

  // Los vuelos van aparte: son avisos que programa el propio teléfono, a la
  // hora del despegue y del aterrizaje, y no dependen del permiso de arriba
  // (specs/propuesta-avisos-de-vuelo.html, A3).
  const vuelos = el('input', { type: 'checkbox' });
  vuelos.checked = quiereVuelos();
  vuelos.addEventListener('change', () => {
    try { localStorage.setItem(CLAVE_AVISOS_VUELOS, vuelos.checked ? 'si' : 'no'); } catch { /* sin almacén */ }
    ctx.reprogramarAvisos();
  });

  dentro.append(
    el('label', { class: 'conmutador' }, [vuelos, 'Vuelos al despegar y al aterrizar']),
    el('p', { class: 'pista', texto: 'Suena a la hora de salida y a la de llegada de cada vuelo de la agenda, diga de quién es. En este teléfono.' }),
    el('label', { class: 'conmutador' }, [casilla, 'Avisarme en este teléfono']),
    linea,
    // Lo que se avisa se dice, porque no es evidente y porque acota: nadie se
    // entera de lo que no vería abriendo la aplicación.
    el('p', {
      class: 'pista',
      texto: 'Suenan las peticiones de turno de Lío, sus respuestas y los comentarios '
        + 'en algo tuyo. Nunca algo que no puedas ver ya.',
    }),
  );
}

/**
 * Alguien ha tocado un aviso, o uno de sus dos botones.
 *
 * Contestar desde el botón hace las dos cosas: escribe la respuesta y abre el
 * turno, para que se vea qué ha quedado escrito. Es la diferencia entre una
 * aplicación que contesta por ti en la oscuridad y una que te lleva a donde
 * acabas de contestar.
 *
 * Lo que puede faltar es la propuesta: el aviso llega por APNs y la instantánea,
 * por la sincronización, y no tienen por qué haber llegado en ese orden. Si no
 * está, se pide una y se vuelve a mirar.
 */
async function atenderUnAviso({ accion, datos }) {
  if (!datos?.tipo) return;

  if (datos.tipo === 'comentario') {
    abrirLoComentado({ tipo: datos.objeto_tipo, objetoId: datos.objeto_id });
    return;
  }

  if (datos.tipo === 'recordatorio') {
    if (datos.evento) abrirDetalleEvento(datos.evento, ctx);
    return;
  }

  if (datos.tipo === 'actividad') {
    if (accion === 'aceptar' || accion === 'rechazar') {
      let trato = tratoDeDiaPorId(datos.trato);
      if (!trato) {
        await sincronizar().catch(() => {});
        trato = tratoDeDiaPorId(datos.trato);
      }
      if (trato && trato.estado === 'pendiente') {
        await resolverTratoDeDia(trato, accion === 'aceptar', (t) => escribirDiaDeTrato(t, ctx));
        avisar(accion === 'aceptar' ? 'Contestado: queda apuntado' : 'Contestado: se queda como estaba');
        refrescar();
      }
    }
    if (datos.evento) abrirDetalleEvento(datos.evento, ctx);
    return;
  }

  if (datos.tipo !== 'lio') return;

  if (accion === 'aceptar' || accion === 'rechazar') {
    let trato = tratoPorId(datos.trato);
    if (!trato) {
      await sincronizar().catch(() => {});
      trato = tratoPorId(datos.trato);
    }
    if (trato && trato.estado === 'pendiente') {
      await resolverPropuesta(trato, accion === 'aceptar');
      avisar(accion === 'aceptar' ? 'Contestado: ese turno es tuyo' : 'Contestado: se queda como estaba');
      refrescar();
    }
  }

  if (datos.fecha && datos.turno) abrirTurnoDeLio(datos.fecha, datos.turno, ctx);
}

const tratoPorId = (id) => (instantanea()?.tratos_paseo || []).find((t) => t.id === id) || null;
const tratoDeDiaPorId = (id) => (instantanea()?.tratos_dia || []).find((t) => t.id === id) || null;

// -------------------------------------------------------------- Ajustes --

/**
 * Ajustes: lo que es de esta instalación y de esta persona, no de la pantalla
 * en la que se esté.
 *
 * Vive en la cabecera y no en una pestaña porque no es un sitio al que se vaya
 * a hacer algo: se entra, se toca una cosa y se sale. Una quinta pestaña le
 * daría un peso que no tiene y le quitaría sitio a las cuatro que sí.
 */
function abrirAjustes() {
  const demostracion = estado().estado === 'demostracion';

  abrirPantalla('Ajustes', (cuerpo) => {
    // Lo que espera va lo primero: es a lo que se entra cuando el nombre de la
    // cabecera lleva un número.
    const esperan = cuantosAvisos();
    cuerpo.append(filaConFlecha('Pendiente', abrirAvisos, {
      icono: 'sobre', nota: esperan ? String(esperan) : 'ninguno', viva: Boolean(esperan),
    }));

    // Quién eres queda fuera de los apartados: es lo primero que uno comprueba
    // al entrar aquí, y no algo que se venga a cambiar.
    if (sesionActual?.persona?.nombre) {
      cuerpo.append(el('p', {
        class: 'pista',
        texto: `Sesión iniciada como ${sesionActual.persona.nombre}.`,
      }));
    }

    // Aspecto va el primero por ser el más corto y el único que no habla de una
    // avería: tres opciones que se tocan y se ven en el acto. Deja debajo el
    // resto de la lista sin haberla empujado.
    //
    // Segmentado y no desplegable. Un `select` de tres opciones esconde dos
    // detrás de una rueda de iOS que tapa media pantalla, y el tema es lo único
    // de esta hoja cuyo efecto se ve en el sitio: con la rueda encima no se ve
    // nada hasta cerrarla. Es el mismo `.seg` de Gente, Regalos y la Agenda, y
    // la misma figura con la que macOS resuelve exactamente este ajuste.
    //
    // «Como el sistema» pasa a «Automático» porque no hay segmento que lo
    // sostenga: quince caracteres al cuerpo del control dejan los otros dos
    // fuera de la pantalla. El valor guardado sigue siendo `auto`.
    cuerpo.append(apartado('Aspecto', (dentro) => {
      const TEMAS = [
        { valor: 'auto', texto: 'Automático' },
        { valor: 'claro', texto: 'Claro' },
        { valor: 'oscuro', texto: 'Oscuro' },
      ];
      let puesto = localStorage.getItem('agenda.tema') || 'auto';
      const seg = el('div', { class: 'seg', role: 'group', 'aria-label': 'Tema de la aplicación' },
        TEMAS.map(({ valor, texto }) => el('button', {
          type: 'button',
          'aria-pressed': valor === puesto ? 'true' : 'false',
          onclick: (evento) => {
            puesto = valor;
            for (const otro of seg.children) otro.setAttribute('aria-pressed', 'false');
            evento.currentTarget.setAttribute('aria-pressed', 'true');
            aplicarTema(valor);
          },
        }, [texto])));
      dentro.append(campo('Tema', seg));
    }, { icono: 'aspecto' }));

    // Uno solo abierto, y es este. Eran tres apartados —«La aplicación» con
    // «Buscar actualización», «Sincronización» con su línea, y «✈️ Viajes» con
    // su botón—, y entre los tres obligaban a acertar cuál era tu problema antes
    // de dejarte mirar. Nadie llega aquí sabiendo eso: se llega porque algo no
    // está como se esperaba, y «¿han subido mis datos?» y «¿tengo la versión
    // buena?» son la misma pregunta hecha a capas distintas. Sigue siendo el
    // abierto de origen aunque ya no sea el primero: lo que decide eso es a qué
    // se viene, no el orden.
    if (!demostracion) cuerpo.append(apartado('Sincronización', bloqueDeSincronizacion, { icono: 'sincronizar', nota: TEXTO_SINCRONIZACION[estado().estado] || null }));

    // Justo debajo de Sincronización, y plegado: las dos preguntas llegan en
    // ese orden —primero qué versión hay, y solo a veces qué trajo—, y esta es
    // la que se lee una vez después de actualizar y no de nuevo hasta la
    // siguiente. Sin dato de cuenta ni de administrador detrás, se enseña
    // también en la demostración. La idea es de `meeting-ops-air`.
    cuerpo.append(apartado('Novedades', bloqueDeNovedades, { icono: 'megafono' }));

    // Los demás empiezan plegados. Ajustes es una lista de cosas que casi nunca
    // se tocan: enseñarlas todas abiertas obliga a leerlas enteras para
    // encontrar la única que se venía a buscar.
    //
    // Lío y Viajes ya no están aquí: son plugins de la agenda y viven en «Qué
    // hay en la agenda», a un toque del periodo, con los otros cuatro
    // (specs/propuesta-plugins-agenda.html, B1). Ajustes se queda para la
    // aplicación: tema, sincronización, la IA, los avisos y la cuenta.
    if (ctx.vista?.esAdministrador() && !demostracion) {
      cuerpo.append(apartado('Inteligencia artificial', bloqueDeRedaccion, { icono: 'destello' }));
    }

    // Aquí y no al arrancar. Preguntar por los avisos nada más entrar es lo que
    // más permisos consigue y lo que peor sienta, y un «no» de esos no se
    // recupera desde la aplicación: hay que ir a los Ajustes de iOS. En este
    // apartado lo enciende quien ha venido a buscarlo.
    if (!demostracion) cuerpo.append(apartado('Notificaciones', bloqueDeAvisos, { icono: 'campana' }));

    // Junto a Avisos porque es lo mismo visto desde fuera: por dónde llega la
    // agenda a otro sitio. Y no en la demostración, donde no hay cuenta con la
    // que Claude pudiera entrar.
    if (!demostracion) cuerpo.append(apartado('Claude', bloqueDeClaude, { icono: 'enlace' }));

    // Las ideas sobre la aplicación viven aquí y no en una pestaña porque son
    // sobre la herramienta y no sobre el trabajo, que es la misma razón por la
    // que están aquí la versión y la actualización.
    // Con su recuento en el rótulo, como Regalos y Ocasiones: lo que cuenta son
    // las que faltan, que es a lo que se entra, y no cuántas se han apuntado en
    // total. Sin él había que desplegar para saber si hay algo dentro.
    //
    // El nodo se crea aquí y lo escribe el bloque, en vez de pasar el número ya
    // hecho: una mejora se da por hecha sin cerrar la hoja, y con una cadena el
    // rótulo se quedaba diciendo el número de cuando se abrió Ajustes.
    if (!demostracion) {
      const faltan = mejorasPorHacer();
      cuerpo.append(apartado('Mejoras', (dentro) => bloqueDeMejoras(dentro), {
        icono: 'bombilla', nota: faltan ? String(faltan) : null,
      }));
    }

    // «La aplicación» se retiró: era un apartado entero —rótulo, moneda y
    // solapa— para dos enlaces de una línea, y desde que «Buscar actualización»
    // se fue a Sincronización no le quedaba nada más. Los dos enlaces bajan aquí,
    // al pie de «Tu cuenta», que es de lo que hablan: qué se hace con tus datos y
    // a quién se escribe. Hacen falta el día que se use la ficha de la App Store
    // (`docs/despliegue-cloudflare.md` §8.4), y no cuestan un apartado.
    cuerpo.append(apartado('Tu cuenta', (dentro) => {
      dentro.append(el('div', { class: 'acciones' }, [
        el('button', {
          class: 'boton crecer', 'data-tono': 'peligro', type: 'button',
          onclick: () => pedirSalir(),
        }, [demostracion ? 'Salir de la demostración' : 'Cerrar sesión']),
      ]));

      // La baja no está en la demostración porque allí no hay cuenta que dar de
      // baja: nada de lo que se ve ha salido nunca de este navegador.
      if (!demostracion) {
        dentro.append(el('button', {
          class: 'enlace-discreto', type: 'button',
          onclick: () => confirmarBaja(),
        }, ['Eliminar mi cuenta']));
      }

      dentro.append(bloqueLegal());
    }, { icono: 'persona' }));
  }, [], { clave: 'ajustes', otraVez: abrirAjustes });
}

/** El apartado, en su propia pantalla. Cada uno se escribe solo y sabe lo que
 *  tiene a medias —una comprobación en marcha, un permiso a medio dar—, así que
 *  no se repinta desde fuera. */
const apartado = (titulo, construir, opciones) => filaConFlecha(
  titulo, () => abrirPantalla(titulo, construir, [], { clave: `ajustes:${titulo}` }), opciones,
);

/**
 * Ideas sobre la propia aplicación, apuntadas desde el móvil.
 *
 * Llegan andando por la calle, que es donde se usa esto y donde no está el
 * ordenador. Sin un sitio donde dejarlas, lo único que se podía hacer con una
 * era acordarse hasta volver a sentarse, que es un filtro que conserva las que
 * se te ocurren dos veces y pierde las demás.
 *
 * **Y son una fila, no una nota en este teléfono.** La versión fácil habría sido
 * `localStorage` —sin tabla, sin migración y sin despliegue para un cuaderno—,
 * y es la que `meeting-ops-air` construyó primero y luego deshizo, con el
 * argumento que nos ahorra repetirlo: sobre una idea de la aplicación se actúa
 * en otra máquina, y una nota que esa máquina no puede leer es una nota sobre la
 * que se actúa cuando alguien se acuerda de copiarla. El transporte era una
 * persona. Aquí es peor todavía, porque quien lee este repositorio no ve el
 * teléfono de nadie.
 *
 * Viaja por el contrato que ya hay —`guardar('mejora', …)` y la cola de
 * siempre—, y no por una ruta propia: una ruta propia haría esperar a esta
 * pantalla, o pediría su propia cola, reintento e idempotencia, que es el motor
 * de sincronización escrito una segunda vez para un cuaderno.
 *
 * No pasa por la visibilidad: una mejora no tiene destinatario, así que no hay
 * de quién ocultarla. La ven los cuatro.
 */
/**
 * Lo que cabe en una mejora.
 *
 * El mismo número que comprueba el Worker (`TOPE_DE_MEJORA` en
 * `api/src/repositorio.js`). Aquí corta antes de guardar y allí rechaza, que es
 * lo que hace que siga siendo verdad cuando el que escribe no es esta pantalla.
 */
const TOPE_DE_MEJORA = 2000;

const mejorasPorHacer = () => (instantanea()?.mejoras || [])
  .filter((m) => m.activo !== 0 && m.activo !== false && !m.hecho).length;

function bloqueDeMejoras(seccion, cuenta = null) {
  const lista = el('div', { class: 'grupo' });
  const alPie = el('p', { class: 'pista' });

  /**
   * Las de la casa, lo que falta arriba y lo hecho al final.
   *
   * Es el orden de «Llevar» en Sitios y por la misma razón: una lista que se
   * mira para saber qué queda no debe empezar por lo que ya no queda. Dentro de
   * cada mitad, las más nuevas primero, sobre cuándo se tuvo la idea y no sobre
   * cuándo se le arregló una errata.
   */
  const pintar = () => {
    const mejoras = (instantanea()?.mejoras || [])
      .filter((m) => m.activo !== 0 && m.activo !== false)
      .sort((a, b) => (hecha(a) === hecha(b)
        ? String(b.creado_en || '').localeCompare(String(a.creado_en || ''))
        : hecha(a) - hecha(b)));

    vaciar(lista);
    if (!mejoras.length) {
      lista.append(el('p', { class: 'pista', texto: 'Ideas sobre esta aplicación.' }));
      alPie.textContent = 'Las ve toda la casa.';
      if (cuenta) cuenta.textContent = '';
      return;
    }
    for (const mejora of mejoras) lista.append(filaDeMejora(mejora, pintar));

    // Lo que quedan por hacer, que es lo que se viene a mirar. Y quién las ve,
    // que es la pregunta que esta pantalla no contestaba en ningún sitio: una
    // mejora que apuntas se le aparece a los otros tres y nada lo insinuaba.
    const quedan = mejoras.filter((m) => !hecha(m)).length;
    alPie.textContent = quedan
      ? `${quedan} sin hacer. Las ve toda la casa.`
      : 'Todas hechas. Las ve toda la casa.';
    if (cuenta) cuenta.textContent = quedan ? String(quedan) : '';
  };

  const abrirMejora = (mejora = null) => {
    const texto = el('textarea', { rows: '4', spellcheck: 'true', maxlength: String(TOPE_DE_MEJORA) });
    texto.value = mejora?.texto || '';

    abrirFormulario(mejora ? 'Mejora' : 'Apuntar una idea', (cuerpo) => {
      cuerpo.append(campo('Qué se te ha ocurrido', texto));

      const verbos = [
        el('button', {
          class: 'boton crecer', type: 'button',
          onclick: async () => {
            // Cortado aquí y comprobado en el Worker por el mismo número. Sin
            // tope, un pegado largo entra en la instantánea de los cuatro y se
            // descarga en cada sincronización, para siempre.
            const dicho = texto.value.trim().slice(0, TOPE_DE_MEJORA);
            if (!dicho) { avisar('Escribe algo'); texto.focus(); return; }
            await guardar('mejora', mejora?.id || nuevoId(), {
              texto: dicho,
              autor_id: sesionActual?.persona?.id || null,
            });
            cerrarFormulario();
            pintar();
          },
        }, [mejora ? 'Guardar' : 'Crear']),
      ];

      // Copiar se queda, y es de la mejora y no de la lista: una idea se pega en
      // la conversación que va sobre esa idea, y eso no es sincronizar.
      //
      // Y lo dice en su propio botón durante dos segundos, no en un aviso
      // flotante: la respuesta se quiere donde el dedo ya está. El formulario
      // sobrevive al repintado de la pantalla de detrás, así que el nodo sigue
      // ahí cuando vence el plazo.
      if (mejora) {
        const copia = el('button', {
          class: 'boton', 'data-tono': 'discreto', type: 'button',
          onclick: async () => {
            const hecho = await copiar(mejora.texto);
            copia.textContent = hecho ? 'Copiada' : 'No se ha podido';
            copia.disabled = true;
            setTimeout(() => { copia.textContent = 'Copiar'; copia.disabled = false; }, 2000);
          },
        }, ['Copiar']);
        verbos.push(copia);
      }

      cuerpo.append(el('div', { class: 'acciones' }, verbos));

      if (mejora) {
        cuerpo.append(el('button', {
          class: 'boton', 'data-tono': 'peligro', type: 'button',
          onclick: () => confirmarQuitar(mejora),
        }, ['Quitar']));
      }
    });

    // Apuntar una idea es el gesto que más se repite de este apartado, y sin
    // esto cuesta un toque de más.
    enfocarAlAbrir(texto);
  };

  /**
   * La pregunta antes de quitar, en hoja y no en un `confirm()` nativo —era el
   * único de la aplicación—. La frase dice a quién afecta: cualquiera puede
   * quitar la de cualquiera —es una lista de la casa y no un cuaderno personal,
   * y por eso no hay comprobación de autoría en ninguno de los dos lados—, y
   * eso hay que decirlo antes y no descubrirlo después.
   */
  const confirmarQuitar = (mejora) => {
    abrirHoja('Quitar la mejora', (cuerpo) => {
      cuerpo.append(el('p', { texto: 'Se va de la lista de toda la casa, la haya apuntado quien la haya apuntado.' }));
      cuerpo.append(el('div', { class: 'acciones' }, [
        el('button', {
          class: 'boton crecer', 'data-tono': 'peligro', type: 'button',
          onclick: async () => {
            await retirar('mejora', mejora.id);
            cerrarHoja();
            cerrarFormulario();
            pintar();
            avisar('Mejora quitada');
          },
        }, ['Quitar']),
        el('button', {
          class: 'boton crecer', 'data-tono': 'discreto', type: 'button',
          onclick: cerrarHoja,
        }, ['Cancelar']),
      ]));
    });
  };

  pintar();
  seccion.append(
    lista,
    el('div', { class: 'acciones' }, [
      el('button', {
        class: 'boton crecer', type: 'button', onclick: () => abrirMejora(),
      }, ['Apuntar una idea']),
    ]),
    alPie,
  );

  /**
   * Una mejora, con su visto delante.
   *
   * El visto es el de «Llevar» en Sitios: tacha, baja al final lo tachado y se
   * deshace tocando otra vez. No guarda quién ni cuándo a propósito —eso sería
   * un registro de trabajo, y esto es una lista de la compra—. Y va aparte del
   * cuerpo de la tarjeta porque tocar el texto abre la mejora: dos destinos en
   * una fila, como en la lista de la compra.
   */
  function filaDeMejora(mejora, alVolver) {
    const visto = el('button', {
      class: 'mejora-visto', type: 'button',
      'aria-pressed': hecha(mejora) ? 'true' : 'false',
      'aria-label': hecha(mejora) ? 'Deshacer' : 'Darla por hecha',
      onclick: async (evento) => {
        evento.stopPropagation();
        await guardar('mejora', mejora.id, { hecho: hecha(mejora) ? 0 : 1 });
        alVolver();
      },
    }, [icono('visto')]);

    const cuerpo = el('button', {
      class: 'mejora-cuerpo', type: 'button', onclick: () => abrirMejora(mejora),
    }, [
      // El texto entero y sin recortar: es lo único que la fila tiene que decir.
      el('p', { class: 'mejora-texto', texto: mejora.texto }),
      el('p', { class: 'mejora-firma', texto: firmaDeMejora(mejora) }),
    ]);

    return el('div', { class: 'tarjeta mejora', 'data-hecha': hecha(mejora) ? 'si' : null },
      [visto, cuerpo]);
  }
}

/**
 * Claude: el enlace de cada uno para conectarlo a la agenda.
 *
 * Con él, Claude consulta la agenda y apunta cosas en nombre de quien lo creó
 * —«el miércoles que viene, médico de Lío»— con lo que esa cuenta ve y puede
 * escribir, y nada más (`api/src/asistente.js`). La dirección es la credencial,
 * así que aquí se trata como una contraseña: se pide al desplegar el apartado y
 * no se guarda en el aparato, y rehacerla o quitarla deja de valer en el acto la
 * que hubiera. Por eso esas dos preguntan antes, y en el propio apartado: una
 * hoja aparte se comería Ajustes y habría que volver a buscar dónde estaba uno.
 */
function bloqueDeClaude(seccion) {
  const cuerpo = el('div', { class: 'grupo' });
  let enlace = null;
  let pedido = false;
  let fallo = null;
  // Qué se está preguntando: 'rehacer', 'quitar' o nada.
  let pregunta = null;

  const conBoton = (texto, hacer, { tono = null, crecer = true } = {}) => el('button', {
    class: crecer ? 'boton crecer' : 'boton', 'data-tono': tono, type: 'button',
    onclick: (evento) => hacer(evento.currentTarget),
  }, [texto]);

  const ocupado = (boton, texto) => { boton.disabled = true; boton.textContent = texto; };

  async function crear(boton) {
    ocupado(boton, 'Creando…');
    try {
      enlace = await crearEnlaceDeClaude();
      pregunta = null;
      toque('media');
    } catch (error) {
      avisar(`No se ha podido crear: ${error.message}`);
    }
    pintar();
  }

  async function quitar(boton) {
    ocupado(boton, 'Quitando…');
    try {
      await quitarEnlaceDeClaude();
      enlace = null;
      pregunta = null;
      avisar('Enlace quitado: Claude ya no entra con él');
    } catch (error) {
      avisar(`No se ha podido quitar: ${error.message}`);
    }
    pintar();
  }

  /** Lo que se sabe de su uso, que es lo que dice si Claude llegó a conectarse. */
  const usoDe = () => (enlace.usado_en
    ? `Claude lo usó por última vez ${formatearHace(new Date(enlace.usado_en))}.`
    : 'Claude todavía no lo ha usado.');

  function pintar() {
    vaciar(cuerpo);
    if (fallo) {
      cuerpo.append(
        el('p', { class: 'pista', 'data-tono': 'aviso', texto: `No se ha podido leer el enlace: ${fallo}` }),
        el('div', { class: 'acciones en-su-sitio' }, [conBoton('Volver a intentarlo', () => cargar())]),
      );
      return;
    }
    if (!enlace) {
      cuerpo.append(el('div', { class: 'acciones en-su-sitio' }, [conBoton('Crear mi enlace', crear)]));
      return;
    }

    // Copiar lo dice en su propio botón durante dos segundos, como en Mejoras:
    // la respuesta se quiere donde el dedo ya está.
    const copia = conBoton('Copiar', async (boton) => {
      const hecho = await copiar(enlace.url);
      ocupado(boton, hecho ? 'Copiado' : 'No se ha podido');
      setTimeout(() => { boton.textContent = 'Copiar'; boton.disabled = false; }, 2000);
    });
    cuerpo.append(
      el('p', { class: 'enlace-claude', texto: enlace.url }),
      el('div', { class: 'acciones en-su-sitio' }, [
        copia,
        // Compartir es para llevarlo al ordenador, que es donde se añade el conector.
        conBoton('Compartir', () => compartir({ titulo: 'Enlace de la agenda para Claude', texto: enlace.url }), { tono: 'discreto' }),
      ]),
      el('p', { class: 'pista', texto: usoDe() }),
      el('p', {
        class: 'pista',
        texto: 'En Claude: Configuración › Conectores › Añadir conector personalizado, y pega el enlace. '
          + 'Quien lo tenga entra como tú: no se lo pases a nadie.',
      }),
    );

    if (pregunta) {
      cuerpo.append(
        el('p', {
          texto: pregunta === 'rehacer'
            ? 'El enlace de ahora dejará de valer y habrá que pegar el nuevo en Claude.'
            : 'Claude dejará de poder consultar, apuntar, cambiar y borrar con tu cuenta.',
        }),
        el('div', { class: 'acciones en-su-sitio' }, [
          pregunta === 'rehacer'
            ? conBoton('Hacer otro', crear, { tono: 'peligro' })
            : conBoton('Quitar', quitar, { tono: 'peligro' }),
          conBoton('Cancelar', () => { pregunta = null; pintar(); }, { tono: 'discreto' }),
        ]),
      );
      return;
    }
    cuerpo.append(el('div', { class: 'acciones en-su-sitio' }, [
      el('button', { class: 'enlace-discreto', type: 'button', onclick: () => { pregunta = 'rehacer'; pintar(); } }, ['Hacer otro']),
      el('button', { class: 'enlace-discreto', type: 'button', onclick: () => { pregunta = 'quitar'; pintar(); } }, ['Quitar']),
    ]));
  }

  async function cargar() {
    pedido = true;
    fallo = null;
    vaciar(cuerpo);
    cuerpo.append(el('p', { class: 'pista', texto: 'Buscando tu enlace…' }));
    try {
      enlace = await leerEnlaceDeClaude();
    } catch (error) {
      fallo = error.message;
    }
    pintar();
  }

  seccion.append(
    el('p', {
      class: 'pista',
      texto: 'Con un enlace tuyo, Claude consulta la agenda y apunta cosas por ti: «el miércoles que viene, médico '
        + 'de Lío», «apunta para Ana una idea de regalo». Ve lo mismo que ves tú, y nada más.',
    }),
    cuerpo,
  );

  // Se pide al desplegar y no al abrir Ajustes: es una credencial, y no tiene
  // por qué viajar cada vez que alguien entra aquí a cambiar el tema. El
  // apartado todavía no existe mientras se construye su cuerpo; existe en
  // cuanto `acordeon` termina, que es antes de esta microtarea.
  queueMicrotask(() => {
    const apartado = seccion.closest('details');
    if (!apartado) { cargar(); return; }
    apartado.addEventListener('toggle', () => { if (apartado.open && !pedido) cargar(); });
  });
}

/** Una mejora dada por hecha. El Worker manda booleano y `guardar` deja el 1. */
function hecha(mejora) {
  return mejora.hecho === true || mejora.hecho === 1;
}

/**
 * Quién la puso y, **solo si ya no es de hoy**, cuándo.
 *
 * Es la regla de `firmaDeApunte` en `sitios.js`, y lo que gana no es sitio: una
 * fecha escrita solo cuando dice algo se lee, y una columna de fechas iguales
 * no. Antes salía en ISO —`2026-08-01`—, que no es como escribe fechas ninguna
 * otra pantalla de esta aplicación.
 */
function firmaDeMejora(mejora) {
  const quien = (instantanea()?.personas || []).find((p) => p.id === mejora.autor_id)?.nombre || null;
  if (!quien) return '';
  const cuando = formatearHace(mejora.creado_en);
  const deHoy = !cuando || cuando.startsWith('hoy') || cuando.startsWith('hace') || cuando === 'ahora mismo';
  return deHoy ? quien : `${quien}, ${cuando}`;
}

/**
 * La configuración de la inteligencia artificial: la clave, el modelo y las
 * instrucciones de lo que la agenda le pide.
 *
 * La clave y el modelo son de la instalación entera y no de una función: lo
 * que venga después tira de los mismos. Por eso el apartado se llama por la
 * herramienta y no por el uso, y las instrucciones van dentro, una por función.
 *
 * Solo para administradores, y solo de escritura: la clave se guarda en el
 * servidor y de vuelta llegan sus cuatro últimos caracteres, lo justo para
 * reconocer cuál está puesta sin poder copiarla de esta pantalla.
 *
 * El botón de probar existe porque un fallo aquí es invisible desde la agenda
 * —el día se comparte igual, tal cual— y sin verlo no hay manera de saber si es
 * la clave, el modelo o la instrucción.
 */
function bloqueDeRedaccion(seccion) {
  seccion.append(el('p', { class: 'pista', texto: 'Cargando…' }));

  leerAjustesDeIa()
    .then((ajustes) => {
      vaciar(seccion).append(...formularioDeRedaccion(ajustes));
      agruparCampos(seccion);
    })
    .catch((error) => {
      vaciar(seccion).append(
        el('p', { class: 'pista', texto: `No he podido leer los ajustes: ${error.message}` }),
      );
    });
}

/** Los siete encargos, con lo que conviene saber antes de reescribir cada uno. */
const ENCARGOS = [
  {
    id: 'instruccion',
    nombre: 'Contar los días',
    pista: 'Lo que se le pide al modelo. Los eventos se los da la agenda aparte; aquí va solo el encargo.',
  },
  {
    id: 'regalo',
    nombre: 'Proponer un regalo',
    pista: 'Se pide una tanda de cinco, y la agenda espera una por línea: si reescribes esto, conserva esa forma. Lo que se sabe de la persona —su edad, lo que ha pedido, lo que ya tiene apuntado y lo que recibió— se lo da aparte. Vacío, vuelve el encargo de origen.',
  },
  {
    id: 'felicitacion',
    nombre: 'Felicitar un cumpleaños',
    pista: 'También en tandas de cinco, una por línea, y es el único encargo con emojis: el texto se copia y se pega en un WhatsApp. Se le dan el nombre, los años que cumple y lo que hay apuntado de esa persona; los regalos no, porque quien lo lea es quien cumple. Vacío, vuelve el encargo de origen.',
  },
  {
    id: 'apunte',
    nombre: 'Apuntar cosas de un sitio',
    pista: 'También en tandas de cinco, con el porqué detrás de la raya: el porqué es lo que se guarda como detalle del apunte, y es lo que separa una lista de obviedades de algo que aporta. Se le dan el sitio, de qué clase se le pide, lo que ya hay apuntado ahí y quiénes son de casa. Vacío, vuelve el encargo de origen.',
  },
  {
    id: 'chispa',
    nombre: 'La frase del día',
    pista: 'El único encargo que nadie pide: sale solo al abrir, una vez al día, y se pasa a la siguiente tocándola. También en tandas de cinco, una por línea: se piden de golpe y el teléfono las va enseñando, así que si reescribes esto conserva esa forma. Se le dan el día, lo que hay apuntado hoy, lo que viene en la semana y un tema sacado al azar de lo que esta casa hace de verdad. Aquí es donde se sube o se baja el nivel de guasa, y donde conviene dejarle prohibidos los tacos y las exclamaciones —sin decírselo se suelta— y prohibido nombrar regalos, ideas y lo que cada uno pide, que es la pantalla que se lee con alguien al lado. Vacío, vuelve el encargo de origen.',
  },
  {
    id: 'lio',
    nombre: 'La voz de Lío',
    pista: 'El único encargo que habla en primera persona: el que se queja es el perro. También en tandas de cinco, una por línea. Se le dan los dos turnos de hoy, de quién son, cuáles quedaron sin marcar y los días seguidos que lleva saliendo. Conviene dejarle claro que se queja pero no riñe de verdad —quien lo lee es quien no marcó, y lo lee desayunando— y que no invente quién lo sacó, que eso es un dato. Vacío, vuelve el encargo de origen.',
  },
  {
    id: 'cena',
    nombre: 'Proponer cenas',
    pista: 'Cinco propuestas para una noche, o una por noche al rellenar la semana: cuántas líneas se piden lo dice el material, así que conviene conservar «tantas líneas como te pidan» y la raya entre el plato y el porqué. Lo de las niñas va detrás de «| niñas:». Se le dan con qué se cocina, la dieta y la línea de las niñas, lo cenado estas dos semanas, el recetario con lo que gustó y lo que no, quién no está y, si se ha escrito, lo que hay en casa. Vacío, vuelve el encargo de origen.',
  },
];

function formularioDeRedaccion(ajustes) {
  const clave = entrada({
    type: 'password', autocomplete: 'off', spellcheck: 'false',
    placeholder: ajustes.hay_clave ? `Guardada, termina en ${ajustes.cola}` : 'sk-ant-…',
  });

  // Los modelos no se eligen: cada encargo tiene su familia y el servidor pone
  // el último de cada una. Aquí se dice cuáles son y se puede buscar ya.
  const modelos = el('div');
  const pintarModelos = (datos) => vaciar(modelos).append(
    ...datos.modelos.map((m) => el('div', { class: 'modelo-de-ia' }, [
      el('strong', { texto: m.nombre }), el('span', { class: 'pista', texto: m.para || '' }),
    ])),
    ...(datos.modelos_pendientes || []).map((m) => el('p', {
      class: 'pista', texto: `Ha salido ${m.nombre}, pero aún no contesta: se vuelve a probar mañana.`,
    })),
    el('p', {
      class: 'pista',
      texto: `Son los últimos de cada familia. Se comprueba una vez al mes y se cambian solos.${
        datos.modelos_revisados ? ` Última comprobación, ${formatearHace(new Date(datos.modelos_revisados))}.` : ''}`,
    }),
  );
  pintarModelos(ajustes);

  const traza = el('pre', { class: 'traza', hidden: true });
  const contar = (texto, clase = 'traza') => {
    traza.className = clase;
    traza.textContent = texto;
    traza.hidden = false;
  };

  const guardar = el('button', { class: 'boton crecer', type: 'button' }, ['Guardar']);
  const probar = el('button', { class: 'boton', 'data-tono': 'discreto', type: 'button' }, ['Probar']);
  const buscar = el('button', { class: 'boton', 'data-tono': 'discreto', type: 'button' }, ['Buscar modelos nuevos']);

  const conBotonesQuietos = async (activo, trabajo) => {
    const antes = activo.textContent;
    for (const boton of [guardar, probar, buscar]) boton.disabled = true;
    activo.textContent = 'Un momento…';
    try {
      await trabajo();
    } finally {
      activo.textContent = antes;
      for (const boton of [guardar, probar, buscar]) boton.disabled = false;
    }
  };

  guardar.onclick = () => conBotonesQuietos(guardar, async () => {
    try {
      // La clave solo se manda si se ha escrito una: el campo en blanco no borra
      // la que hay.
      const guardado = await guardarAjustesDeIa({
        clave: clave.value.trim() || undefined,
      });
      clave.value = '';
      clave.placeholder = guardado.hay_clave ? `Guardada, termina en ${guardado.cola}` : 'sk-ant-…';
      avisar('Guardado');
      refrescar();
    } catch (error) {
      contar(`No he podido guardar: ${error.message}`, 'traza mal');
    }
  });

  probar.onclick = () => conBotonesQuietos(probar, async () => {
    try {
      const resultado = await probarRedaccion(iso(hoy()));
      contar(resumenDeLaPrueba(resultado), resultado.texto ? 'traza bien' : 'traza mal');
    } catch (error) {
      contar(`No he podido probar: ${error.message}`, 'traza mal');
    }
  });

  buscar.onclick = () => conBotonesQuietos(buscar, async () => {
    try {
      pintarModelos(await revisarModelosDeIa());
      avisar('Comprobado');
    } catch (error) {
      contar(`No he podido buscarlos: ${error.message}`, 'traza mal');
    }
  });

  // La fecha la escribe SQLite, «AAAA-MM-DD HH:MM:SS» y en UTC sin decirlo.
  return [
    campo('Clave', clave, ajustes.guardada_en ? `Guardada ${formatearHace(new Date(`${ajustes.guardada_en.replace(' ', 'T')}Z`))}. Vacía, no cambia.` : 'La de Anthropic. Vale para los siete encargos.'),
    el('div', { class: 'acciones en-su-sitio' }, [guardar, probar]),
    traza,
    el('p', { class: 'grupo-titulo', texto: 'Modelos' }),
    modelos,
    ...(ajustes.hay_clave ? [el('div', { class: 'acciones en-su-sitio' }, [buscar])] : []),
    el('p', { class: 'grupo-titulo', texto: 'Lo que se le pide' }),
    ...ENCARGOS.map(({ id, nombre, pista }) => filaConFlecha(nombre, () => abrirEncargo(ajustes, id, nombre, pista))),
    el('p', { class: 'pista', texto: '«Probar» cuenta el día de hoy, que es lo que comprueba que la clave responde, y de paso pregunta a los tres modelos.' }),
  ];
}

/**
 * Un encargo en su hoja, y no los siete seguidos: cada uno son veinte líneas y
 * se viene a cambiar uno. Se guarda él solo; el Worker deja los demás como
 * estaban.
 */
function abrirEncargo(ajustes, id, nombre, pista) {
  const texto = el('textarea', { rows: '12', spellcheck: 'false', 'aria-label': nombre });
  texto.value = ajustes[id] || '';
  abrirFormulario(nombre, (cuerpo) => {
    const guardar = el('button', {
      class: 'boton crecer', type: 'button',
      onclick: async () => {
        guardar.disabled = true;
        try {
          Object.assign(ajustes, await guardarAjustesDeIa({ [id]: texto.value.trim() }));
          cerrarFormulario();
          avisar('Guardado');
        } catch (error) {
          avisar(`No he podido guardar: ${error.message}`);
          guardar.disabled = false;
        }
      },
    }, ['Guardar']);
    cuerpo.append(campo('Instrucción', texto, pista), el('div', { class: 'acciones' }, [
      guardar,
    ]));
  });
}

/** El resultado de probar, con un renglón por intento: modelo, código, tiempo y
 *  el mensaje de error tal como lo devuelve la API. */
function resumenDeLaPrueba(resultado) {
  const renglones = (resultado.intentos || []).map((intento) => {
    const partes = [intento.modelo, intento.estado ? `HTTP ${intento.estado}` : 'sin respuesta'];
    if (intento.ms !== null && intento.ms !== undefined) partes.push(`${intento.ms} ms`);
    if (intento.tipo) partes.push(intento.tipo);
    if (intento.mensaje) partes.push(intento.mensaje);
    return `· ${partes.join(' · ')}`;
  });

  // Lo que el servidor no ha sabido resolver va primero, porque no es un fallo
  // del modelo y no se descubre leyendo el texto: es un evento que el
  // dispositivo compone y que aquí no se reconoce, y el mensaje sale corto sin
  // que nadie lo note.
  if (resultado.omitidos?.length) {
    renglones.unshift(`⚠ sin resolver: ${resultado.omitidos.join(', ')}`, '');
  }

  if (resultado.texto) {
    return [`Ha contestado ${resultado.modelo}:`, '', resultado.texto, '', ...renglones].join('\n');
  }
  return [resultado.motivo || 'no ha salido', '', ...renglones].join('\n');
}

/**
 * Enlaces a la política de privacidad y al soporte.
 *
 * Van al dominio público y en pestaña nueva a propósito. Dentro de la cáscara,
 * navegar a otra página se llevaría por delante la aplicación —no hay barra de
 * direcciones ni botón de volver—, mientras que un enlace externo lo abre el
 * sistema en Safari y la agenda se queda donde estaba.
 */
function bloqueLegal() {
  const sitio = (configuracion.redireccion || window.location.origin).replace(/\/$/, '');
  const enlace = (ruta, texto) => el('a', {
    class: 'enlace-discreto', href: `${sitio}${ruta}`, target: '_blank', rel: 'noopener',
  }, [texto]);

  return el('p', { class: 'pista' }, [
    enlace('/privacidad', 'Privacidad'),
    ' · ',
    enlace('/soporte', 'Ayuda y contacto'),
  ]);
}

/**
 * Eliminar la cuenta: qué se va, qué se queda y una confirmación.
 *
 * Tiene que poder hacerse desde aquí y sin escribir a nadie —es la directriz
 * 5.1.1(v) de la App Store—, pero también tiene que contar la verdad. En un
 * registro compartido, «mi cuenta» y «yo» no son lo mismo: se va el acceso, y
 * quien se queda es la persona, con su cumpleaños y sus regalos, porque eso lo
 * escribió el hogar y no es de uno solo.
 */
function confirmarBaja() {
  const persona = sesionActual?.persona;

  abrirHoja('Eliminar mi cuenta', (cuerpo) => {
    cuerpo.append(el('p', {
      texto: 'Se elimina tu acceso a la agenda: el vínculo con tu Apple ID, tus dispositivos, tus avisos y los permisos que tengas concedidos. Se avisa además a Apple para que deje de reconocer esta aplicación entre las tuyas.',
    }));
    cuerpo.append(el('p', {
      class: 'pista',
      texto: `Seguirás en la familia como ${persona?.nombre || 'miembro'} sin cuenta: tu cumpleaños, los regalos y lo que otras personas hayan escrito contigo se quedan, porque son del hogar y no solo tuyos. Para volver a entrar, alguien con permisos de administración tendrá que vincularte de nuevo.`,
    }));

    if (persona?.rol === 'administrador') {
      cuerpo.append(el('p', {
        class: 'pista', 'data-tono': 'aviso',
        texto: 'Tienes permisos de administración. Si eres la única persona que los tiene, después de esto no quedará nadie que pueda vincular cuentas desde la aplicación.',
      }));
    }

    // El verbo delante y «Cancelar» a su derecha, como en todas las hojas: la
    // confirmación no es una figura aparte del formulario.
    cuerpo.append(el('div', { class: 'acciones' }, [
      el('button', {
        class: 'boton crecer', 'data-tono': 'peligro', type: 'button',
        onclick: (evento) => ejecutarBaja(evento.currentTarget),
      }, ['Eliminar mi cuenta']),
      el('button', {
        class: 'boton crecer', 'data-tono': 'discreto', type: 'button', onclick: () => cerrarHoja(),
      }, ['Cancelar']),
    ]));
  });
}

async function ejecutarBaja(boton) {
  boton.disabled = true;
  boton.textContent = 'Eliminando…';

  try {
    // El código de autorización es lo único con lo que el Worker puede pedirle
    // a Apple que revoque el vínculo. Si no se consigue —hoja cancelada, cáscara
    // antigua sin el complemento—, la baja sigue: lo que no puede pasar es que
    // alguien se quede sin poder darse de baja.
    const codigo = await codigoDeAutorizacion(configuracion);
    await eliminarLaCuenta(configuracion, sesionActual.token, codigo);
    await salir();
    avisar('Cuenta eliminada');
  } catch (error) {
    boton.disabled = false;
    boton.textContent = 'Eliminar mi cuenta';
    avisar(error.message || 'No se ha podido eliminar la cuenta.');
  }
}

/** Cerrar la sesión borra también lo que aún no ha subido: si hay algo, se dice
 *  antes, que sin red es cuando pasa y cuando no se ve. */
async function pedirSalir() {
  const quedan = await cuantosPendientes();
  if (!quedan) { await salir(); return; }
  abrirHoja('¿Cerrar la sesión?', (cuerpo) => {
    cuerpo.append(
      el('p', {
        class: 'pista',
        texto: `${quedan === 1 ? 'Hay un cambio' : `Hay ${quedan} cambios`} sin subir en este teléfono. Al cerrar la sesión se ${quedan === 1 ? 'pierde' : 'pierden'}.`,
      }),
      el('div', { class: 'acciones' }, [
        el('button', {
          class: 'boton crecer', 'data-tono': 'peligro', type: 'button',
          onclick: () => { cerrarHoja(); salir(); },
        }, ['Cerrar sesión']),
        el('button', { class: 'boton', 'data-tono': 'discreto', type: 'button', onclick: cerrarHoja }, ['Cancelar']),
      ]),
    );
  });
}

/**
 * Cierra la sesión y devuelve a la pantalla de acceso.
 *
 * Se borra todo lo local, y no solo la credencial: la instantánea pertenece a
 * un titular concreto y no debe sobrevivir a un cambio de persona. `detener`
 * deja además el motor sin oyentes ni suscriptores, que es lo que permite
 * volver a la pantalla de acceso sin recargar la página.
 */
async function salir() {
  vaciarPila();
  // El teléfono se queda mudo del todo: el token de avisos se da de baja
  // mientras la credencial todavía vale, y los recordatorios locales se
  // cancelan, porque su texto sale de una agenda que este aparato deja de
  // poder ver y seguirían sonando sesenta días.
  if (estado().estado !== 'demostracion') {
    localStorage.removeItem(CLAVE_AVISOS);
    await darDeBajaLosAvisos().catch(() => {});
  }
  await cancelarRecordatorios();
  detener();
  await olvidarTodo();
  borrarSesion();
  sesionActual = null;
  pestana = 'semana';
  reiniciarHoy(); reiniciarAgenda(); reiniciarRegalos(); reiniciarSitios(); reiniciarFamilia(); reiniciarCenas();
  document.getElementById('aplicacion').hidden = true;
  mostrarAcceso();
}

/**
 * El estado de la sincronización, que era un punto en la cabecera.
 *
 * El punto se retiró de arriba: llevaba el estado en su color y estaba «al día»
 * el 99 % del tiempo, ocupando la esquina que peor alcanza el pulgar para no
 * contar nada. Aquí abajo puede decirlo con todas sus palabras.
 *
 * **La línea es a la vez el dato y el verbo**, igual que la de la versión: se
 * lee cuándo fue la última buena y, al tocarla, sincroniza contando por dónde
 * va. Un botón aparte diciendo «Sincronizar ahora» pediría sitio para algo que
 * la aplicación ya hace sola cada vez que se abre.
 *
 * Y la fecha va escrita en palabras —«hoy a las 14:03»— y no en cifras: es un
 * dato que se lee para tranquilizarse, y «hoy» tranquiliza de un vistazo
 * mientras que una fecha completa hay que descifrarla para llegar a lo mismo.
 */
/** Lo que se lleva al portapapeles: el motivo y lo mínimo que lo sitúa. */
function informeDelFallo(situacion) {
  return [
    `Agenda ${VERSION_APP} · ${TEXTO_SINCRONIZACION[situacion.estado] || situacion.estado}`,
    situacion.motivo || '(sin motivo)',
    // El mensaje tal cual lo dio el navegador, cuando no es el mismo que se
    // enseña: eso es lo que se busca en un motor y lo que reconoce quien pueda
    // arreglarlo. En la pantalla estorba; en lo que se pega, no.
    situacion.detalle && situacion.detalle !== situacion.motivo ? situacion.detalle : null,
    situacion.porSubir ? `Por subir: ${situacion.porSubir}` : null,
    `API: ${configuracion.api || '(sin configurar)'}`,
    situacion.ultima ? `Última correcta: ${formatearHace(situacion.ultima)}` : 'Nunca ha llegado a sincronizar',
  ].filter(Boolean).join('\n');
}

function bloqueDeSincronizacion(dentro) {
  const progreso = el('ul', { class: 'progreso' });
  const linea = el('p', { class: 'pista' });
  const version = el('p', { class: 'pista' });

  const paso = (texto, estadoPaso) => el('li', { 'data-estado': estadoPaso }, [
    el('span', {
      class: 'progreso-marca',
      texto: { hecho: '✓', curso: '·', fallo: '×' }[estadoPaso] || '·',
    }),
    texto,
  ]);

  /**
   * El renglón del fallo, tocable para llevárselo.
   *
   * Un mensaje de TLS o un número de la API no se transcriben a mano desde un
   * teléfono, y son justo lo que hay que enseñarle a quien pueda arreglarlo. Se
   * copia el motivo con lo que lo sitúa —qué versión, contra qué API y cuándo
   * fue la última correcta—, que es lo que evita la ronda de preguntas
   * siguiente. El token no entra: no hace falta para nada de esto.
   */
  const pasoQueSeCopia = (texto, informe) => {
    const renglon = paso(texto, 'fallo');
    renglon.dataset.copiable = 'si';
    renglon.title = 'Tócalo para copiarlo';
    renglon.onclick = async () => {
      avisar(await copiar(informe) ? 'Copiado' : 'No se ha podido copiar');
    };
    return renglon;
  };

  const escribirLinea = () => {
    const situacion = estado();
    linea.textContent = situacion.ultima
      ? `Última actualización: ${formatearHace(situacion.ultima)}.`
      : 'Todavía no se ha podido actualizar.';
    if (situacion.porSubir) {
      linea.textContent += situacion.porSubir === 1
        ? ' Queda 1 cambio guardado en este teléfono, que se subirá solo.'
        : ` Quedan ${situacion.porSubir} cambios guardados en este teléfono, que se subirán solos.`;
    }
  };

  /**
   * Qué versión hay puesta.
   *
   * En el navegador no hay bundle que actualizar —la versión es la que sirva
   * Pages en cada recarga—, así que se dice y ya: prometer una comprobación que
   * solo puede contestar «aquí no hay nada que actualizar» sería ruido.
   */
  const escribirVersion = () => {
    if (!esNativo()) {
      version.textContent = 'Estás en la versión web, que se actualiza sola al recargar.';
      return;
    }
    version.textContent = 'Comprobando la versión…';
    versionInstalada().then((cual) => {
      version.textContent = cual ? `Versión instalada: ${cual}.` : 'Versión instalada: la de origen.';
    });
  };

  // Cada fase cierra la anterior, de modo que la lista se lee de arriba abajo
  // como lo que ha ido pasando y no como una promesa de lo que pasará.
  const RELATO = {
    comprobando: () => [paso('Buscando si hay versión nueva…', 'curso')],
    'al-dia': ({ version: cual }) => [
      paso('Buscada la última versión', 'hecho'),
      paso(`Ya tienes lo último${cual ? ` (${cual})` : ''}`, 'hecho'),
    ],
    'hay-version': ({ version: cual }) => [
      paso('Buscada la última versión', 'hecho'),
      paso(`Hay una versión nueva: ${cual}`, 'hecho'),
    ],
    descargando: ({ version: cual, porcentaje }) => [
      paso('Buscada la última versión', 'hecho'),
      paso(`Hay una versión nueva: ${cual}`, 'hecho'),
      paso(
        porcentaje === undefined || porcentaje === null
          ? 'Descargando…'
          : `Descargando… ${Math.round(porcentaje)} %`,
        'curso',
      ),
    ],
    instalando: ({ version: cual }) => [
      paso('Buscada la última versión', 'hecho'),
      paso(`Hay una versión nueva: ${cual}`, 'hecho'),
      paso('Descargada', 'hecho'),
      paso('Instalando…', 'curso'),
    ],
    descargada: ({ version: cual }) => [
      paso('Buscada la última versión', 'hecho'),
      paso(`Versión ${cual} instalada`, 'hecho'),
      paso('Se aplicará al volver a abrir la aplicación', 'hecho'),
    ],
    'sin-manifiesto': () => [paso('No he podido leer si hay versión nueva', 'fallo')],
    error: ({ detalle }) => [paso(`No he podido actualizar: ${detalle || 'error'}`, 'fallo')],
    'no-aplica': () => [],
  };

  /**
   * Un botón, y hace las tres en el orden que importa.
   *
   * Los datos primero, porque es lo que se suele querer decir y es de lo que se
   * pinta el punto; los viajes en medio, porque son datos también y llegan de
   * fuera; el bundle al final, porque es lo único que no se aplica hasta volver
   * a abrir. Todo en una sola lista, que se lee de arriba abajo como lo que ha
   * ido pasando.
   *
   * Lo que ya está escrito se conserva y lo nuevo se añade detrás: sin eso, cada
   * fase borraría el relato de la anterior y el botón contaría solo su último
   * tercio.
   */
  const boton = el('button', { class: 'boton', 'data-tono': 'discreto', type: 'button' }, ['Comprobar ahora']);
  let ocupado = false;

  boton.onclick = async () => {
    if (ocupado) return;
    ocupado = true;
    boton.disabled = true;
    boton.textContent = 'Comprobando…';

    const contado = [];
    const contar = (...renglones) => {
      contado.push(...renglones);
      vaciar(progreso).append(...contado);
    };

    const faltan = ({ porSubir }) => paso(porSubir
      ? `Subiendo… ${porSubir === 1 ? 'queda 1 cambio' : `quedan ${porSubir} cambios`}`
      : 'Subiendo lo pendiente y trayendo lo nuevo…', 'curso');
    contar(faltan(estado()));
    const dejarDeContar = suscribir((_, situacion) => {
      if (situacion.estado === 'sincronizando') { contado.pop(); contar(faltan(situacion)); }
    });
    try {
      await sincronizar();
    } catch {
      /* el estado lo cuenta abajo, con su motivo */
    }
    dejarDeContar();
    const situacion = estado();
    contado.pop();
    if (situacion.estado === 'al-dia') {
      contar(paso('Subido lo que había pendiente', 'hecho'), paso('Traída y guardada la última copia', 'hecho'));
    } else {
      const dicho = situacion.motivo || TEXTO_SINCRONIZACION[situacion.estado] || situacion.estado;
      contar(pasoQueSeCopia(`No se ha podido: ${dicho}`, informeDelFallo(situacion)));
    }
    escribirLinea();

    // Con la sesión caducada no se sigue: lo que queda son dos peticiones más
    // con la misma credencial muerta, y cada una añade su propio renglón rojo
    // diciendo lo mismo con otras palabras. Quien está mirando ya va camino de
    // la pantalla de acceso, que es lo que ha hecho el suscriptor del estado.
    // Y sin conexión tampoco: lo que falta necesita la misma red que no hay.
    if (['sesion-caducada', 'sin-conexion'].includes(situacion.estado)) {
      ocupado = false;
      boton.disabled = false;
      boton.textContent = 'Comprobar ahora';
      return;
    }

    // Los viajes solo los puede traer quien administra, porque la descarga la
    // hace el servidor y esta ruta es suya (`specs/calendario-viajes.md` §9).
    // A quien no lo sea no se le cuenta un renglón que no puede tener: no es un
    // error, sencillamente no está.
    if (puedeRefrescarViajes()) {
      contar(paso('Trayendo el calendario de viajes…', 'curso'));
      try {
        const resultado = await refrescarViajes();
        contado.pop();
        contar(paso(resumenDeViajes(resultado), 'hecho'));
      } catch (error) {
        contado.pop();
        contar(paso(`No se ha podido traer el calendario: ${error.message || 'error'}`, 'fallo'));
      }
    }

    // Y el bundle. En el navegador `comprobarActualizacion` contesta
    // `no-aplica` y su relato queda vacío, de modo que la última palabra la
    // tiene la sincronización.
    if (esNativo()) {
      const yaContado = contado.length;
      const pintar = (avance) => {
        const construir = RELATO[avance.fase];
        if (!construir) return;
        contado.length = yaContado;
        contar(...construir(avance));
      };
      const resultado = await comprobarActualizacion({ alAvanzar: pintar });
      pintar(resultado);
      if (resultado.estado === 'descargada') escribirVersion();
    }

    ocupado = false;
    boton.disabled = false;
    boton.textContent = 'Comprobar ahora';
  };

  escribirLinea();
  escribirVersion();
  dentro.append(linea, version, boton, progreso);
}

/**
 * El carrusel de Novedades: una tarjeta por versión, deslizando en horizontal.
 *
 * Las cuatro últimas —la actual y las tres anteriores—, para que la pregunta
 * frecuente («¿tengo lo nuevo?», que ya contesta Sincronización) no se mezcle
 * con esta, que se lee una vez después de actualizar y no todos los días. El
 * resto de `NOVEDADES` no se enseña aquí, pero tampoco cuesta nada
 * conservarlo.
 */
/** Lo que solo ve quien administra la casa no se le anuncia a los demás. */
const novedadesDe = (todas) => todas.filter((n) => !n.soloCuaderno || hayCuaderno(ctx.vista?.datos));

function bloqueDeNovedades(dentro) {
  dentro.append(el('div', { class: 'novedades', 'aria-label': 'Qué ha cambiado, por versión' },
    novedadesDe(NOVEDADES).slice(0, 4).map((novedad) => el('div', { class: 'tarjeta novedad' }, [
      el('p', { class: 'novedad-meta', texto: [novedad.version, novedad.fecha].filter(Boolean).join(' · ') }),
      el('p', { class: 'novedad-titulo', texto: novedad.titulo }),
      ...(novedad.lineas || []).map((linea) => el('p', { class: 'pista', texto: linea })),
    ])),
  ));
}

/** Lo que trajo la descarga, en un renglón. Sin cambios se dice, que es lo más
 *  frecuente y es una respuesta tan buena como cualquier otra. */
/**
 * Lo que ha dado la lectura del feed, en una línea.
 *
 * Decía «sin cambios» tanto cuando todo estaba al día como cuando **el feed
 * venía vacío**, que son cosas distintas y desde la agenda se ven igual: no hay
 * viaje. Ahora lo primero que dice es cuántos traía el feed, que es donde
 * empieza cualquier respuesta a «¿por qué no está mi vuelo?».
 */
function resumenDeViajes(resultado) {
  if (resultado?.estado !== 'ok') return `Calendario de viajes: ${resultado?.estado || 'sin respuesta'}`;

  if (!resultado.vistos) return 'Calendario de viajes: el feed no trae ningún evento';

  const cambios = (resultado.altas || 0) + (resultado.cambios || 0) + (resultado.bajas || 0);
  const cuenta = `${resultado.vistos} en el feed`
    + (resultado.importables !== resultado.vistos ? `, ${resultado.importables} legibles` : '');
  return cambios
    ? `Calendario de viajes: ${cuenta} · ${resultado.altas || 0} nuevos, ${resultado.cambios || 0} cambios, ${resultado.bajas || 0} retirados`
    : `Calendario de viajes: ${cuenta} · sin cambios`;
}

/** Si esta persona puede disparar la descarga del calendario de viajes. */
function puedeRefrescarViajes() {
  return sesionActual?.persona?.rol === 'administrador' && estado().estado !== 'demostracion';
}

function aplicarTema(valor) {
  localStorage.setItem('agenda.tema', valor);
  if (valor === 'auto') document.documentElement.removeAttribute('data-tema');
  else document.documentElement.setAttribute('data-tema', valor);
}

aplicarTema(localStorage.getItem('agenda.tema') || 'auto');
