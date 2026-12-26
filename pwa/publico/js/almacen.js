/**
 * Almacén local. Toda lectura y escritura de la aplicación pasa por aquí.
 *
 * El modelo es local-first: la interfaz no espera nunca a la red, porque una
 * aplicación que hace esperar sin red se percibe como averiada (specs/ux.md §1).
 * Lo que llega del servidor es una instantánea **ya filtrada** para el titular
 * del dispositivo; aquí no se guarda jamás nada que no venga en ella, de modo
 * que un elemento que deja de corresponderle desaparece del almacén en la
 * siguiente sincronización.
 */

const BASE = 'agenda-familiar';
const VERSION = 2;

let conexion = null;

function abrir() {
  if (conexion) return conexion;
  conexion = new Promise((resolver, rechazar) => {
    const peticion = indexedDB.open(BASE, VERSION);
    peticion.onupgradeneeded = () => {
      const bd = peticion.result;
      if (!bd.objectStoreNames.contains('documentos')) bd.createObjectStore('documentos');
      if (!bd.objectStoreNames.contains('cola')) {
        bd.createObjectStore('cola', { keyPath: 'orden', autoIncrement: true });
      }
      // Las fotos y los PDF: los que esperan a subir y los bytes ya bajados.
      if (!bd.objectStoreNames.contains('subidas')) bd.createObjectStore('subidas', { keyPath: 'id' });
      if (!bd.objectStoreNames.contains('bytes')) bd.createObjectStore('bytes');
    };
    peticion.onsuccess = () => {
      // Otra ventana con una versión nueva de la base: se cierra esta para no
      // dejarla esperando, y la siguiente lectura la vuelve a abrir.
      peticion.result.onversionchange = () => { peticion.result.close(); conexion = null; };
      resolver(peticion.result);
    };
    peticion.onerror = () => { conexion = null; rechazar(peticion.error); };
  });
  return conexion;
}

function transaccion(almacenes, modo, trabajo) {
  return abrir().then(
    (bd) =>
      new Promise((resolver, rechazar) => {
        const tx = bd.transaction(almacenes, modo);
        let resultado;
        try {
          resultado = trabajo(tx);
        } catch (error) {
          rechazar(error);
          return;
        }
        tx.oncomplete = () => resolver(resultado?.result ?? resultado);
        tx.onerror = () => rechazar(tx.error);
        tx.onabort = () => rechazar(tx.error);
      }),
  );
}

// -------------------------------------------------------------- Documentos --

export function guardarDocumento(clave, valor) {
  return transaccion(['documentos'], 'readwrite', (tx) =>
    tx.objectStore('documentos').put(valor, clave),
  );
}

export function leerDocumento(clave) {
  return transaccion(['documentos'], 'readonly', (tx) => tx.objectStore('documentos').get(clave));
}

export const guardarInstantanea = (instantanea) => guardarDocumento('instantanea', instantanea);
export const leerInstantanea = () => leerDocumento('instantanea');

// -------------------------------------------------------------------- Cola --

/**
 * Cola de cambios pendientes de subir. Sobrevive al cierre de la aplicación y
 * a los cortes de red: es la mitad local del flujo de sincronización.
 *
 * Van todos en una transacción, y la instantánea con ellos: lo que es un solo
 * gesto entra entero o no entra, aunque la aplicación se cierre a mitad. Si lo
 * que se ve y lo que queda por subir se guardaran por separado, cerrarla entre
 * lo uno y lo otro dejaría un cambio que se ve y no se sube nunca.
 */
export function guardarConCambios(instantanea, cambios) {
  return transaccion(['documentos', 'cola'], 'readwrite', (tx) => {
    tx.objectStore('documentos').put(instantanea, 'instantanea');
    const almacen = tx.objectStore('cola');
    for (const cambio of cambios) almacen.add(cambio);
  });
}

export function leerCola() {
  return transaccion(['cola'], 'readonly', (tx) => tx.objectStore('cola').getAll());
}

export function vaciarCola(hastaOrden) {
  return transaccion(['cola'], 'readwrite', (tx) => {
    const almacen = tx.objectStore('cola');
    const cursor = almacen.openCursor();
    cursor.onsuccess = () => {
      const actual = cursor.result;
      if (!actual) return;
      if (actual.value.orden <= hastaOrden) actual.delete();
      actual.continue();
    };
  });
}

