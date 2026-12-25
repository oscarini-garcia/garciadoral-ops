/**
 * El cuaderno de celebraciones desde Claude: leer lo de otros años, dictar notas y corregirlas.
 *
 * Son las herramientas de `specs/celebraciones.md` §7, con las reglas de la
 * pantalla (`celebraciones-reglas.js`). Solo se ofrecen con el enlace de quien
 * administra la casa: a los demás ni se les nombran, porque el cuaderno no les
 * llega (`filtrado.js`) y saber que existe ya sería contarles algo.
 */

import { Rechazo } from './portero/errores.js';
import {
  TEMAS, TOPE_DE_CELEBRACION, TOPE_DE_CUADERNO, TOPE_DE_DETALLE, TOPE_DE_TITULO_DE_NOTA, VERBOS,
  aniosDe, claveDeCelebracion, esAnio, fichaDe, fichasDe, limpiarNota, notaIgual, porAnios, porVerbo, sinAnio,
} from './celebraciones-reglas.js';
import {
  ESCRITURA, LECTURA, SUSTITUYE,
  asiQueda, cadena, conRef, deTipo, enumerar, escribir, firmaDe, llega, porRef, referencia, sinNadaQueCambiar,
  textoDe, tituloDe,
} from './asistente.js';

const MAXIMO_DE_NOTAS = 40;
const verboDe = (id) => VERBOS.find((v) => v.id === id)?.nombre || id;
const temaDe = (id) => TEMAS.find((t) => t.id === id)?.nombre || 'Lo demás';

const lineaDeNota = (instantanea, nota) => conRef(
  `  · ${nota.titulo}${nota.detalle ? `: ${nota.detalle}` : ''} (${[temaDe(nota.tema).toLowerCase(), firmaDe(instantanea, nota)].filter(Boolean).join('; ')})`,
  'nota', nota.id,
);

function lineasDeFicha(instantanea, ficha) {
  return [
    conRef(`${ficha.nombre} ${ficha.anio}`, 'celebracion', ficha.id),
    ...porVerbo(ficha.notas).flatMap((verbo) => [`${verbo.nombre}:`, ...verbo.notas.map((n) => lineaDeNota(instantanea, n))]),
    ...(ficha.notas.length ? [] : ['Sin notas todavía.']),
    ...(ficha.texto ? ['Como lo escribieron:', ...ficha.texto.split('\n').map((l) => `  ${l}`)] : []),
  ];
}

export const detalleDeCelebracion = (fila, instantanea) =>
  lineasDeFicha(instantanea, fichasDe(instantanea).find((f) => f.filas.some((x) => x.id === fila.id)));

export function detalleDeNota(nota, instantanea) {
  const suya = (instantanea.celebraciones || []).find((c) => c.id === nota.celebracion_id);
  return [
    `Nota de ${suya ? `${suya.nombre} ${suya.anio}` : 'una celebración'} [nota:${nota.id}]`,
    `${verboDe(nota.verbo)}: ${nota.titulo}`,
    nota.detalle ? `Detalle: ${nota.detalle}` : null,
    `Tema: ${temaDe(nota.tema)}.`,
    firmaDe(instantanea, nota) ? `Apuntada por ${firmaDe(instantanea, nota)}.` : null,
  ];
}

const anioDicho = (valor) => {
  if (!esAnio(valor)) throw new Rechazo('«anio» es un año con cuatro cifras: 2026');
  return Number(valor);
};

async function verCelebraciones(argumentos, { leer }) {
  const instantanea = await leer();
  const anio = llega(argumentos, 'anio') ? anioDicho(argumentos.anio) : null;
  const grupos = porAnios(instantanea);
  if (!grupos.length) return 'El cuaderno está vacío. Se empieza con apuntar_celebracion.';

  if (argumentos.celebracion) {
    const clave = claveDeCelebracion(argumentos.celebracion);
    const fichas = aniosDe(instantanea, clave).filter((f) => anio === null || f.anio === anio);
    if (!fichas.length) {
      const hay = [...new Set(fichasDe(instantanea).map((f) => `${f.nombre} ${f.anio}`))];
      return `No hay nada de «${argumentos.celebracion}»${anio ? ` en ${anio}` : ''}. En el cuaderno están: ${enumerar(hay)}.`;
    }
    return fichas.flatMap((f, i) => [...(i ? [''] : []), ...lineasDeFicha(instantanea, f)]).join('\n');
  }
  if (anio !== null) {
    const grupo = grupos.find((g) => g.anio === anio);
    if (!grupo) return `No hay nada de ${anio}.`;
    return grupo.fichas.flatMap((f, i) => [...(i ? [''] : []), ...lineasDeFicha(instantanea, f)]).join('\n');
  }
  return grupos.flatMap((g) => [`${g.anio}:`, ...g.fichas.map((f) => conRef(
    `  · ${f.nombre}, ${f.notas.length === 1 ? '1 nota' : `${f.notas.length} notas`}`, 'celebracion', f.id,
  ))]).join('\n');
}

