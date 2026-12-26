/**
 * Motor de sincronización: interfaz optimista sobre una cola persistente.
 *
 * Toda escritura se refleja de inmediato en la instantánea local y se apila en
 * la cola; la subida ocurre después, cuando hay red. No hay indicadores de
 * espera en el camino principal (specs/ux.md §1).
 *
 * La respuesta del servidor **sustituye** la instantánea local. Es lo que hace
 * que la retirada retroactiva funcione sola: cuando alguien pasa a ser
 * destinatario de un elemento que ya tenía sincronizado, la siguiente respuesta
 * sencillamente no lo trae y desaparece de su dispositivo.
 */

import { esperarEncargo } from './encargo.js';
import { cantidadEnProporcion, lineaEnProporcion } from './receta-cantidades.js';
import {
  clavesDeBytes, guardarBytes, guardarConCambios, guardarDocumento, guardarInstantanea, guardarSubida, leerBytes,
  leerCola, leerDocumento, leerInstantanea, leerSubidas, quitarBytes, quitarSubida, vaciarCola,
} from './almacen.js';
import { ahora, estaActivo, nuevoId } from './modelo.js';

const PLURAL = {
  persona: 'personas',
  atributo_persona: 'atributos_persona',
  categoria: 'categorias',
  etiqueta: 'etiquetas',
  evento: 'eventos',
  idea: 'ideas',
  ocasion: 'ocasiones',
  regalo: 'regalos',
  comentario: 'comentarios',
  paseo: 'paseos',
  trato_paseo: 'tratos_paseo',
  lugar: 'lugares',
  apunte: 'apuntes',
  voto: 'votos',
  visto: 'vistos',
  mejora: 'mejoras',
  evento_dia: 'dias_evento',
  ausencia: 'ausencias',
  trato_dia: 'tratos_dia',
  receta: 'recetas',
  cena: 'cenas',
  adjunto: 'adjuntos',
  plato: 'platos',
  compra: 'compras',
  celebracion: 'celebraciones',
  nota_celebracion: 'notas_celebracion',
  familia: 'familias',
  familia_miembro: 'familia_miembros',
};

let configuracion = { base: '', token: '', demostracion: false };
let instantaneaActual = null;
let estadoActual = {
  estado: navigator.onLine ? 'al-dia' : 'sin-conexion', ultima: null, rechazados: [], motivo: null,
};
const suscriptores = new Set();
// Un cambio que llega mientras otra sincronización está en vuelo pide otra
// vuelta al terminar: si no, se quedaba en la cola hasta el siguiente aviso.
let otraVuelta = false;
/** Cuántos cambios van en una petición. Traer una lista de familias son cientos,
 *  y cada uno son varias consultas en el Worker, que tiene un tope por petición. */
const TOPE_DE_LOTE = 40;
/** La sincronización en marcha. Quien la pide mientras tanto espera a esta. */
let enCurso = null;
/** Cuántos cambios quedan en la cola, para decirlo mientras suben. */
let porSubir = 0;
let fallosSeguidos = 0;
let reintento = null;
const ESPERAS_DE_REINTENTO = [3000, 10000, 30000, 60000];
const PLAZO_DE_PETICION = 45000;
const PLAZO_DE_SUBIDA = 120000;
/** Agotadas las esperas, y solo si queda algo por subir: con mala cobertura el
 *  teléfono no avisa de que la red ha vuelto, porque nunca dijo que se fuera. */
const ESPERA_CON_PENDIENTES = 300000;

export const instantanea = () => instantaneaActual;
export const estado = () => estadoActual;

export function suscribir(escuchador) {
  suscriptores.add(escuchador);
  return () => suscriptores.delete(escuchador);
}

function anunciar() {
  for (const escuchador of suscriptores) escuchador(instantaneaActual, estadoActual);
}

/**
 * `rechazados` son los cambios que el servidor no ha aplicado.
 *
 * Viajan con el estado porque hay que **decirlo**: la interfaz es optimista, así
 * que lo rechazado se vio guardado un momento y desaparece con la instantánea
 * siguiente. Sin aviso, eso no se lee como un error sino como que la aplicación
 * pierde cosas.
 *
 * **Y `motivo` es por qué falló, que antes se tiraba.** El error trae el estado
 * HTTP y lo que el servidor haya explicado, y aquí solo se guardaba la palabra
 * «error»: la pantalla acababa diciendo «no se ha podido: sin sincronizar», que
 * es la misma frase dos veces y no sirve para nada. Con el motivo dentro, quien
 * mira puede decir si la API está caída, si contesta 500 o si el teléfono ni
 * siquiera la alcanza, sin abrir la consola de Safari.
 */
function fijarEstado(estado, ultima = estadoActual.ultima, rechazados = [], fallo = {}) {
  estadoActual = { estado, ultima, rechazados, motivo: fallo.motivo || null, detalle: fallo.detalle || null, porSubir };
  anunciar();
}

/**
 * Qué se le puede contar a quien mira sobre un fallo de sincronización.
 *
 * El estado HTTP delante cuando lo hay, porque es lo que separa «la API contestó
 * que no» de «la API no contestó»: un 500 es un fallo del servidor, un 404 es
 * una dirección equivocada y no tener número es que la petición no llegó a
 * salir —red, DNS o certificado—.
 */
function motivoDe(error) {
  const crudo = String(error?.message || error || '');

  if (error?.estado) {
    // Lo que el servidor haya explicado, si explicó algo. Sin eso, el número
    // solo: `peticion` compone ahí un «la API respondió 404» que repetido
    // sonaría dos veces.
    const explicacion = error.datos?.error || error.datos?.motivo;
    const motivo = explicacion
      ? `la API respondió ${error.estado}: ${explicacion}`
      : `la API respondió ${error.estado}`;
    return { motivo, detalle: crudo };
  }

  // Sin número no hubo respuesta. Aquí el mensaje lo escribe el navegador y
  // viene en inglés, así que se traduce a lo que de verdad significa —que es lo
  // que hay que mirar a continuación— y el original se guarda aparte, porque es
  // lo que hay que enseñarle a quien pueda arreglarlo.
  if (/tls|ssl|certificate|secure connection/i.test(crudo)) {
    return { motivo: 'no se pudo abrir la conexión segura con la API', detalle: crudo };
  }
  if (/fetch|network|load failed|connection/i.test(crudo)) {
    return { motivo: 'no se ha podido contactar con la API', detalle: crudo };
  }
  return { motivo: crudo || 'sin detalle', detalle: crudo };
}

