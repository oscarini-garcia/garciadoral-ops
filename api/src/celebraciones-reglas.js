/**
 * Las reglas del cuaderno de celebraciones: cómo se juntan los años y qué nota vuelve al preparar el siguiente.
 *
 * El mismo fichero está en `pwa/publico/js/` y en `api/src/`, y
 * `pwa/test/celebraciones.test.js` falla si se separan: la pantalla y Claude no
 * pueden entender de dos maneras que «Reyes 2026» y «Reyes» son lo mismo. Aquí
 * no se lee ni se escribe nada (`specs/celebraciones.md` §4 y §6).
 */

import { claveDeNombre, esComida, menuDe } from './compra-reglas.js';

/** Lo que se hace con una nota el año siguiente, en el orden en que se lee. */
export const VERBOS = [
  { id: 'repetir', nombre: 'Repetir', signo: '✓' },
  { id: 'cambiar', nombre: 'Cambiar', signo: '~' },
  { id: 'quitar', nombre: 'Quitar', signo: '×' },
  { id: 'organizar', nombre: 'Organizar', signo: '!' },
];

/** De qué habla: decide si vuelve en el menú o en los regalos. */
export const TEMAS = [
  { id: 'comida', nombre: 'Comida' },
  { id: 'regalos', nombre: 'Regalos' },
  { id: 'otro', nombre: 'Lo demás' },
];

export const TOPE_DE_CELEBRACION = 80;
export const TOPE_DE_TITULO_DE_NOTA = 120;
export const TOPE_DE_DETALLE = 500;
/** El cuaderno entero de un año, y lo que se reparte de una vez. */
export const TOPE_DE_CUADERNO = 8000;

export const esAnio = (valor) => Number.isInteger(Number(valor)) && Number(valor) >= 1950 && Number(valor) <= 2100;

const VACIAS = new Set(['de', 'del', 'el', 'la', 'lo', 'al', 'a', 'en', 'con', 'y', 'o', 'e', 'ni', 'un', 'una', 'para', 'por', 'que', 'se', 'los', 'las']);

const palabrasDe = (texto) => claveDeNombre(String(texto || '').replace(/[^\p{L}\p{N}\s]/gu, ' '))
  .split(' ').filter((p) => p && !VACIAS.has(p));

/** «Reyes 2026», «Los Reyes» y «reyes» son la misma celebración. */
export const claveDeCelebracion = (nombre) =>
  palabrasDe(String(nombre || '').replace(/\b(19|20)\d{2}\b/g, ' ')).join(' ');

/** El nombre sin el año, que va en su propio campo. */
export const sinAnio = (nombre) => String(nombre || '').replace(/\s*\b(19|20)\d{2}\b\s*/g, ' ').replace(/\s+/g, ' ').trim();

const viva = (fila) => fila && fila.activo !== false && fila.activo !== 0;
const porCreacion = (a, b) => String(a.creado_en || '').localeCompare(String(b.creado_en || ''));

/** El orden de las de Navidad es el suyo; las demás, detrás y por su nombre. */
const NOMBRES = ['Nochebuena', 'Navidad', 'Nochevieja', 'Año Nuevo', 'Reyes'];
const CONOCIDAS = NOMBRES.map(claveDeCelebracion);
const puestoDe = (clave) => (CONOCIDAS.includes(clave) ? CONOCIDAS.indexOf(clave) : CONOCIDAS.length);

/**
 * Una ficha por celebración y año, con sus notas y su cuaderno. Dos filas de la
 * misma —dos teléfonos sin conexión que la crean a la vez— se leen como una.
 */