async function apuntarCelebracion(argumentos, contexto) {
  const { leer, lector } = contexto;
  const instantanea = await leer();
  const nombre = sinAnio(tituloDe(argumentos.celebracion, 'celebracion', TOPE_DE_CELEBRACION));
  if (!claveDeCelebracion(nombre)) throw new Rechazo('falta el nombre de la celebración');
  const anio = anioDicho(argumentos.anio);
  const notas = Array.isArray(argumentos.notas) ? argumentos.notas : [];
  if (notas.length > MAXIMO_DE_NOTAS) throw new Rechazo(`de una vez, ${MAXIMO_DE_NOTAS} notas como mucho`);

  const ficha = fichaDe(instantanea, nombre, anio);
  const id = ficha?.id || crypto.randomUUID();
  const cambios = [];
  const dicho = textoDe(argumentos.texto, 'texto', TOPE_DE_CUADERNO);
  const texto = dicho && !(ficha?.texto || '').includes(dicho) ? dicho : '';
  if (!ficha) {
    cambios.push({ tipo: 'celebracion', id, campos: { nombre, anio, texto: texto || null, autor_id: lector.id, activo: 1 } });
  } else if (texto) {
    const suyo = String(ficha.filas[0].texto || '').trim();
    cambios.push({ tipo: 'celebracion', id, campos: { texto: textoDe([suyo, texto].filter(Boolean).join('\n'), 'texto', TOPE_DE_CUADERNO) } });
  }

  const nuevas = [];
  let repetidas = 0;
  notas.forEach((propuesta, i) => {
    const nota = limpiarNota(propuesta);
    if (!nota) throw new Rechazo(`la nota ${i + 1} necesita «titulo» y un «verbo» de estos: ${VERBOS.map((v) => v.id).join(', ')}`);
    if (notaIgual({ notas: [...(ficha?.notas || []), ...nuevas] }, nota)) { repetidas += 1; return; }
    nuevas.push(nota);
  });
  for (const nota of nuevas) {
    cambios.push({ tipo: 'nota_celebracion', id: crypto.randomUUID(), campos: { ...nota, celebracion_id: id, autor_id: lector.id, activo: 1 } });
  }

  if (cambios.length) await escribir(contexto, cambios);
  const despues = await leer();
  return [
    cambios.length ? 'Guardado en el cuaderno.' : 'No había nada nuevo que guardar.',
    repetidas ? `${repetidas === 1 ? 'Una nota ya estaba' : `${repetidas} notas ya estaban`}; no se repite${repetidas === 1 ? '' : 'n'}.` : null,
    'Así queda:',
    ...lineasDeFicha(despues, fichaDe(despues, nombre, anio)),
  ].filter(Boolean).join('\n');
}

const CAMPOS_DE_NOTA = ['verbo', 'tema', 'titulo', 'detalle'];

async function editarNota(argumentos, contexto) {
  const { id } = deTipo(porRef(await contexto.leer(), argumentos.ref), 'nota');
  sinNadaQueCambiar(argumentos, CAMPOS_DE_NOTA);
  const campos = {};
  if (llega(argumentos, 'verbo')) campos.verbo = argumentos.verbo;
  if (llega(argumentos, 'tema')) campos.tema = argumentos.tema;
  if (llega(argumentos, 'titulo')) campos.titulo = tituloDe(argumentos.titulo, 'titulo', TOPE_DE_TITULO_DE_NOTA);
  if (llega(argumentos, 'detalle')) campos.detalle = textoDe(argumentos.detalle, 'detalle', TOPE_DE_DETALLE) || null;
  await escribir(contexto, [{ tipo: 'nota_celebracion', id, campos }]);
  return (await asiQueda(contexto, 'nota', id)).filter(Boolean).join('\n');
}