// --------------------------------------------------------------- Arranque --

// Con nombre, y no anónimos, porque `detener` tiene que poder retirarlos: sin
// eso, cerrar sesión dejaría oyentes de una sesión anterior llamando a
// `sincronizar` con un token que ya no vale.
const alVolverLaRed = () => sincronizar();
const alPerderLaRed = () => fijarEstado('sin-conexion');
const alCambiarVisibilidad = () => {
  if (document.visibilityState === 'visible') sincronizar();
};

export async function iniciar({ base, token, demostracion = false, inicial = null }) {
  detener();
  configuracion = { base, token, demostracion };

  instantaneaActual = inicial || (await leerInstantanea());
  if (!demostracion) {
    // Cuándo fue la última buena y cuánto espera en este teléfono: sin red es
    // lo único que se puede contar, y antes se perdía al cerrar.
    estadoActual = { ...estadoActual, ultima: (await leerDocumento('ultima')) || null };
    await contarPendientes();
    // Que el navegador no borre lo guardado si anda justo de sitio.
    navigator.storage?.persist?.().catch(() => {});
  }
  if (instantaneaActual) anunciar();

  if (demostracion) {
    if (inicial) await guardarInstantanea(inicial);
    fijarEstado('demostracion');
    return instantaneaActual;
  }

  window.addEventListener('online', alVolverLaRed);
  window.addEventListener('offline', alPerderLaRed);
  document.addEventListener('visibilitychange', alCambiarVisibilidad);

  // La primera sincronización no se espera (A4 en
  // specs/propuesta-ocho-cosas.html): la instantánea guardada ya está en
  // memoria y es lo que se pinta; la red se busca detrás y, si llega, la
  // suscripción repinta. Sin red se quedaba en negro esperando aquí. Solo se
  // espera cuando no hay nada guardado: entonces no hay con qué pintar.
  const primera = sincronizar();
  if (!instantaneaActual) await primera;
  return instantaneaActual;
}

/**
 * Deja el motor como recién cargado: sin oyentes, sin instantánea en memoria y
 * sin suscriptores.
 *
 * Lo llama `iniciar` —para que entrar dos veces no apile oyentes ni
 * suscriptores— y el cierre de sesión, que necesita además que no quede nada de
 * la persona anterior en memoria. Lo que hay en disco lo borra `olvidarTodo`.
 */
export function detener() {
  window.removeEventListener('online', alVolverLaRed);
  window.removeEventListener('offline', alPerderLaRed);
  document.removeEventListener('visibilitychange', alCambiarVisibilidad);

  clearTimeout(reintento);
  fallosSeguidos = 0;
  porSubir = 0;
  configuracion = { base: '', token: '', demostracion: false };
  instantaneaActual = null;
  for (const url of urlsDeAdjuntos.values()) if (url.startsWith('blob:')) URL.revokeObjectURL(url);
  urlsDeAdjuntos.clear();
  estadoActual = { estado: navigator.onLine ? 'al-dia' : 'sin-conexion', ultima: null, rechazados: [] };
  suscriptores.clear();
}

// ------------------------------------------------------------- Escrituras --

/**
 * Registra un cambio. `campos` son solo los que cambian; el resto se conserva.
 * Devuelve la instantánea ya actualizada, de modo que quien llama puede pintar
 * sin esperar a nada.
 *
 * Lo que se espera aquí es solo la mitad local: la instantánea y la cola, en
 * una sola transacción de IndexedDB. Hablar con el servidor sigue su curso en
 * segundo plano, que es lo que de verdad puede tardar, y nadie necesita
 * esperarlo para saber que su cambio ya es el que se ve.
 */
export const guardar = (tipo, id, campos) => guardarVarios([{ tipo, id, campos }]);

/** Varios cambios que son un solo gesto —aceptar un repaso, quitar lo
 *  comprado—: se guardan juntos y la pantalla se repinta una vez. */
export async function guardarVarios(cambios) {
  if (!cambios.length) return instantaneaActual;
  const marca = ahora();
  const conMarca = cambios.map((cambio) => ({ ...cambio, actualizado_en: marca }));
  conMarca.forEach(aplicarEnLocal);
  derivarEnLocal();
  if (configuracion.demostracion) await guardarInstantanea(instantaneaActual);
  else await guardarConCambios(instantaneaActual, conMarca);
  anunciar();
  if (!configuracion.demostracion) sincronizar();
  return instantaneaActual;
}

/** El borrado nunca es físico: se marca como inactivo (specs/modelo-datos.md §1). */
export function retirar(tipo, id) {
  const campo = ['persona', 'idea', 'ocasion', 'categoria', 'etiqueta'].includes(tipo) ? 'activa' : 'activo';
  return guardar(tipo, id, { [campo]: 0 });
}