export function fichasDe(datos) {
  const fichas = new Map();
  for (const fila of (datos?.celebraciones || []).filter(viva).sort(porCreacion)) {
    const clave = claveDeCelebracion(fila.nombre) || fila.id;
    const llave = `${clave}|${Number(fila.anio)}`;
    const ficha = fichas.get(llave);
    if (ficha) ficha.filas.push(fila);
    else fichas.set(llave, { clave, nombre: fila.nombre, anio: Number(fila.anio), id: fila.id, filas: [fila] });
  }
  const notas = (datos?.notas_celebracion || []).filter(viva).sort(porCreacion);
  return [...fichas.values()].map((ficha) => {
    const ids = new Set(ficha.filas.map((f) => f.id));
    return {
      ...ficha,
      notas: notas.filter((n) => ids.has(n.celebracion_id)),
      texto: ficha.filas.map((f) => String(f.texto || '').trim()).filter(Boolean).join('\n'),
    };
  });
}

/** Lo que se ve al abrir: un grupo por año, el último arriba. */
export function porAnios(datos) {
  const anios = new Map();
  for (const ficha of fichasDe(datos)) anios.set(ficha.anio, [...(anios.get(ficha.anio) || []), ficha]);
  return [...anios.entries()].sort((a, b) => b[0] - a[0]).map(([anio, fichas]) => ({
    anio,
    fichas: fichas.sort((a, b) => puestoDe(a.clave) - puestoDe(b.clave) || a.nombre.localeCompare(b.nombre, 'es')),
  }));
}

/** Los años de una celebración, el último primero. */
export const aniosDe = (datos, clave) => fichasDe(datos).filter((f) => f.clave === clave).sort((a, b) => b.anio - a.anio);

export const fichaDe = (datos, nombre, anio) =>
  fichasDe(datos).find((f) => f.clave === claveDeCelebracion(nombre) && f.anio === Number(anio)) || null;

// ------------------------------------------- Las comidas y el cuaderno, juntos --

/** Lo que dice qué se come y no qué se celebra: «Cena de Nochebuena». */
const COMIDAS = new Set(['cena', 'comida', 'almuerzo', 'desayuno', 'merienda', 'aperitivo', 'brunch']);
const sinLaComida = (clave) => clave.split(' ').filter((p) => !COMIDAS.has(p)).join(' ');

const primerDia = (evento) => String(evento.inicio || '').slice(0, 10);
const ultimoDia = (evento) => String(evento.fin || evento.inicio || '').slice(0, 10);
const dosCifras = (dia) => `${Number(dia.slice(8, 10))}/${Number(dia.slice(5, 7))}`;

/** ¿Es esta una comida con invitados ya terminada? El mismo día todavía no. */
export const yaPaso = (evento, hoy) => ultimoDia(evento) < hoy;

/** Las comidas con invitados, con el nombre y el año que les tocan en el cuaderno. */
function comidasDelCuaderno(datos) {
  const fichas = fichasDe(datos);
  const usados = new Set();
  return (datos?.eventos || [])
    .filter((e) => viva(e) && e.origen === 'manual' && esComida(datos, e))
    .sort((a, b) => String(a.inicio).localeCompare(String(b.inicio)))
    .map((evento) => {
      const anio = Number(primerDia(evento).slice(0, 4));
      const clave = claveDeCelebracion(evento.titulo);
      const corta = sinLaComida(clave);
      const conocida = (c) => fichas.find((f) => f.clave === c)?.nombre || NOMBRES.find((n) => claveDeCelebracion(n) === c);
      let nombre = conocida(clave) || (corta && conocida(corta)) || sinAnio(evento.titulo);
      // Dos «Cena con amigos» del mismo año no comparten notas: la segunda lleva su día.
      if (usados.has(`${claveDeCelebracion(nombre)}|${anio}`)) nombre = `${nombre} ${dosCifras(primerDia(evento))}`;
      usados.add(`${claveDeCelebracion(nombre)}|${anio}`);
      return { evento, nombre, anio, ficha: fichas.find((f) => f.clave === claveDeCelebracion(nombre) && f.anio === anio) || null };
    });
}

/**
 * El listado entero: las comidas que vienen, la más próxima primero, y lo que ya
 * pasó por años, junten notas o no (`specs/celebraciones.md` §4).
 */
