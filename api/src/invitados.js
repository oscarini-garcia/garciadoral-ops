/**
 * La página de un evento para quien no tiene la aplicación: un enlace por invitado, y qué se le enseña.
 *
 * Especificado en `specs/pagina-para-invitados.md` §2 a §4. El enlace es la
 * credencial, como el de Claude (`mcp/enlace.js`): el `id` sale al azar y la
 * firma se recalcula, así que una copia de la base no abre ninguna página.
 *
 * **Lo que sale se escribe campo a campo** en `paginaDe`, y no recortando la
 * instantánea: a un desconocido no puede llegarle una columna nueva solo porque
 * alguien la añadió. Regalos, comentarios, compra, notas y cuaderno no se
 * nombran aquí, y por eso no salen.
 */

import { SinCredencial, Rechazo } from './portero/errores.js';
import { coincideEnTiempoConstante } from './portero/sesion.js';
import { LA_CASA, comensalesDe, deFamilia, losQueTraen, menuDe } from './compra-reglas.js';

/** `<id>.<firma>`, en hexadecimal: hay aplicaciones de mensajes que se comen un
 *  guion al final de una dirección, y base64url puede acabar en uno. */
const FORMA = /^([0-9a-f]{32})\.([0-9a-f]{32})$/;
const ANOTAR_CADA_MS = 10 * 60 * 1000;
/** Para quien viene y no está en Gente. */
export const PARA_TODOS = 'todos';
const ENCABEZAN = ['padre', 'madre', 'pareja'];

const aHex = (datos) => [...new Uint8Array(datos)].map((o) => o.toString(16).padStart(2, '0')).join('');