// ---------------------------------------------------------------- Adjuntos --

/** Los adjuntos que esperan a subir, con sus bytes. No van en la cola: la cola
 *  se manda de cuarenta en cuarenta y cada foto pesa lo que toda ella. */
export const guardarSubida = (subida) =>
  transaccion(['subidas'], 'readwrite', (tx) => tx.objectStore('subidas').put(subida));
export const leerSubidas = () =>
  transaccion(['subidas'], 'readonly', (tx) => tx.objectStore('subidas').getAll());
export const quitarSubida = (id) =>
  transaccion(['subidas'], 'readwrite', (tx) => { tx.objectStore('subidas').delete(id); });

/** Los bytes de un adjunto ya visto, por `id:0` (entero) o `id:1` (miniatura). */
export const guardarBytes = (clave, blob) =>
  transaccion(['bytes'], 'readwrite', (tx) => tx.objectStore('bytes').put(blob, clave));
export const leerBytes = (clave) =>
  transaccion(['bytes'], 'readonly', (tx) => tx.objectStore('bytes').get(clave));
export const clavesDeBytes = () =>
  transaccion(['bytes'], 'readonly', (tx) => tx.objectStore('bytes').getAllKeys());
export const quitarBytes = (claves) =>
  transaccion(['bytes'], 'readwrite', (tx) => {
    for (const clave of claves) tx.objectStore('bytes').delete(clave);
  });

export function olvidarTodo() {
  // Los últimos elegidos son de quien tiene la sesión, igual que la
  // instantánea: cambiar de persona en este dispositivo no puede dejarlos. Y las
  // frases del día y las de Lío, por lo mismo: están escritas para quien se va.
  olvidarUltimos();
  olvidarFrases();
  const almacenes = ['documentos', 'cola', 'subidas', 'bytes'];
  return transaccion(almacenes, 'readwrite', (tx) => {
    for (const almacen of almacenes) tx.objectStore(almacen).clear();
  });
}

// ------------------------------------------------------------- Preferencias --

const CLAVE_SESION = 'agenda.sesion';

export function guardarSesion(sesion) {
  localStorage.setItem(CLAVE_SESION, JSON.stringify(sesion));
}

export function leerSesion() {
  try {
    return JSON.parse(localStorage.getItem(CLAVE_SESION) || 'null');
  } catch {
    return null;
  }
}

export function borrarSesion() {
  localStorage.removeItem(CLAVE_SESION);
}

// ------------------------------------------------ Últimos elegidos, por uso --

const PREFIJO_ULTIMOS = 'agenda.ultimos.';
const CUANTOS_ULTIMOS = 12;

/**
 * A quiénes se ha elegido últimamente en este teléfono, para cada cosa.
 *
 * Se guardan aquí y no en el registro porque son de quien usa el aparato y no
 * del hogar: si esta semana andas con el regalo de un sobrino, es tu semana y
 * no la de los demás. Y van separados por uso —los regalos por un lado, los
 * eventos por otro— porque a quien se le apuntan regalos y quien va a los
 * planes no son la misma gente, y mezclarlos daría sugerencias peores en los
 * dos sitios.
 *
 * Se conservan más de los que se enseñan, para que quitar a alguien de la lista
 * no deje un hueco.
 */
export function ultimosElegidos(clave) {
  try {
    const guardados = JSON.parse(localStorage.getItem(PREFIJO_ULTIMOS + clave) || '[]');
    return Array.isArray(guardados) ? guardados.filter((id) => typeof id === 'string') : [];
  } catch {
    return [];
  }
}

/** Los recién usados pasan al principio, sin repetirse. */
export function recordarElegidos(clave, ids = []) {
  const utiles = ids.filter(Boolean);
  if (!utiles.length) return;
  const lista = [...new Set([...utiles, ...ultimosElegidos(clave)])].slice(0, CUANTOS_ULTIMOS);
  try {
    localStorage.setItem(PREFIJO_ULTIMOS + clave, JSON.stringify(lista));
  } catch {
    /* sin sitio en el almacén local, la lista se queda como estaba */
  }
}