export function listadoDeCelebraciones(datos, hoy) {
  const comidas = comidasDelCuaderno(datos);
  const porVenir = comidas.filter((c) => !yaPaso(c.evento, hoy));
  const conFicha = new Set(comidas.filter((c) => c.ficha).map((c) => c.ficha.id));
  const pasadas = [
    ...comidas.filter((c) => yaPaso(c.evento, hoy)),
    ...fichasDe(datos).filter((f) => !conFicha.has(f.id)).map((ficha) => ({ evento: null, nombre: ficha.nombre, anio: ficha.anio, ficha })),
  ];
  const cuando = (c) => (c.evento ? primerDia(c.evento) : '');
  const anios = [...new Set(pasadas.map((c) => c.anio))].sort((a, b) => b - a);
  return {
    porVenir,
    pasadas: anios.map((anio) => ({
      anio,
      entradas: pasadas.filter((c) => c.anio === anio).sort((a, b) => {
        const [x, y] = [claveDeCelebracion(a.nombre), claveDeCelebracion(b.nombre)].map(puestoDe);
        return x - y || cuando(b).localeCompare(cuando(a)) || a.nombre.localeCompare(b.nombre, 'es');
      }),
    })),
  };
}

/** Una comida en el cuaderno: con qué nombre y año, y su ficha si ya la tiene. */
export const enElCuaderno = (datos, eventoId) => comidasDelCuaderno(datos).find((c) => c.evento.id === eventoId) || null;

/** La comida de una ficha, si la hubo en la aplicación. */
export const comidaDeFicha = (datos, ficha) => comidasDelCuaderno(datos).find((c) => c.ficha?.id === ficha.id)?.evento || null;

/** ¿Falta contar cómo fue? Con una nota o un texto ya no se pregunta. */
export const faltaValorar = (ficha) => !ficha || (!ficha.notas.length && !ficha.texto);

/** La nota que ya habla de un plato por su nombre exacto. */
export const notaDePlato = (ficha, plato) => (ficha?.notas || []).find((n) =>
  n.tema !== 'regalos' && n.verbo !== 'organizar' && claveDeNombre(n.titulo) === claveDeNombre(plato.nombre)) || null;

/**
 * Lo valorado, convertido en cambios. `platos` lleva solo los que se han tocado:
 * el que ya tenía nota la corrige, y el que se queda sin verbo la pierde.
 */
export function cambiosDeComoFue(datos, { nombre, anio, eventoId = null, platos = {}, sueltas = [], texto = '', autorId, nuevoId }) {
  const ficha = fichaDe(datos, nombre, anio);
  const id = ficha?.id || nuevoId();
  const cambios = [];
  const poner = (campos) => cambios.push({ tipo: 'nota_celebracion', id: nuevoId(), campos: { ...campos, celebracion_id: id, autor_id: autorId, activo: 1 } });
  const nuevo = String(texto || '').trim();
  if (!ficha) {
    cambios.push({ tipo: 'celebracion', id, campos: { nombre: sinAnio(nombre), anio, texto: nuevo || null, autor_id: autorId, activo: 1 } });
  } else if (nuevo && !ficha.texto.includes(nuevo)) {
    const suyo = String(ficha.filas[0].texto || '').trim();
    cambios.push({ tipo: 'celebracion', id, campos: { texto: [suyo, nuevo].filter(Boolean).join('\n') } });
  }
  for (const plato of eventoId ? menuDe(datos, eventoId) : []) {
    const dicho = platos[plato.id];
    if (!dicho) continue;
    const ya = notaDePlato(ficha, plato);
    const detalle = String(dicho.detalle || '').trim() || null;
    if (ya && !dicho.verbo) cambios.push({ tipo: 'nota_celebracion', id: ya.id, campos: { activo: 0 } });
    else if (ya && (ya.verbo !== dicho.verbo || (ya.detalle || null) !== detalle)) cambios.push({ tipo: 'nota_celebracion', id: ya.id, campos: { verbo: dicho.verbo, detalle } });
    else if (!ya && dicho.verbo) poner({ verbo: dicho.verbo, tema: 'comida', titulo: String(plato.nombre).slice(0, TOPE_DE_TITULO_DE_NOTA), detalle });
  }
  for (const { duda: _sinContestar, ...nota } of sueltas) if (!notaIgual(ficha, nota)) poner(nota);
  return cambios;
}