function aplicarEnLocal(cambio) {
  const clave = PLURAL[cambio.tipo];

  // El cuadro de Lío no es una fila de una lista sino un dato suelto de la
  // instantánea, así que se sustituye entero.
  if (cambio.tipo === 'lio_cuadro') {
    instantaneaActual.lio_cuadro = cambio.campos.cuadro;
    return;
  }

  // Lo ajustado de un plugin tampoco es una fila: es lo que la casa tiene
  // puesto de ese plugin, entero, y se sustituye entero.
  if (cambio.tipo === 'plugin') {
    instantaneaActual.plugins = { ...(instantaneaActual.plugins || {}), [cambio.id]: cambio.campos };
    return;
  }

  // Cómo se cocina en casa: tres casillas que se escriben juntas, y solo las
  // que vengan.
  if (cambio.tipo === 'cenas_casa') {
    instantaneaActual.cenas_casa = { ...(instantaneaActual.cenas_casa || {}), ...cambio.campos };
    return;
  }

  if (cambio.tipo === 'presupuesto') {
    const ocasion = instantaneaActual.ocasiones.find((o) => o.id === cambio.campos.ocasion_id);
    if (!ocasion) return;
    ocasion.presupuestos = (ocasion.presupuestos || []).filter((p) => p.persona_id !== cambio.campos.persona_id);
    ocasion.presupuestos.push({ persona_id: cambio.campos.persona_id, importe: Number(cambio.campos.importe) || 0 });
    return;
  }

  if (!clave) return;
  instantaneaActual[clave] = instantaneaActual[clave] || [];
  const lista = instantaneaActual[clave];
  const indice = lista.findIndex((fila) => fila.id === cambio.id);

  if (indice === -1) {
    lista.push({ id: cambio.id, creado_en: cambio.actualizado_en, actualizado_en: cambio.actualizado_en, ...cambio.campos });
  } else {
    lista[indice] = { ...lista[indice], ...cambio.campos, actualizado_en: cambio.actualizado_en };
  }
}

/**
 * Los estados que nadie mantiene a mano, replicados en el cliente para que la
 * interfaz no muestre una idea «activa» un segundo después de promoverla. El
 * servidor vuelve a calcularlos y su versión es la que manda.
 */
function derivarEnLocal() {
  const regalos = (instantaneaActual.regalos || []).filter((r) => estaActivo(r));

  for (const idea of instantaneaActual.ideas || []) {
    const suyos = regalos.filter((r) => r.idea_id === idea.id);
    if (suyos.some((r) => r.estado === 'entregado')) idea.estado = 'cerrada';
    else if (suyos.length && idea.estado === 'activa') idea.estado = 'en_curso';
    // Sin nada colgando vuelve al banco, venga de donde venga: quitar el regalo
    // deshace también el cierre, que si no era un punto sin retorno escondido.
    else if (!suyos.length && ['en_curso', 'cerrada'].includes(idea.estado)) idea.estado = 'activa';
  }

  for (const ocasion of instantaneaActual.ocasiones || []) {
    const suyos = regalos.filter((r) => r.ocasion_id === ocasion.id);
    if (suyos.length && suyos.every((r) => r.estado === 'entregado')) ocasion.estado = 'cerrada';
  }
}

// ------------------------------------------------------------ Subida/bajada --

/**
 * Qué aparato es este, con un nombre que le dura.
 *
 * El Worker ya escribía una fila de `dispositivo` en cada sincronización, pero
 * sin cabecera que lo identificara la escribía a nombre del titular, de modo que
 * las cuatro personas de casa tenían una fila y sus tres teléfonos, ninguna. Con
 * los avisos remotos eso deja de dar igual: el token es del aparato, y quien
 * tiene el iPhone y el navegador abiertos a la vez necesita dos filas o el
 * segundo le pisa el token al primero.
 *
 * Se guarda en `localStorage` y no en IndexedDB a propósito: tiene que estar
 * disponible sin esperar a nada, y borrarlo no pierde nada —el aparato se da de
 * alta otra vez con otro nombre—.
 */
const CLAVE_APARATO = 'agenda.aparato';

function idDeAparato() {
  try {
    let id = localStorage.getItem(CLAVE_APARATO);
    if (!id) {
      id = (crypto.randomUUID?.() || `a${Date.now()}${Math.random().toString(36).slice(2)}`);
      localStorage.setItem(CLAVE_APARATO, id);
    }
    return id;
  } catch {
    return 'sin-nombre';
  }
}