function olvidarUltimos() {
  for (const clave of Object.keys(localStorage)) {
    if (clave.startsWith(PREFIJO_ULTIMOS)) localStorage.removeItem(clave);
  }
}

// ------------------------------------------- La compra, por plato o sección --

const CLAVE_VISTA_COMPRA = 'agenda.compra.vista';

/** Cómo se miró la última vez la compra de una comida. De este aparato. */
export const leerVistaDeCompra = () => (localStorage.getItem(CLAVE_VISTA_COMPRA) === 'seccion' ? 'seccion' : 'plato');

export function recordarVistaDeCompra(vista) {
  try {
    localStorage.setItem(CLAVE_VISTA_COMPRA, vista);
  } catch {
    /* sin sitio en el almacén local, la preferencia no se guarda */
  }
}

// -------------------------------------------- Secciones plegadas, por sitio --

const CLAVE_PLEGADAS = 'agenda.sitios.plegadas';

/**
 * Qué secciones de qué sitios están plegadas en este aparato.
 *
 * Es una preferencia de pantalla y no de quien mira —la misma familia que el
 * tema—, así que no se guarda en el registro ni se borra al cerrar sesión:
 * cambiar de persona en este aparato no tiene por qué desplegar nada.
 */
export function seccionPlegada(lugarId, claseId) {
  return Boolean(leerPlegadas()[`${lugarId}:${claseId}`]);
}

export function marcarSeccionPlegada(lugarId, claseId, plegada) {
  const plegadas = leerPlegadas();
  const clave = `${lugarId}:${claseId}`;
  if (plegada) plegadas[clave] = true;
  else delete plegadas[clave];
  try {
    localStorage.setItem(CLAVE_PLEGADAS, JSON.stringify(plegadas));
  } catch {
    /* sin sitio en el almacén local, la preferencia no se guarda */
  }
}

function leerPlegadas() {
  try {
    const guardadas = JSON.parse(localStorage.getItem(CLAVE_PLEGADAS) || '{}');
    return guardadas && typeof guardadas === 'object' ? guardadas : {};
  } catch {
    return {};
  }
}

// ----------------------------------------------------- Las frases de este día --

const PREFIJO_FRASES = 'agenda.frases.';

/**
 * Las frases de hoy de una voz, con el día al que pertenecen y por cuál se va.
 *
 * Hay dos voces —la frase del día y la de Lío— y cada una guarda la suya, de ahí
 * la clave. Aquí y no en el registro porque no son del hogar: cada uno recibe
 * las suyas, compuestas de lo que ese uno puede ver. Y con la fecha dentro en
 * lugar de una clave por día, que es lo que hace que no haya nada que barrer:
 * las de ayer no se borran, se dejan de reconocer.
 *
 * Vienen de cinco en cinco y se enseñan de una en una, así que hay que guardar
 * también por dónde va: sin el índice, cerrar la aplicación volvería a la
 * primera y las cuatro restantes no se verían nunca.
 *
 * Es un capricho, así que no se defiende de nada: sin sitio en el almacén se
 * pierden y al día siguiente se vuelven a pedir.
 */
export function frasesGuardadas(voz, fecha) {
  try {
    const guardadas = JSON.parse(localStorage.getItem(PREFIJO_FRASES + voz) || 'null');
    if (!guardadas || guardadas.fecha !== fecha) return null;
    const frases = (guardadas.frases || []).filter((f) => typeof f === 'string' && f);
    if (!frases.length) return null;
    const cual = Number.isInteger(guardadas.cual) ? guardadas.cual : 0;
    return { frases, cual: Math.min(Math.max(cual, 0), frases.length - 1) };
  } catch {
    return null;
  }
}

export function guardarFrases(voz, fecha, frases, cual = 0) {
  try {
    localStorage.setItem(PREFIJO_FRASES + voz, JSON.stringify({ fecha, frases, cual }));
  } catch {
    /* sin sitio, mañana se vuelven a pedir */
  }
}

function olvidarFrases() {
  for (const clave of Object.keys(localStorage)) {
    if (clave.startsWith(PREFIJO_FRASES) || clave === 'agenda.chispa') localStorage.removeItem(clave);
  }
}
