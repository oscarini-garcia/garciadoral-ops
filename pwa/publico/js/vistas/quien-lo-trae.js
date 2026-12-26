/**
 * «Lo trae»: quién lleva un plato a una comida, elegido entre la gente y no escrito.
 *
 * Una persona, varias, una familia entera o la casa donde se come
 * (`specs/compra-y-comidas-con-invitados.md` §4). Los tres últimos van arriba,
 * a un toque; debajo, un buscador y todos los demás por familias, cada persona
 * en una sola aunque esté en varias. Lo que se
 * guarda son identificadores, así que corregir un nombre en su ficha lo corrige
 * en el menú.
 */

import { campo, el, entrada, icono, vaciar } from '../ui.js';
import { toque } from '../native.js';
import { ultimosElegidos } from '../almacen.js';
import { nombreCompleto, normalizar } from '../modelo.js';
import { gruposDeGente, sinRepetirGente } from '../familias.js';
import { LA_CASA, deFamilia, losQueTraen, menuDe, nombresDeQuienTrae } from '../compra-reglas.js';

const CUANTOS = 3;

/**
 * Devuelve `{ nodo, ids, poner }`. `escrito` es el nombre suelto de un plato de
 * antes, cuando esto era un campo de texto: se enseña como elegido hasta que se
 * elige a alguien.
 */