async function peticion(camino, opciones = {}) {
  // Lo que se pide al momento —la IA, Ajustes— enseña este mensaje tal cual; el
  // del navegador viene en inglés y no dice que lo que falta es la red.
  if (!navigator.onLine) throw new Error('No hay conexión: esto necesita red');
  const respuesta = await fetch(`${configuracion.base}${camino}`, {
    ...opciones,
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${configuracion.token}`,
      'X-Plataforma': globalThis.Capacitor?.isNativePlatform?.() ? 'ios' : 'web',
      'X-Dispositivo': idDeAparato(),
      ...(opciones.headers || {}),
    },
  });
  if (respuesta.status === 401) {
    const error = new Error('sesión caducada');
    error.sesionCaducada = true;
    throw error;
  }
  if (!respuesta.ok) {
    // Un «no» previsible —la solicitud que el otro administrador acaba de
    // resolver, la persona que ya tiene cuenta— viene explicado en el cuerpo, y
    // ese texto es lo único que se le puede enseñar a quien mira la pantalla.
    const datos = await respuesta.json().catch(() => ({}));
    const error = new Error(datos.error || datos.motivo || `la API respondió ${respuesta.status}`);
    // El cuerpo entero viaja con el error: la redacción devuelve ahí la traza de
    // los intentos, que es lo que se enseña al administrador para depurar.
    error.estado = respuesta.status;
    error.datos = datos;
    throw error;
  }
  return respuesta.json();
}

// ------------------------------------------------------------- Solicitudes --

/** La bandeja de quien espera. Reservada a los administradores por el Worker,
 *  no por quien llama: aquí no hay ninguna comprobación que valga. */
export async function listarSolicitudes() {
  const { solicitudes } = await peticion('/api/solicitudes');
  return solicitudes || [];
}

export function resolverSolicitud(cuerpo) {
  return peticion('/api/solicitudes/resolver', { method: 'POST', body: JSON.stringify(cuerpo) });
}

// --------------------------------------------------------------- Redacción --

/**
 * Pide al servidor el texto de un día, contado por un modelo.
 *
 * Solo viajan la fecha y los identificadores de lo que se está viendo: el texto
 * que llega al modelo lo compone el Worker con la instantánea filtrada de quien
 * pide, de modo que desde aquí no se le puede meter nada.
 */
export async function redactarDia(fecha, eventos) {
  return conAvisoDeOmitidos(await peticion('/api/redactar', {
    method: 'POST',
    body: JSON.stringify({ fecha, eventos }),
  }));
}

/**
 * El servidor dice cuántos identificadores no ha sabido resolver. Si hay
 * alguno, lo que se ha redactado cuenta menos de lo que se estaba mirando.
 *
 * No se le enseña a quien comparte —el texto sigue valiendo, y no es cosa
 * suya—, pero queda en la consola: así se ve a la primera, en lugar de
 * descubrirlo porque un mensaje sale corto. Pasó con los cumpleaños derivados,
 * que el servidor descartaba sin decir nada.
 */
function conAvisoDeOmitidos({ texto, omitidos }) {
  if (omitidos) console.warn(`la redacción dejó fuera ${omitidos} evento(s) que el servidor no reconoce`);
  return texto;
}

/**
 * Lo mismo con un tramo de días —la semana, el mes, lo que viene—.
 *
 * El reparto por días va desde aquí porque las repeticiones se expanden aquí:
 * el Worker recibe fechas e identificadores, y compone el texto con los títulos
 * de su propia instantánea.
 */
export async function redactarPeriodo(desde, hasta, dias) {
  return conAvisoDeOmitidos(await peticion('/api/redactar', {
    method: 'POST',
    body: JSON.stringify({ desde, hasta, dias }),
  }));
}

/**
 * Una tanda de cinco regalos propuestos para una persona.
 *
 * Viajan el identificador de la persona, lo que quien apunta lleve escrito en
 * el formulario y los títulos que ya se han propuesto, para que la tanda
 * siguiente no repita a la anterior. Lo que se sabe de ella —sus datos, lo que
 * ha pedido, lo que ya tiene apuntado y lo que recibió— lo reúne el Worker con
 * la instantánea filtrada de quien pide.
 */
export async function sugerirRegalos(personaId, { pista = '', descartadas = [] } = {}) {
  const { propuestas } = await peticion('/api/regalo/sugerir', {
    method: 'POST',
    body: JSON.stringify({ persona_id: personaId, pista, descartadas }),
  });
  return propuestas || [];
}

/**
 * Una tanda de cinco felicitaciones para quien cumple.
 *
 * Viaja el identificador de la persona y lo que ya se ha escrito en esta misma
 * sesión, para que la tanda siguiente no repita a la anterior. Lo que se sabe de
 * ella lo reúne el Worker, y a propósito reúne **menos** que para un regalo: el
 * texto se le manda a quien cumple, así que ni las ideas ni los regalos entran.
 */
export async function felicitarCumple(personaId, { descartadas = [] } = {}) {
  const { felicitaciones } = await peticion('/api/cumple/felicitar', {
    method: 'POST',
    body: JSON.stringify({ persona_id: personaId, descartadas }),
  });
  return felicitaciones || [];
}

/**
 * Cinco cosas que apuntar en un sitio, de la clase que se pida.
 *
 * Viajan el sitio, la clase y lo ya propuesto en esta misma sesión. Lo que se
 * sabe del sitio —lo que ya hay apuntado ahí, que es lo que hace que la tanda no
 * repita lo obvio— lo reúne el Worker con la instantánea filtrada de quien pide.
 */
export async function apuntarEnSitio(lugarId, { clase = 'saber', descartadas = [] } = {}) {
  const { propuestas } = await peticion('/api/sitio/apuntar', {
    method: 'POST',
    body: JSON.stringify({ lugar_id: lugarId, clase, descartadas }),
  });
  return propuestas || [];
}

/**
 * Cenas propuestas por el séptimo encargo: cinco para una noche, o una por
 * noche cuando se piden varias —las vacías de la semana—, en el mismo orden.
 *
 * Viajan las noches, lo que hay en casa si se ha escrito —que no se guarda— y
 * lo ya propuesto. Lo cenado, el recetario y la dieta los reúne el Worker.
 */
export async function proponerCenas(fechas, { hay = '', descartadas = [] } = {}) {
  const { propuestas } = await peticion('/api/cena/proponer', {
    method: 'POST',
    body: JSON.stringify({ fechas, hay, descartadas }),
  });
  return propuestas || [];
}

// ------------------------------------------------------------ Adjuntos --

/** Los bytes ya leídos, como URL de objeto, para no volver a leerlos. En la
 *  demostración son también el único sitio donde viven. */
const urlsDeAdjuntos = new Map();

const blobDe = (base64, tipo) => new Blob([Uint8Array.from(atob(base64), (c) => c.charCodeAt(0))], { type: tipo });

/** La ficha con la que se pinta un adjunto que aún no ha subido. */
const fichaPendiente = ({ id, creado_en: creadoEn, campos, autor_id: autorId }) => ({
  id, objeto_tipo: campos.objeto_tipo, objeto_id: campos.objeto_id, nombre: campos.nombre,
  tipo_mime: campos.tipo_mime, ancho: campos.ancho, alto: campos.alto,
  autor_id: autorId, activo: true, creado_en: creadoEn, pendiente: true,
});

/** La respuesta del servidor no trae lo que aún no ha subido: se le añade. */
function ponerFichasPendientes(subidas) {
  const lista = instantaneaActual.adjuntos || [];
  const ya = new Set(lista.map((a) => a.id));
  instantaneaActual.adjuntos = [...lista, ...subidas.filter((s) => !ya.has(s.id)).map(fichaPendiente)];
}

async function contarPendientes() {
  porSubir = (await leerCola()).length + (await leerSubidas()).length;
  estadoActual = { ...estadoActual, porSubir };
  return porSubir;
}

/** Cuánto se perdería al borrar lo de este teléfono. */
export const cuantosPendientes = () => (configuracion.demostracion ? 0 : contarPendientes());

/**
 * Adjunta algo a una idea o un regalo. Se guarda en el teléfono y se ve en el
 * acto; los bytes suben después, detrás de la cola de cambios, con red o cuando
 * vuelva. El identificador se pone aquí para que repetir una subida que sí
 * llegó no la duplique.
 */
export async function subirAdjunto(campos) {
  const subida = { id: nuevoId(), creado_en: ahora(), autor_id: instantaneaActual?.yo?.id, campos };
  const ficha = fichaPendiente(subida);
  if (configuracion.demostracion) {
    delete ficha.pendiente;
    urlsDeAdjuntos.set(`${ficha.id}:0`, `data:${campos.tipo_mime};base64,${campos.datos}`);
    if (campos.miniatura) urlsDeAdjuntos.set(`${ficha.id}:1`, `data:image/jpeg;base64,${campos.miniatura}`);
  } else {
    await guardarBytes(`${ficha.id}:0`, blobDe(campos.datos, campos.tipo_mime));
    if (campos.miniatura) await guardarBytes(`${ficha.id}:1`, blobDe(campos.miniatura, 'image/jpeg'));
    await guardarSubida(subida);
  }
  // Puede haber entrado ya con una sincronización que terminara entre medias.
  if (!(instantaneaActual.adjuntos || []).some((a) => a.id === ficha.id)) {
    instantaneaActual.adjuntos = [...(instantaneaActual.adjuntos || []), ficha];
  }
  await guardarInstantanea(instantaneaActual);
  anunciar();
  sincronizar();
  return ficha;
}

/** Un «no» que no va a cambiar por repetirlo: la idea ya no está, no cabe. */
const esDefinitivo = (error) => error.estado >= 400 && error.estado < 500 && ![408, 429].includes(error.estado);

/** Sube los adjuntos que esperan, de uno en uno. Dice si ha ido bien. */
async function subirPendientes() {
  const subidas = await leerSubidas();
  if (!subidas.length) return true;
  const rechazados = [];
  try {
    for (const { id, campos } of subidas) {
      // Un cambio nuevo pasa delante: pesa poco, y una foto puede tardar.
      if (otraVuelta) break;
      // Y uno que se quitó mientras subía el anterior ya no se manda.
      if (!(await leerSubidas()).some((s) => s.id === id)) continue;
      let ficha = null;
      try {
        ({ adjunto: ficha } = await conPlazo(
          peticion('/api/adjunto', { method: 'POST', body: JSON.stringify({ id, ...campos }) }), PLAZO_DE_SUBIDA,
        ));
      } catch (error) {
        if (!esDefinitivo(error)) throw error;
        rechazados.push({ id, tipo: 'adjunto', aplicado: false, motivo: error.message });
      }
      // Se cerró la sesión mientras viajaba: aquí ya no queda nada de quien era.
      if (!instantaneaActual) return false;
      const seQuito = !(await leerSubidas()).some((s) => s.id === id);
      await quitarSubida(id);
      porSubir = Math.max(0, porSubir - 1);
      instantaneaActual.adjuntos = (instantaneaActual.adjuntos || []).filter((a) => a.id !== id);
      if (ficha && seQuito) {
        // Se quitó mientras subía: ya está en el servidor, y hay que quitarlo allí.
        await guardarConCambios(instantaneaActual, [{ tipo: 'adjunto', id: ficha.id, campos: { activo: 0 }, actualizado_en: ahora() }]);
        otraVuelta = true;
      } else {
        if (ficha) instantaneaActual.adjuntos.push(ficha);
        await guardarInstantanea(instantaneaActual);
      }
      anunciar();
    }
    fijarEstado(otraVuelta ? 'sincronizando' : 'al-dia', undefined, rechazados);
    return true;
  } catch (error) {
    await contarPendientes();
    if (error.sesionCaducada) fijarEstado('sesion-caducada');
    else fijarEstado(navigator.onLine ? 'error' : 'sin-conexion', undefined, rechazados, motivoDe(error));
    return false;
  }
}

async function pedirBytes(id, miniatura) {
  if (!navigator.onLine) throw new Error('no hay conexión');
  const respuesta = await fetch(`${configuracion.base}/api/adjunto?id=${encodeURIComponent(id)}${miniatura ? '&miniatura=1' : ''}`, {
    headers: { Authorization: `Bearer ${configuracion.token}` },
  });
  if (!respuesta.ok) throw new Error(`la API respondió ${respuesta.status}`);
  return respuesta.blob();
}

/**
 * La URL con la que pintar un adjunto, o su miniatura. Una etiqueta `<img>` no
 * puede mandar la credencial, así que los bytes se piden aquí y se pintan como
 * URL de objeto. Lo visto se queda en el teléfono, y vuelve a verse sin red.
 */
export async function urlDeAdjunto(id, { miniatura = false } = {}) {
  const clave = `${id}:${miniatura ? 1 : 0}`;
  if (urlsDeAdjuntos.has(clave)) return urlsDeAdjuntos.get(clave);
  if (configuracion.demostracion) return urlsDeAdjuntos.get(`${id}:0`) || null;
  let blob = await leerBytes(clave).catch(() => null);
  if (!blob) {
    blob = await pedirBytes(id, miniatura);
    await conservarBytes(clave, blob);
  }
  if (!urlsDeAdjuntos.has(clave)) urlsDeAdjuntos.set(clave, URL.createObjectURL(blob));
  return urlsDeAdjuntos.get(clave);
}

/** Guarda los bytes solo si el adjunto sigue siendo de quien mira: mientras se
 *  bajaban puede haber dejado de verlo, o haber cerrado la sesión. */
async function conservarBytes(clave, blob) {
  const id = clave.slice(0, -2);
  if (!(instantaneaActual?.adjuntos || []).some((a) => a.id === id)) return;
  await guardarBytes(clave, blob).catch(() => { /* sin sitio: se volverá a pedir */ });
}

let guardandoMiniaturas = false;

/**
 * Deja en el teléfono las miniaturas de todo lo que se ve, para que las ideas
 * tengan foto sin red, y **borra los bytes de lo que ya no llega**: quien deja
 * de ver una idea no puede quedarse con su foto. Las fotos enteras solo se
 * guardan al abrirlas.
 */
async function guardarMiniaturas() {
  if (guardandoMiniaturas) return;
  guardandoMiniaturas = true;
  try {
    const visibles = new Map((instantaneaActual?.adjuntos || []).filter((a) => estaActivo(a)).map((a) => [a.id, a]));
    const claves = await clavesDeBytes();
    const sobran = claves.filter((clave) => !visibles.has(clave.slice(0, -2)));
    if (sobran.length) await quitarBytes(sobran);
    const tengo = new Set(claves);
    for (const { id, tipo_mime: tipo, pendiente } of visibles.values()) {
      if (pendiente || tipo === 'application/pdf' || tengo.has(`${id}:1`)) continue;
      if (!navigator.onLine || !configuracion.token) return;
      await conservarBytes(`${id}:1`, await conPlazo(pedirBytes(id, true)));
    }
  } catch (error) {
    console.warn('miniaturas sin guardar:', error);
  } finally {
    guardandoMiniaturas = false;
  }
}

/** Quita un adjunto: por la cola, como cualquier otro borrado. El que aún no ha
 *  subido se quita del teléfono y ya está. */
export async function quitarAdjunto(id) {
  const pendiente = (instantaneaActual.adjuntos || []).find((a) => a.id === id)?.pendiente;
  if (!pendiente) return guardar('adjunto', id, { activo: 0 });
  await quitarSubida(id);
  instantaneaActual.adjuntos = instantaneaActual.adjuntos.filter((a) => a.id !== id);
  await guardarInstantanea(instantaneaActual);
  await contarPendientes();
  anunciar();
  return instantaneaActual;
}

/**
 * Los ingredientes y los pasos de una receta del recetario, escritos por la IA
 * (specs/propuesta-recurrentes-y-recetas.html, C1). No se guardan aquí: los
 * guarda quien los pide, en la receta, por la cola de siempre. Con `borrador`
 * se pide la que se está escribiendo en el formulario, que aún no está
 * guardada: viaja lo que haya puesto. En la demostración no hay Worker, y se
 * devuelve una receta de muestra. Sigue aunque se cambie de aplicación.
 */
export async function pedirReceta(recetaId, borrador = null) {
  if (configuracion.demostracion) {
    if (borrador?.ingredientes?.trim()) return recetaCambiadaDeMuestra(borrador);
    return {
      ingredientes: ['1 calabaza mediana', '1 cebolla', '600 g de pechuga de pavo', 'Aceite de oliva, sal y pimienta'],
      pasos: ['Pochar la cebolla y añadir la calabaza en dados.', 'Cubrir de agua, cocer 20 minutos y triturar.', 'Hacer el pavo a la plancha, cuatro minutos por lado.'],
      tiempo: 35,
    };
  }
  const { ingredientes = [], pasos = [], tiempo = null, ...datos } = await esperarEncargo((encargo) => peticion('/api/cena/receta', {
    method: 'POST',
    body: JSON.stringify({ encargo, ...(borrador ? { borrador } : { receta_id: recetaId }) }),
  }));
  return { ingredientes, pasos, tiempo, ...datos };
}

/** Lo que contestaría la IA a un cambio, para la demostración: ajusta las
 *  cantidades si es eso lo que se pide, y si no quita el primer ingrediente. */
function recetaCambiadaDeMuestra(borrador) {
  const lineas = (texto) => String(texto || '').split('\n').map((l) => l.trim()).filter(Boolean);
  const ingredientes = lineas(borrador.ingredientes);
  const pasos = lineas(borrador.pasos);
  const pide = borrador.orientacion || '';
  const para = Number(/^para (\d+)$/i.exec(pide)?.[1]);
  if (para) {
    const factor = para / Number(borrador.raciones);
    return {
      ingredientes: ingredientes.map((i) => lineaEnProporcion(i, factor)), pasos, tiempo: 50, raciones: para,
      dice: `Todo para ${para}.`, menu_cantidad: cantidadEnProporcion(borrador.menu?.cantidad, factor),
    };
  }
  if (/v[ií]spera/i.test(pide)) {
    return {
      ingredientes, pasos: [...pasos, 'Calentar tapado antes de servir.'], tiempo: Number(borrador.tiempo) || null,
      cuando: 'Hacer la víspera, calentar el mismo día', dice: 'La dejas hecha la víspera y el mismo día solo la calientas.',
    };
  }
  if (/\?$/.test(pide.trim())) return { ingredientes: [], pasos: [], pregunta: 'Sí, cuadran para los que sois.', opciones: [] };
  if (/sencilla/i.test(pide)) return { ingredientes: [], pasos: [], pregunta: '¿Con menos pasos o con menos ingredientes?', opciones: ['Menos pasos', 'Menos ingredientes'] };
  return {
    dice: 'La hago con coliflor.', nombre: `${borrador.nombre} (otra)`, como: 'Horno', etiquetas: 'ligera', tiempo: 25,
    ingredientes: ['1 coliflor', ...ingredientes.slice(1)], pasos: ['Asar la coliflor media hora.', ...pasos.slice(1)],
  };
}

/** Los que admite el Worker de una vez (`MAXIMO_PLATOS_POR_TANDA`). */
const PLATOS_POR_TANDA = 15;

/**
 * Los ingredientes de unos platos, propuestos por la IA para los comensales de
 * su comida; los de una receta escrita, con las cantidades de la receta
 * (`tal_cual`), que luego ajusta el repaso
 * (`specs/compra-y-comidas-con-invitados.md` §5). No se guardan aquí:
 * los guarda el repaso al aceptarlos. Los platos viajan por la cola, así que se
 * sincroniza antes y se reintenta mientras el servidor aún no los ve.
 */
export async function pedirIngredientes(eventoId, platos) {
  if (platos.length > PLATOS_POR_TANDA) {
    const primeros = await pedirIngredientes(eventoId, platos.slice(0, PLATOS_POR_TANDA));
    return [...primeros, ...await pedirIngredientes(eventoId, platos.slice(PLATOS_POR_TANDA))];
  }
  if (configuracion.demostracion) {
    return platos.map((id) => ({
      plato_id: id,
      ingredientes: [
        { nombre: 'Patatas', cantidad: 1.5, unidad: 'kg', seccion: 'frutas' },
        { nombre: 'Cebollas', cantidad: 2, unidad: 'ud', seccion: 'frutas' },
        { nombre: 'Aceite de oliva', cantidad: null, unidad: null, seccion: 'despensa' },
      ],
    }));
  }
  for (let intento = 0; ; intento += 1) {
    await sincronizar();
    try {
      const { platos: leidos = [] } = await esperarEncargo((encargo) => peticion('/api/comida/ingredientes', {
        method: 'POST',
        body: JSON.stringify({ encargo, evento_id: eventoId, platos, tal_cual: true }),
      }));
      return leidos;
    } catch (error) {
      if (error.estado !== 403 || intento === 3) throw error;
      await new Promise((resolver) => { setTimeout(resolver, 1200); });
    }
  }
}

/**
 * Un texto sobre una celebración, repartido en notas por la IA
 * (`specs/celebraciones.md` §5). No se guarda aquí: las guarda la revisión. En
 * la demostración no hay servidor, y se reparte por lo que dice cada línea.
 */
export async function repartirEnNotas({ nombre, anio, texto }) {
  if (configuracion.demostracion) {
    return texto.split('\n').map((l) => l.trim()).filter(Boolean).map((linea) => ({
      verbo: /no (triunf|gust)|sobr/i.test(linea) ? 'quitar'
        : /menos|mejor|cambiar|más/i.test(linea) ? 'cambiar'
          : /bien|buen|comen?\b|éxito/i.test(linea) ? 'repetir' : 'organizar',
      tema: /regal/i.test(linea) ? 'regalos' : 'comida',
      titulo: linea.slice(0, 120),
      detalle: null,
      ...(/pequeñ/i.test(linea) ? { duda: { pregunta: '¿Un envase pequeño o poca cantidad?', opciones: ['Comprar un envase pequeño', 'Con poca cantidad basta'] } } : {}),
    }));
  }
  const { notas = [] } = await peticion('/api/celebracion/repartir', {
    method: 'POST', body: JSON.stringify({ nombre, anio, texto }),
  });
  return notas;
}

/**
 * Una tanda de cinco emojis para un sitio, a partir de su nombre.
 *
 * A menudo no hay sitio todavía —se pide desde «Un sitio nuevo»—, así que aquí
 * viaja el nombre tal cual se está escribiendo y no un identificador.
 */
export async function sugerirEmojiDeSitio(nombre, { descartados = [] } = {}) {
  const { emojis } = await peticion('/api/sitio/emoji', {
    method: 'POST',
    body: JSON.stringify({ nombre, descartados }),
  });
  return emojis || [];
}

/**
 * Una tanda de cinco frases para la pantalla de Hoy.
 *
 * Viajan la fecha, los identificadores de lo de hoy y de lo que viene —las
 * repeticiones se expanden en el dispositivo y el Worker los resuelve contra la
 * instantánea filtrada de quien pide— y las que ya se han enseñado hoy, para que
 * la segunda tanda no repita a la primera.
 *
 * Devuelve la lista vacía siempre que no haya frases, sin distinguir por qué:
 * sin clave, sin cobertura o con el modelo callado, la línea no se enseña y ya
 * está. Nadie ha pedido esto, así que no hay a quién darle un error.
 */
export async function escribirLaChispa(fecha, eventos = [], proximos = [], descartadas = []) {
  try {
    const { frases } = await peticion('/api/ia/chispa', {
      method: 'POST',
      body: JSON.stringify({ fecha, eventos, proximos, descartadas }),
    });
    return frases || [];
  } catch {
    return [];
  }
}

/**
 * Una tanda de cinco frases dichas por Lío, para su bloque de Hoy.
 *
 * Solo viajan la fecha y las que ya se han enseñado hoy: los turnos, de quién
 * son y la racha los deriva el Worker de su propia instantánea, que es donde
 * viven. Se calla igual que la del día cuando algo falla.
 */
export async function escribirLoDeLio(fecha, descartadas = []) {
  try {
    const { frases } = await peticion('/api/ia/lio', {
      method: 'POST',
      body: JSON.stringify({ fecha, descartadas }),
    });
    return frases || [];
  } catch {
    return [];
  }
}

/** Los ajustes de la redacción. Reservados a administradores por el Worker. */
// ---------------------------------------------------------- Avisos remotos --

/** Este aparato quiere avisos, y este es el token con el que se le alcanza. */
export const darDeAltaLosAvisos = (token, plataforma = 'ios', avisos = null) =>
  peticion('/api/avisos', { method: 'POST', body: JSON.stringify({ token, plataforma, avisos }) });

/** Y deja de quererlos. Se borra el token en el servidor; el permiso del sistema
 *  se queda puesto, que es de iOS y no nuestro. */
export const darDeBajaLosAvisos = () => peticion('/api/avisos', { method: 'DELETE' });

export const leerAjustesDeIa = () => peticion('/api/ia');

/** Fuerza la sincronización del calendario de viajes sin esperar al cron diario.
 *  La descarga la hace el servidor; esto solo la dispara (calendario-viajes.md §5.4). */
export const refrescarViajes = () => peticion('/api/viajes/refrescar', { method: 'POST' });

/**
 * El enlace de Flighty de una persona, que va por su ruta y no por la cola: es
 * una credencial, y por la cola pasaría por IndexedDB y por la instantánea de
 * ida y vuelta. Entra, se guarda y no vuelve a salir.
 */
export const pegarEnlaceDeViajes = (url, personaId = null) =>
  peticion('/api/viajes/enlace', { method: 'POST', body: JSON.stringify({ url, persona_id: personaId }) });

export const quitarEnlaceDeViajes = (personaId = null) =>
  peticion('/api/viajes/enlace', { method: 'DELETE', body: JSON.stringify({ persona_id: personaId }) });

/**
 * El enlace propio para conectar Claude. Va por su ruta y no por la cola por lo
 * mismo que el de Flighty: es una credencial —quien lo tiene consulta, apunta,
 * cambia y borra como tú—, y por la cola pasaría por IndexedDB y por la instantánea. Se pide al
 * abrir el apartado y no se guarda en ningún sitio de este aparato.
 */
export const leerEnlaceDeClaude = async () => (await peticion('/api/mcp/enlace')).enlace || null;

/** Crea el enlace, y el anterior deja de valer en el acto. */
export const crearEnlaceDeClaude = async () => (await peticion('/api/mcp/enlace', { method: 'POST' })).enlace;

export const quitarEnlaceDeClaude = () => peticion('/api/mcp/enlace', { method: 'DELETE' });

/** Los invitados de un evento con el enlace de cada uno
 *  (`specs/pagina-para-invitados.md` §3). Tampoco van por la cola: son
 *  credenciales, y crear uno sin red no serviría para enviarlo. */
const enlacesDeEvento = (method, eventoId, para) => {
  if (configuracion.demostracion) return Promise.reject(new Error('en la demostración no se crean enlaces'));
  return method === 'GET'
    ? peticion(`/api/evento/enlaces?evento=${encodeURIComponent(eventoId)}`)
    : peticion('/api/evento/enlaces', { method, body: JSON.stringify({ evento_id: eventoId, para }) });
};
export const leerEnlacesDeEvento = (eventoId) => enlacesDeEvento('GET', eventoId);
export const crearEnlaceDeInvitado = (eventoId, para) => enlacesDeEvento('POST', eventoId, para);
export const quitarEnlacesDeEvento = (eventoId, para = null) => enlacesDeEvento('DELETE', eventoId, para);

/**
 * El día del santo de un nombre, contestado por un modelo. Devuelve «MM-DD» o
 * `null` si no lo sabe; lo que vuelve se enseña antes de guardarse.
 */
export async function buscarSanto(nombre) {
  const { santo } = await peticion('/api/persona/santo', {
    method: 'POST',
    body: JSON.stringify({ nombre }),
  });
  return santo || null;
}

export const guardarAjustesDeIa = (campos) =>
  peticion('/api/ia', { method: 'POST', body: JSON.stringify(campos) });

/** Busca ya los últimos modelos, sin esperar a la revisión del mes. */
export const revisarModelosDeIa = () => peticion('/api/ia/modelos', { method: 'POST' });

/** Redacta y devuelve la traza entera, salga bien o mal. */
export const probarRedaccion = (fecha, eventos = []) =>
  peticion('/api/ia/probar', { method: 'POST', body: JSON.stringify({ fecha, eventos }) });

export function sincronizar() {
  if (configuracion.demostracion) return Promise.resolve(instantaneaActual);
  if (enCurso) { otraVuelta = true; return enCurso; }
  clearTimeout(reintento);
  enCurso = darVueltas().finally(() => { enCurso = null; });
  return enCurso;
}

/** Vueltas hasta que no quede nada por subir, o hasta que una falle. */
async function darVueltas() {
  let bien;
  do {
    otraVuelta = false;
    bien = await unaVuelta();
    // Los adjuntos, detrás de los cambios: una foto necesita que su idea ya esté.
    if (bien && !otraVuelta) bien = await subirPendientes();
  } while (bien && otraVuelta);
  if (bien) guardarMiniaturas();
  if (bien) fallosSeguidos = 0;
  else if (estadoActual.estado === 'error') reintentarLuego();
  return instantaneaActual;
}

/** Un fallo se reintenta solo, cada vez más tarde y unas pocas veces. Después
 *  esperan la red, volver a la aplicación o el siguiente cambio. */
function reintentarLuego() {
  const espera = ESPERAS_DE_REINTENTO[fallosSeguidos] ?? (porSubir ? ESPERA_CON_PENDIENTES : undefined);
  if (espera === undefined) { fallosSeguidos = 0; return; }
  fallosSeguidos += 1;
  reintento = setTimeout(() => { sincronizar(); }, espera);
}

/** Una petición que no contesta no puede dejar la sincronización ocupada para
 *  siempre: iOS suspende la aplicación con la petición a medias. Repetir un lote
 *  que sí llegó no duplica nada. */
function conPlazo(promesa, plazo = PLAZO_DE_PETICION) {
  let reloj;
  return Promise.race([
    promesa,
    new Promise((_, rechazar) => {
      reloj = setTimeout(() => rechazar(new Error('la API tarda demasiado en contestar')), plazo);
    }),
  ]).finally(() => clearTimeout(reloj));
}

/** Sube un lote, o pide lo nuevo si no hay nada que subir. Dice si ha ido bien. */
async function unaVuelta() {
  if (!navigator.onLine) {
    await contarPendientes();
    fijarEstado('sin-conexion');
    return false;
  }

  try {
    const cola = await leerCola();
    const lote = cola.slice(0, TOPE_DE_LOTE);
    porSubir = cola.length;
    fijarEstado('sincronizando');

    let nueva;
    let noAplicados = [];
    if (lote.length) {
      const respuesta = await conPlazo(peticion('/api/cambios', {
        method: 'POST',
        body: JSON.stringify({ cambios: lote.map(({ orden, ...cambio }) => cambio) }),
      }));
      await vaciarCola(lote[lote.length - 1].orden);
      nueva = respuesta.instantanea;

      noAplicados = (respuesta.resultados || []).filter((r) => !r.aplicado);
      if (noAplicados.length) {
        console.warn('Cambios no aplicados por el servidor:', noAplicados);
      }
    } else {
      nueva = await conPlazo(peticion('/api/sync'));
    }

    // Lo guardado mientras la petición viajaba no está en la respuesta: se
    // vuelve a aplicar encima, o desaparecería de la pantalla hasta la
    // siguiente sincronización. Pasaba al elegir una cena —la receta y la
    // noche son dos guardados seguidos— y en cualquier par de toques rápidos.
    instantaneaActual = nueva;
    const resto = await leerCola();
    for (const { orden, ...cambio } of resto) aplicarEnLocal(cambio);
    if (resto.length) { derivarEnLocal(); otraVuelta = true; }
    const subidas = await leerSubidas();
    ponerFichasPendientes(subidas);
    porSubir = resto.length + subidas.length;
    await guardarInstantanea(instantaneaActual);
    const ultima = new Date().toISOString();
    await guardarDocumento('ultima', ultima);
    fijarEstado(otraVuelta || subidas.length ? 'sincronizando' : 'al-dia', ultima, noAplicados);
    return true;
  } catch (error) {
    if (error.sesionCaducada) {
      fijarEstado('sesion-caducada');
    } else {
      console.warn('Sincronización fallida:', error);
      fijarEstado(navigator.onLine ? 'error' : 'sin-conexion', undefined, [], motivoDe(error));
    }
    return false;
  }
}