/** El prefijo separa este uso de la clave del de las sesiones y el de Claude. */
async function firmar(secreto, { id, evento_id: eventoId, para }) {
  if (!secreto) throw new Error('falta SESION_SECRETO');
  const codificar = (t) => new TextEncoder().encode(t);
  const clave = await crypto.subtle.importKey('raw', codificar(secreto), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return aHex(await crypto.subtle.sign('HMAC', clave, codificar(`evento:${id}:${eventoId}:${para}`))).slice(0, 32);
}

/** Va detrás de `#` a propósito: esa parte de una dirección no sale del
 *  navegador, así que no queda en ningún registro del servidor. */
export const direccionDe = async (web, secreto, fila) => `${web}/e/#${fila.id}.${await firmar(secreto, fila)}`;

// ------------------------------------------------------------- Las fechas --

const ultimoDia = (evento) => String(evento.fin || evento.inicio).slice(0, 10);

/** El último día que funciona: el siguiente al evento, que una cena acaba de madrugada. */
export const validaHasta = (evento) =>
  new Date(Date.parse(`${ultimoDia(evento)}T00:00:00Z`) + 86400000).toISOString().slice(0, 10);

/** Solo lo escrito a mano y con un día: de lo que se repite no se sabría cuál enseñar. */
export const admitePagina = (evento) => evento.origen === 'manual' && (evento.repeticion || 'ninguna') === 'ninguna';

// ------------------------------------------------------------ Quién viene --

/**
 * Los que vienen, en grupos: cada familia junta y cada suelto por su lado. Los
 * de casa van aparte, que a ellos no se les manda ningún enlace. Quien está en
 * dos familias sale en la que encabeza.
 */
export function gruposDelEvento(registro, evento) {
  const familias = new Set((registro.familias || []).map((f) => f.id));
  const grupos = new Map();
  for (const { persona_id: personaId } of evento.participantes || []) {
    const persona = registro.personas.find((p) => p.id === personaId);
    if (!persona) continue;
    const suyas = (registro.familia_miembros || []).filter((m) => m.persona_id === personaId && familias.has(m.familia_id));
    const suya = suyas.find((m) => ENCABEZAN.includes(m.relacion)) || suyas[0];
    const para = persona.circulo === 'familia' ? LA_CASA : suya ? deFamilia(suya.familia_id) : personaId;
    if (!grupos.has(para)) grupos.set(para, { para, personas: [] });
    grupos.get(para).personas.push(persona);
  }
  return [...grupos.values()].sort((a, b) => (a.para === LA_CASA) - (b.para === LA_CASA));
}

const nombresDe = (personas) => personas.map((p) => p.nombre);

export function enSeguido(nombres) {
  const ultimo = nombres[nombres.length - 1];
  return nombres.length < 2 ? ultimo || '' : `${nombres.slice(0, -1).join(', ')} ${/^h?i(?!e)/i.test(ultimo) ? 'e' : 'y'} ${ultimo}`;
}

// ----------------------------------------------------------- Los enlaces --

const vivosDe = async (db, eventoId) => (await db
  .prepare('SELECT * FROM enlace_evento WHERE evento_id = ? AND activo = 1').bind(eventoId).all()).results;

/** Una línea por invitado, con su enlace si ya lo tiene. */
export async function invitadosDe(db, { web, secreto }, registro, evento) {
  const vivos = await vivosDe(db, evento.id);
  const grupos = gruposDelEvento(registro, evento).filter((g) => g.para !== LA_CASA)
    .map((g) => ({ para: g.para, nombre: enSeguido(nombresDe(g.personas)) }));
  const sinNombre = (comensalesDe(evento) || 0) > (evento.participantes || []).length;
  if (!grupos.length || sinNombre || vivos.some((v) => v.para === PARA_TODOS)) {
    grupos.push({ para: PARA_TODOS, nombre: grupos.length ? 'Los demás' : 'Los invitados' });
  }
  return Promise.all(grupos.map(async (g) => {
    const fila = vivos.find((v) => v.para === g.para);
    return { ...g, url: fila ? await direccionDe(web, secreto, fila) : null, usado_en: fila?.usado_en || null };
  }));
}

/** El enlace de un invitado: el que ya tiene o, si no, uno nuevo. */
export async function crearEnlaceDeInvitado(db, registro, evento, para, personaId, ahora = new Date().toISOString()) {
  const viene = para === PARA_TODOS || gruposDelEvento(registro, evento).some((g) => g.para === para && para !== LA_CASA);
  if (!viene) throw new Rechazo('esa persona ya no viene a este evento');
  if ((await vivosDe(db, evento.id)).some((v) => v.para === para)) return;
  await db.prepare('INSERT INTO enlace_evento (id, evento_id, para, creado_por_id, creado_en, activo) VALUES (?, ?, ?, ?, ?, 1)')
    .bind(aHex(crypto.getRandomValues(new Uint8Array(16))), evento.id, para, personaId, ahora).run();
}

/** Apaga el de un invitado o, sin decir cuál, todos los del evento. */
export const quitarEnlacesDeEvento = (db, eventoId, para = null) => (para
  ? db.prepare('UPDATE enlace_evento SET activo = 0 WHERE evento_id = ? AND para = ?').bind(eventoId, para)
  : db.prepare('UPDATE enlace_evento SET activo = 0 WHERE evento_id = ?').bind(eventoId)).run();

/** La fila de una credencial, o `SinCredencial`. La firma, en tiempo constante. */
export async function filaDelInvitado(db, secreto, credencial) {
  const partes = FORMA.exec(String(credencial || ''));
  const fila = partes && await db.prepare('SELECT * FROM enlace_evento WHERE id = ? AND activo = 1').bind(partes[1]).first();
  if (!fila || !coincideEnTiempoConstante(partes[2], await firmar(secreto, fila))) throw new SinCredencial('este enlace ya no vale');
  return fila;
}

/** Que se ha abierto, como mucho una vez cada diez minutos. */
export async function anotarVisita(db, fila, ahora = new Date()) {
  if (fila.usado_en && ahora.getTime() - Date.parse(fila.usado_en) < ANOTAR_CADA_MS) return;
  await db.prepare('UPDATE enlace_evento SET usado_en = ? WHERE id = ?').bind(ahora.toISOString(), fila.id).run();
}

// ------------------------------------------------------- Lo que se enseña --

/** «Familia Pérez-Soler», sin las dudas ni los paréntesis que en casa se
 *  apuntan en el nombre. `null` si no es una familia. */
function familiaDe(registro, para) {
  const suya = (registro.familias || []).find((f) => deFamilia(f.id) === para);
  const nombre = String(suya?.nombre || '').replace(/\([^)]*\)?/g, ' ').replace(/\?/g, '').replace(/\s+/g, ' ').trim();
  return nombre ? (/^familia\b/i.test(nombre) ? nombre : `Familia ${nombre}`) : null;
}