export function campoDeQuienTrae(ctx, { eventoId, elegidos = [], escrito = null }) {
  const datos = ctx.vista.datos;
  let ids = [...elegidos];
  let suelto = ids.length ? null : escrito;
  const abiertos = new Set();
  const grupos = gruposDeGente(datos).map((g) => ({ ...g, familia: g.id.startsWith('sueltas:') ? null : deFamilia(g.id) }));

  // Los últimos de este teléfono y, mientras no lleguen a tres, quienes ya traen
  // algo a esta comida.
  const conocido = (id) => nombresDeQuienTrae(datos, [id]) !== null;
  const ultimos = [...new Set([...ultimosElegidos('plato'), ...menuDe(datos, eventoId).flatMap(losQueTraen)])]
    .filter(conocido).slice(0, CUANTOS);

  const fila = el('div', { class: 'opciones', role: 'group', 'data-varias': 'si', 'aria-label': 'Los últimos y los elegidos' });
  const buscar = entrada({ type: 'search', placeholder: 'Buscar una familia o a alguien', 'aria-label': 'Buscar', autocomplete: 'off' });
  const lista = el('div', { class: 'quien-viene' });

  // Quien está en dos familias cuenta como puesto si se eligió entera cualquiera.
  const enterasCon = (id) => grupos.filter((g) => g.familia && ids.includes(g.familia) && g.personas.some((p) => p.id === id));
  const puesta = (id) => ids.includes(id) || enterasCon(id).length > 0;

  const cambiar = (id) => {
    toque();
    suelto = null;
    const enteras = enterasCon(id);
    if (ids.includes(id)) ids = ids.filter((x) => x !== id);
    else if (enteras.length) {
      // Estaba la familia entera: quitar a uno es dejar a los demás.
      const familias = enteras.map((g) => g.familia);
      ids = [...new Set([...ids.filter((x) => !familias.includes(x)), ...enteras.flatMap((g) => g.personas.map((p) => p.id))])].filter((x) => x !== id);
    } else ids = [...ids, id];
    // Con la familia entera, sus personas sueltas sobran.
    for (const g of grupos) if (g.familia && ids.includes(g.familia)) ids = ids.filter((x) => !g.personas.some((p) => p.id === x));
    pintar();
  };

  const chip = (texto, puesto, onclick) => el('button', {
    class: 'opcion', type: 'button', 'aria-pressed': puesto ? 'true' : 'false', onclick,
  }, [texto]);

  const renglon = (texto, estado, alTocar, { clase = '', detras = null } = {}) => el('div', { class: `llevar ${clase}` }, [
    el('div', { class: 'llevar-cuerpo' }, [
      el('button', {
        class: 'llevar-casilla', type: 'button', role: 'checkbox', 'aria-label': texto, 'aria-checked': estado, onclick: alTocar,
      }, [estado === 'true' ? icono('visto') : estado === 'mixed' ? el('span', { class: 'quien-viene-parte', 'aria-hidden': 'true' }) : null]),
      detras || el('button', { class: 'llevar-texto', type: 'button', tabindex: '-1', 'aria-hidden': 'true', onclick: alTocar },
        [el('span', { class: 'llevar-titulo', texto })]),
    ]),
  ]);

  const deGrupo = (grupo, personas, buscando) => {
    const entera = Boolean(grupo.familia) && ids.includes(grupo.familia);
    const deUno = (clase) => (p) => renglon(nombreCompleto(p), puesta(p.id) ? 'true' : 'false', () => cambiar(p.id), { clase });
    // Los sueltos no son una familia: se eligen de uno en uno.
    if (!grupo.familia) return [el('p', { class: 'grupo-titulo', texto: grupo.nombre }), el('div', { class: 'acordeon-lista' }, personas.map(deUno('')))];
    const abierto = personas.length > 0 && (buscando || abiertos.has(grupo.id));
    const cuantos = personas.filter((p) => puesta(p.id)).length;
    const cabecera = renglon(grupo.nombre, entera ? 'true' : cuantos ? 'mixed' : 'false', () => cambiar(grupo.familia), {
      clase: 'quien-viene-familia',
      // Si todos los suyos salen en otra familia, no hay nada que desplegar.
      detras: personas.length === 0 ? null : el('button', {
        class: 'llevar-texto', type: 'button', 'aria-expanded': abierto ? 'true' : 'false',
        onclick: () => { toque(); if (!abiertos.delete(grupo.id)) abiertos.add(grupo.id); pintar(); },
      }, [
        el('span', { class: 'llevar-titulo', texto: grupo.nombre }),
        el('span', { class: 'llevar-firma', texto: entera ? 'toda la familia' : cuantos ? `${cuantos} de ${personas.length}` : String(personas.length) }),
      ]),
    });
    if (personas.length) cabecera.append(el('span', { class: 'quien-viene-angulo', 'data-abierto': abierto ? 'si' : 'no', 'aria-hidden': 'true' }, [icono('angulo')]));
    return [el('div', { class: 'acordeon-lista' }, [cabecera, ...(abierto ? personas.map(deUno('quien-viene-persona')) : [])])];
  };

  function pintar() {
    vaciar(fila).append(
      ...[...new Set([...ultimos.filter((id) => !enterasCon(id).length), ...ids])].map((id) => chip(nombresDeQuienTrae(datos, [id])?.[0] || 'Alguien', ids.includes(id), () => cambiar(id))),
      ...(suelto ? [chip(suelto, true, () => { toque(); suelto = null; pintar(); })] : []),
    );
    const aguja = normalizar(buscar.value).trim();
    vaciar(lista);
    const casa = 'La casa donde se come';
    if (!aguja || normalizar(casa).includes(aguja)) {
      lista.append(el('div', { class: 'acordeon-lista' }, [renglon(casa, ids.includes(LA_CASA) ? 'true' : 'false', () => cambiar(LA_CASA))]));
    }
    const encaja = (grupo) => !aguja || Boolean(grupo.familia && normalizar(grupo.nombre).includes(aguja));
    const quedan = grupos.map((grupo) => (encaja(grupo) ? grupo : {
      ...grupo, personas: grupo.personas.filter((p) => normalizar(`${nombreCompleto(p)} ${p.apodo || ''}`).includes(aguja)),
    }));
    for (const grupo of sinRepetirGente(quedan)) {
      if (grupo.personas.length || (grupo.familia && encaja(grupo))) lista.append(...deGrupo(grupo, grupo.personas, !encaja(grupo)));
    }
    if (!lista.childElementCount) lista.append(el('p', { class: 'vacio', texto: 'Nadie se llama así en Gente.' }));
  }
  buscar.addEventListener('input', pintar);
  buscar.addEventListener('keydown', (evento) => { if (evento.key === 'Enter') evento.preventDefault(); });
  pintar();

  const nodo = campo('Lo trae', fila, 'Puede ser más de una persona: toca a todas las que hagan falta. Lo que trae alguien no suma nada a la compra.');
  (nodo.querySelector('.pista') || fila).after(el('div', { class: 'buscador quien-viene-buscar' }, [buscar]), lista);
  return {
    nodo,
    /** Lo que se guarda en el plato: a quién, y sus nombres por escrito. */
    campos: () => ({ lo_traen: ids.length ? ids : null, lo_trae: ids.length ? nombresDeQuienTrae(datos, ids)?.join(', ') || null : suelto }),
    ids: () => [...ids],
    vaciar: () => { ids = []; suelto = null; buscar.value = ''; pintar(); },
  };
}