/** Las notas de una ficha por verbo, solo los que tienen alguna. */
export const porVerbo = (notas) => VERBOS
  .map((verbo) => ({ ...verbo, notas: notas.filter((n) => n.verbo === verbo.id) }))
  .filter((verbo) => verbo.notas.length);

/** Si una nota ya está dicha en esa ficha: el mismo verbo y el mismo título. */
export const notaIgual = (ficha, nota) => (ficha?.notas || []).find((n) =>
  n.verbo === nota.verbo && claveDeNombre(n.titulo) === claveDeNombre(nota.titulo)) || null;

const dentro = (unas, otras) => unas.length > 0 && unas.every((p) => otras.includes(p));

/**
 * Lo que se dijo de un plato otros años, lo más reciente primero.
 *
 * El plato no se llama igual de un año a otro, así que basta con que uno de los
 * dos nombres contenga las palabras del otro: «Pastas saladas» es «Pastas de
 * hojaldre saladas». Una nota que habla de varios —«Cangrejo, wagyu y salmón»—
 * se mira por partes.
 */
export function notasDelPlato(datos, nombre) {
  const plato = palabrasDe(nombre);
  if (!plato.length || plato.join('').length < 3) return [];
  return fichasDe(datos).sort((a, b) => b.anio - a.anio).flatMap((ficha) => ficha.notas
    .filter((nota) => nota.tema !== 'regalos')
    .filter((nota) => String(nota.titulo).split(/,|;|\s+(?:y|o|e|ni)\s+/i).map(palabrasDe)
      .some((parte) => dentro(parte, plato) || dentro(plato, parte)))
    .map((nota) => ({ nota, ficha })));
}

/** Los años de una celebración que se nombra dentro de un título: «Cena de Nochebuena». */
export function fichasDelTitulo(datos, titulo) {
  const palabras = palabrasDe(sinAnio(titulo));
  const claves = [...new Set(fichasDe(datos).map((f) => f.clave))]
    .filter((clave) => dentro(clave.split(' '), palabras))
    .sort((a, b) => b.length - a.length);
  return claves.length ? aniosDe(datos, claves[0]) : [];
}

/** Lo que se dijo de los regalos de una ocasión, lo más reciente primero. */
export const notasDeRegalos = (datos, nombre) => aniosDe(datos, claveDeCelebracion(nombre))
  .flatMap((ficha) => ficha.notas.filter((n) => n.tema === 'regalos').map((nota) => ({ nota, ficha })));

/** «Nochebuena 2026 · Quitar: no triunfaron. Quizá mejor gildas.» */
export function fraseDeNota({ nota, ficha }) {
  const verbo = VERBOS.find((v) => v.id === nota.verbo)?.nombre || 'Nota';
  return `${ficha.nombre} ${ficha.anio} · ${verbo}: ${nota.detalle || nota.titulo}`;
}

/** Una nota propuesta o dictada, limpia; `null` si no tiene qué decir. */
export function limpiarNota({ verbo, tema, titulo, detalle } = {}) {
  const una = (texto, tope) => String(texto || '').replace(/\s+/g, ' ').trim().slice(0, tope);
  const nombre = una(titulo, TOPE_DE_TITULO_DE_NOTA);
  if (!nombre || !VERBOS.some((v) => v.id === verbo)) return null;
  return {
    verbo, tema: TEMAS.some((t) => t.id === tema) ? tema : 'otro', titulo: nombre, detalle: una(detalle, TOPE_DE_DETALLE) || null,
  };
}
