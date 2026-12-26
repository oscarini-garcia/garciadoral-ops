/**
 * Las cantidades de una receta escrita, llevadas de unos comensales a otros sin
 * IA (`specs/compra-y-comidas-con-invitados.md` §6). Las líneas son texto libre:
 * solo se toca la cantidad que se reconoce, y lo demás se queda como está.
 */
import { numeroDe, textoDeCantidad, unidadDe } from './compra-reglas.js';

export const lineasDe = (texto) => String(texto || '').split('\n').map((l) => l.trim()).filter(Boolean);

const NUMERO = '(?:\\d+\\s*/\\s*\\d+|\\d+(?:[.,]\\d+)?|[½¼¾])';
const FRACCIONES = { '½': 0.5, '¼': 0.25, '¾': 0.75 };
// «2 kg», «6 dientes», «9 a 10 litros»; un porcentaje no es una cantidad.
const CANTIDAD = `(${NUMERO})(?:(\\s*(?:a|-|–|o)\\s*)(${NUMERO}))?(?![\\d.,/]|\\s*[%ºx×])(\\s*)(\\p{L}+)?`;
const AL_EMPEZAR = new RegExp(`^(\\s*)${CANTIDAD}`, 'u');
const TRAS_LA_COMA = new RegExp(`(,\\s+)${CANTIDAD}`, 'u');
const EN_MEDIO = new RegExp(`(\\s)${CANTIDAD}`, 'gu');

const valorDe = (texto) => FRACCIONES[texto] ?? numeroDe(texto.replace(/\s/g, ''));
const alPaso = (n, paso) => Number((Math.max(1, Math.round(n / paso)) * paso).toFixed(2));
const enCifra = (n) => (n === 0.5 ? '1/2' : String(n).replace('.', ','));

/** Redondeado a lo que se puede medir en una cocina. */
function medible(n, unidad, enteros) {
  if (unidad === 'g' || unidad === 'ml') return alPaso(n, n >= 50 ? 5 : 1);
  if (unidad === 'kg' || unidad === 'l') return alPaso(n, n >= 10 ? 0.5 : 0.05);
  if (enteros) return Math.max(1, Math.ceil(n - 0.02));
  return alPaso(n, n >= 5 ? 1 : 0.5);
}

/** Una fuente, dos fuentes: solo los recipientes y piezas de uso corriente. */
const SE_CUENTA = /^(fuente|bandeja|olla|cazuela|molde|pierna|pieza|barra|taza|vaso|hoja|huevo|cebolla|zanahoria|patata|puerro|tomate|calabaza|pimiento)(s?)$/i;
const enNumero = (palabra, n) => palabra.replace(SE_CUENTA, (_, una) => (n <= 1 ? una : `${una}s`));

function escalar([, delante, uno, hasta, otro, hueco, palabra = ''], factor, enteros) {
  const unidad = palabra ? unidadDe(palabra) : null;
  let cuanto = [uno, otro].filter(Boolean).map((t) => valorDe(t) * factor);
  let medida = unidad;
  // 0,4 kg son 400 g, y 1500 ml son 1,5 l.
  const mayor = Math.max(...cuanto);
  const cambio = { kg: ['g', mayor < 1, 1000], l: ['ml', mayor < 1, 1000], g: ['kg', mayor >= 1000, 0.001], ml: ['l', mayor >= 1000, 0.001] }[unidad];
  if (cambio?.[1]) { cuanto = cuanto.map((n) => n * cambio[2]); [medida] = cambio; }
  cuanto = cuanto.map((n) => medible(n, medida, enteros));
  const ultimo = cuanto.at(-1);
  // La palabra que se escribió se conserva mientras siga valiendo.
  const como = medida === unidad && (ultimo > 1) === (Math.max(valorDe(uno), otro ? valorDe(otro) : 0) > 1) ? palabra
    : medida && medida !== 'ud' ? textoDeCantidad(ultimo, medida).replace(/^\S+\s?/, '') : enNumero(palabra, ultimo);
  return `${delante}${cuanto.map(enCifra).join(hasta || '')}${como && !hueco && medida !== unidad ? ' ' : hueco}${como}`;
}

/** Una línea de ingrediente. Lo que va entre paréntesis es una nota y no se toca. */
export function lineaEnProporcion(linea, factor) {
  const nota = linea.indexOf('(');
  const cuerpo = nota < 0 ? linea : linea.slice(0, nota);
  let hallada = AL_EMPEZAR.exec(cuerpo) || TRAS_LA_COMA.exec(cuerpo);
  if (!hallada) hallada = [...cuerpo.matchAll(EN_MEDIO)].find((m) => m[6] && unidadDe(m[6]));
  if (!hallada || !(valorDe(hallada[2]) > 0)) return linea;
  return cuerpo.slice(0, hallada.index) + escalar(hallada, factor, false)
    + cuerpo.slice(hallada.index + hallada[0].length) + (nota < 0 ? '' : linea.slice(nota));
}

export const ingredientesEnProporcion = (texto, factor) => (factor === 1 ? texto
  : String(texto || '').split('\n').map((l) => lineaEnProporcion(l, factor)).join('\n'));

/** Lo que dice el menú, «5 kg de patata, 2 fuentes»: cada parte por su lado, y lo
 *  que se cuenta, entero. */
export const cantidadEnProporcion = (texto, factor) => (factor === 1 ? texto
  : String(texto || '').split(/(,\s+)/).map((parte) => {
    const hallada = AL_EMPEZAR.exec(parte);
    return hallada && valorDe(hallada[2]) > 0 ? escalar(hallada, factor, true) + parte.slice(hallada[0].length) : parte;
  }).join(''));

/** La nota del plato con la frase de cuándo se hace puesta al día: sustituye a la
 *  de antes si está, y si no va delante de lo que ya diga. */
export function notaConCuando(nota, antes, ahora) {
  const hay = String(nota || '').trim();
  if (!ahora || hay.includes(ahora)) return hay;
  if (antes && hay.includes(antes)) return hay.replace(antes, () => ahora);
  return hay ? `${ahora.replace(/[.\s]+$/, '')}. ${hay}` : ahora;
}
