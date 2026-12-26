/**
 * Qué ha cambiado entre dos versiones de una receta, palabra a palabra, para
 * pintarlo de otro color (`specs/propuesta-receta-en-texto.html`, C1).
 *
 * Una parte es `{ texto, que }`, con `que` 'igual', 'nuevo' o 'quitado'. Lo nuevo
 * va delante de lo que sustituye: «550 ml ~~450 ml~~ de leche».
 */
import { lineasDe } from './receta-cantidades.js';

/** Con menos palabras en común que esto, es otra frase y no una corregida. */
const PARECIDO = 0.34;

/** Los pasos para ir de `a` a `b`: lo común más largo, y lo demás se quita o entra. */
function recorrido(a, b) {
  const largo = Array.from({ length: a.length + 1 }, () => new Uint16Array(b.length + 1));
  for (let i = a.length - 1; i >= 0; i -= 1) {
    for (let j = b.length - 1; j >= 0; j -= 1) {
      largo[i][j] = a[i] === b[j] ? largo[i + 1][j + 1] + 1 : Math.max(largo[i + 1][j], largo[i][j + 1]);
    }
  }
  const pasos = [];
  let [i, j] = [0, 0];
  while (i < a.length || j < b.length) {
    if (i < a.length && j < b.length && a[i] === b[j]) pasos.push([i++, j++]);
    else if (j >= b.length || (i < a.length && largo[i + 1][j] >= largo[i][j + 1])) pasos.push([i++, null]);
    else pasos.push([null, j++]);
  }
  return pasos;
}

const palabrasDe = (texto) => String(texto || '').match(/\S+\s*|^\s+/g) || [];

/** Una frase corregida. Si es otra del todo sale entera nueva, sin la de antes. */
export function partesDe(antes, ahora) {
  if (antes === ahora) return ahora ? [{ texto: ahora, que: 'igual' }] : [];
  if (!ahora) return [{ texto: antes, que: 'quitado' }];
  const [a, b] = [palabrasDe(antes), palabrasDe(ahora)];
  const llano = (p) => p.trim();
  const pasos = recorrido(a.map(llano), b.map(llano));
  const iguales = pasos.filter(([i, j]) => i !== null && j !== null).length;
  if (iguales / Math.max(a.length, b.length, 1) < PARECIDO) return [{ texto: ahora, que: 'nuevo' }];

  const partes = [];
  const poner = (que, texto) => {
    if (!texto) return;
    if (partes.at(-1)?.que === que) partes.at(-1).texto += texto;
    else partes.push({ texto, que });
  };
  let [entra, sale] = ['', ''];
  const vaciar = () => {
    // Quitar lo del final no puede pegar lo tachado a lo de delante.
    if (sale && partes.length && !/\s$/.test(entra || partes.at(-1).texto)) {
      if (entra) entra += ' '; else poner(partes.at(-1).que, ' ');
    }
    poner('nuevo', entra);
    poner('quitado', sale);
    [entra, sale] = ['', ''];
  };
  for (const [i, j] of pasos) {
    if (i === null) entra += b[j];
    else if (j === null) sale += a[i];
    else {
      if (sale && !/\s$/.test(sale)) sale += ' ';
      vaciar();
      poner('igual', b[j]);
    }
  }
  vaciar();
  return partes;
}

/** Las palabras que dicen de qué va una línea: ni cifras, ni «g», ni «de». */
function materiaDe(linea) {
  const palabras = (linea.toLowerCase().match(/\p{L}+/gu) || []);
  const largas = palabras.filter((p) => p.length > 3 && !/^(para|unos|unas|sobre|hasta)$/.test(p)).map((p) => p.replace(/e?s$/, ''));
  return new Set(largas.length ? largas : palabras);
}
function parecido(a, b) {
  const [x, y] = [materiaDe(a), materiaDe(b)];
  const comunes = [...x].filter((p) => y.has(p)).length;
  return comunes / Math.max(x.size, y.size, 1);
}

/**
 * Las líneas de ahora con las quitadas en su sitio: `{ texto, partes }`, y
 * `quitada` en las que ya no están. Una línea sin cambios no lleva `partes`. Con
 * `reescritas`, una que es otra del todo sustituye a la que había sin enseñarla:
 * es como se leen los pasos.
 */
export function cambiosDeLineas(antes, ahora, { reescritas = false } = {}) {
  const [a, b] = [lineasDe(antes), lineasDe(ahora)];
  const salen = [];
  let [fuera, dentro] = [[], []];
  const quitada = (texto) => ({ texto, quitada: true, partes: [{ texto, que: 'quitado' }] });
  const cerrar = () => {
    // Cada línea que entra, con la que sustituye si es la misma corregida.
    const libres = new Set(fuera);
    const parejas = dentro.map((j) => {
      let mejor = null;
      let cuanto = PARECIDO;
      for (const i of libres) {
        const valor = parecido(a[i], b[j]);
        if (valor > cuanto) { mejor = i; cuanto = valor; }
      }
      if (mejor !== null) libres.delete(mejor);
      return mejor;
    });
    if (reescritas) parejas.filter((p) => p === null).forEach(() => libres.delete([...libres][0]));
    dentro.forEach((j, n) => {
      if (parejas[n] !== null) {
        for (const i of [...libres].filter((k) => k < parejas[n])) { salen.push(quitada(a[i])); libres.delete(i); }
      }
      salen.push({ texto: b[j], partes: parejas[n] === null ? [{ texto: b[j], que: 'nuevo' }] : partesDe(a[parejas[n]], b[j]) });
    });
    for (const i of libres) salen.push(quitada(a[i]));
    [fuera, dentro] = [[], []];
  };
  for (const [i, j] of recorrido(a, b)) {
    if (i === null) dentro.push(j);
    else if (j === null) fuera.push(i);
    else { cerrar(); salen.push({ texto: b[j] }); }
  }
  cerrar();
  return salen;
}