const enumerado = (lista, descripcion) => ({ type: 'string', enum: lista.map((x) => x.id), description: descripcion });
const VERBO = enumerado(VERBOS, 'repetir (funcionó), cambiar (vale, pero de otra manera), quitar (no funcionó) u organizar '
  + '(lo que hay que preparar o tener en cuenta).');
const TEMA = enumerado(TEMAS, 'comida, regalos u otro. Las de comida vuelven al escribir el menú y las de regalos, en su ocasión.');
const ANIO = (descripcion) => ({ type: 'integer', minimum: 1950, maximum: 2100, description: descripcion });

export function herramientasDeCelebraciones(con) {
  return [
    {
      nombre: 'ver_celebraciones',
      titulo: 'Ver el cuaderno de celebraciones',
      descripcion: 'El cuaderno privado de quienes administran la casa: qué repetir, cambiar, quitar y organizar de cada '
        + 'celebración, año a año (Nochebuena, Reyes, un cumpleaños). Sin argumentos, la lista por años; con «celebracion», '
        + 'todos sus años; con «anio», todo ese año. Míralo antes de proponer el menú, la compra o los regalos de una celebración.',
      entrada: {
        type: 'object',
        properties: {
          celebracion: cadena('Qué celebración: «Nochebuena», sin el año.'),
          anio: ANIO('Solo ese año.'),
        },
        additionalProperties: false,
      },
      anotaciones: LECTURA,
      hacer: con(verCelebraciones),
    },
    {
      nombre: 'apuntar_celebracion',
      titulo: 'Apuntar cómo fue una celebración',
      descripcion: 'Guarda en el cuaderno cómo fue una celebración de un año, aunque sea de hace tiempo; si no estaba, la crea. '
        + 'Pasa en «texto» lo que te han dictado, tal cual, y repártelo en «notas»: una por cosa, sin añadir nada que no hayan '
        + 'dicho. Ejemplo: «los boquerones no triunfaron, mejor gildas» → {"verbo": "quitar", "tema": "comida", "titulo": '
        + '"Boquerones", "detalle": "No triunfaron. Mejor gildas"}. Lo que ya está no se repite. '
        + 'Si algo no se entiende o se puede leer de dos maneras, pregúntalo antes de guardarlo.',
      entrada: {
        type: 'object',
        properties: {
          celebracion: cadena('Qué celebración, sin el año: «Nochebuena».'),
          anio: ANIO('De qué año.'),
          texto: cadena('Lo dictado, con sus palabras. Se conserva junto a las notas.'),
          notas: {
            type: 'array', maxItems: MAXIMO_DE_NOTAS, description: 'Las notas.',
            items: {
              type: 'object',
              properties: {
                verbo: VERBO, tema: TEMA,
                titulo: cadena('De qué se habla, corto: «Coulis de mango».'),
                detalle: cadena('El matiz: «Bien, pero hacer menos».'),
              },
              required: ['verbo', 'titulo'],
              additionalProperties: false,
            },
          },
        },
        required: ['celebracion', 'anio'],
        additionalProperties: false,
      },
      anotaciones: ESCRITURA,
      hacer: con(apuntarCelebracion),
    },
    {
      nombre: 'editar_nota_celebracion',
      titulo: 'Corregir una nota del cuaderno',
      descripcion: 'Cambia una nota de una celebración: el verbo, el tema, de qué habla o el detalle. Solo se toca lo que se '
        + 'pasa. Para quitarla, borrar.',
      entrada: {
        type: 'object',
        properties: {
          ref: referencia('nota:…, que sale en ver_celebraciones'),
          verbo: VERBO, tema: TEMA,
          titulo: cadena('De qué se habla.'),
          detalle: cadena('El detalle entero; vacío para quitarlo.'),
        },
        required: ['ref'],
        additionalProperties: false,
      },
      anotaciones: SUSTITUYE,
      hacer: con(editarNota),
    },
  ];
}