/** «Lo traen Marta y Luis», por su nombre de pila: una familia son los suyos que
 *  vienen. `null` si lo pone la casa. */
function quienTrae(registro, grupos, plato) {
  const escrito = plato.lo_trae ? `Lo trae ${plato.lo_trae}` : null;
  const ids = losQueTraen(plato);
  if (!ids.length) return escrito;
  if (ids.every((id) => id === LA_CASA)) return null;
  const nombres = [...new Set(ids.flatMap((id) => {
    if (id === LA_CASA) return ['la casa'];
    const deLaFamilia = (registro.familia_miembros || []).filter((m) => deFamilia(m.familia_id) === id).map((m) => m.persona_id);
    const grupo = grupos.find((g) => g.para === id);
    if (grupo) return nombresDe(grupo.personas);
    return nombresDe(registro.personas.filter((p) => p.id === id || deLaFamilia.includes(p.id)));
  }))];
  return nombres.length ? `${nombres.length > 1 ? 'Lo traen' : 'Lo trae'} ${enSeguido(nombres)}` : escrito;
}

/** ¿Lo trae quien abre la página? Él, alguno de los suyos o su familia entera. */
function esSuyo(registro, grupo, plato) {
  if (!grupo) return false;
  const ids = losQueTraen(plato);
  const suyos = grupo.personas.map((p) => p.id);
  return ids.some((id) => id === grupo.para || suyos.includes(id)
    || (registro.familia_miembros || []).some((m) => deFamilia(m.familia_id) === id && suyos.includes(m.persona_id)));
}

const recetaDe = (registro, plato) => {
  const receta = plato.receta_id && (registro.recetas || []).find((r) => r.id === plato.receta_id);
  if (!receta || !(receta.ingredientes || receta.pasos)) return null;
  return { raciones: receta.raciones || null, ingredientes: receta.ingredientes || '', pasos: receta.pasos || '' };
};

/** El evento tal como lo ve un invitado, o `null` si ese enlace ya no es de nadie que venga. */
export function paginaDe(registro, evento, para, hoy) {
  if (hoy > validaHasta(evento)) return { estado: 'pasado' };
  const grupos = gruposDelEvento(registro, evento);
  const mio = grupos.find((g) => g.para === para) || null;
  if (!mio && para !== PARA_TODOS) return null;
  const tipo = (registro.tipos_evento || []).find((t) => t.id === evento.tipo_id);
  return {
    estado: 'abierto',
    titulo: evento.titulo,
    emoji: evento.emoji || tipo?.emoji || null,
    inicio: evento.inicio,
    fin: evento.fin || null,
    jornada_completa: Boolean(evento.jornada_completa),
    ubicacion: evento.ubicacion || null,
    para: mio ? nombresDe(mio.personas) : [],
    comensales: comensalesDe(evento),
    quien: grupos.map((g) => ({
      nombres: enSeguido(nombresDe(g.personas)),
      familia: familiaDe(registro, g.para),
      casa: g.para === LA_CASA,
      tuyo: g === mio,
    })),
    menu: menuDe(registro, evento.id).map((p) => ({
      nombre: p.nombre,
      parte: p.parte,
      cantidad: p.cantidad || null,
      trae: quienTrae(registro, grupos, p),
      tuyo: esSuyo(registro, mio, p),
      receta: recetaDe(registro, p),
    })),
  };
}
