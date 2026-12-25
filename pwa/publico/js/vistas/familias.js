/**
 * Gente por familias: la lista, la pantalla de cada una, y cómo se crean, se
 * corrigen y se traen de una lista pegada (specs/familias.md §3 y §4).
 */
import {
  abrirHoja, avisar, botonIcono, campo, cerrarHoja, el, enfocarAlAbrir, entrada, filaConFlecha, seleccion, vaciar,
} from '../ui.js';
import { abrirPantalla } from '../pantallas.js';
import { toque } from '../native.js';
import { guardar, guardarVarios } from '../sincronizacion.js';
import { CIRCULOS, nombreCompleto, normalizar, nuevoId } from '../modelo.js';
import {
  RELACIONES, TOPE_DE_FAMILIA, apellidosDeFamilia, cambiosDelPlan, encabezan, familiasDe, familiasDePersona,
  idDeMiembro, interpretarLista, nombreDeFamilia, palabraDeRelacion, planDeLista, repartoAlQuitar,
} from '../familias.js';
import { abrirFicha, celdaDeCumple, tablaDePersonas } from './familia.js';

const ABIERTOS = ['extendida', 'amigos'];
const cuantas = (n) => (n === 1 ? '1 persona' : `${n} personas`);
const enFrase = (nombres) => (nombres.length < 2 ? nombres.join('') : `${nombres.slice(0, -1).join(', ')} y ${nombres[nombres.length - 1]}`);
const deRelacion = () => RELACIONES.map((r) => ({ valor: r.id, texto: r.nombre }));
const familia = (ctx, id) => familiasDe(ctx.vista.datos).find((f) => f.id === id);

const filaDeFamilia = (una, ctx) => el('button', { class: 'tarjeta fila-familia', type: 'button', onclick: () => abrirFamilia(una.id, ctx) }, [
  el('h3', { texto: una.nombre }),
  el('p', { texto: enFrase(una.miembros.map((m) => m.persona.nombre)) || 'Sin nadie todavía' }),
]);

/** Las familias de un círculo y, al final, cuánta gente no está en ninguna. */
export function listaDeFamilias(circulo, ctx) {
  const suyas = familiasDe(ctx.vista.datos).filter((f) => f.circulo === circulo);
  const sueltas = sinFamilia(circulo, ctx);
  return [
    suyas.length
      ? el('div', { class: 'grupo' }, suyas.map((f) => filaDeFamilia(f, ctx)))
      : el('p', { class: 'vacio', texto: ctx.vista.esAdministrador() ? 'Ninguna familia todavía. Se añaden con el «+».' : 'Ninguna familia todavía.' }),
    sueltas.length
      ? el('div', { class: 'grupo' }, [filaConFlecha('Sin familia', () => abrirSinFamilia(circulo, ctx), { nota: String(sueltas.length) })])
      : null,
  ].filter(Boolean);
}

function sinFamilia(circulo, ctx) {
  const dentro = new Set(familiasDe(ctx.vista.datos).flatMap((f) => f.miembros.map((m) => m.persona_id)));
  return ctx.vista.personasDe(circulo).filter((p) => !dentro.has(p.id));
}

function abrirSinFamilia(circulo, ctx) {
  abrirPantalla('Sin familia', (cuerpo) => {
    cuerpo.append(tablaDePersonas(sinFamilia(circulo, ctx), ctx));
  }, [], { clave: `sin-familia:${circulo}`, otraVez: () => abrirSinFamilia(circulo, ctx) });
}

/** Las que encajan con lo que se busca, encima de las personas. */
export function familiasQueEncajan(texto, ctx) {
  const aguja = normalizar(texto).trim();
  const suyas = familiasDe(ctx.vista.datos).filter((f) => normalizar(f.nombre).includes(aguja));
  return suyas.length
    ? el('div', { class: 'grupo' }, [
        el('p', { class: 'grupo-titulo', texto: suyas.length === 1 ? '1 familia' : `${suyas.length} familias` }),
        ...suyas.map((f) => filaDeFamilia(f, ctx)),
      ])
    : null;
}

/** En la ficha de alguien: en qué familias está, y como qué. */
export function bloqueDeFamilias(persona, ctx) {
  const suyas = familiasDePersona(ctx.vista.datos, persona.id);
  if (!suyas.length) return null;
  return el('div', { class: 'grupo' }, [
    el('p', { class: 'grupo-titulo', texto: suyas.length === 1 ? 'Su familia' : 'Sus familias' }),
    ...suyas.map(({ familia: una, relacion }) =>
      filaConFlecha(una.nombre, () => abrirFamilia(una.id, ctx), { nota: palabraDeRelacion(relacion, persona) })),
  ]);
}

// ------------------------------------------------------- Una familia --

export function abrirFamilia(id, ctx) {
  const una = familia(ctx, id);
  if (!una) return;
  const administra = ctx.vista.esAdministrador();
  abrirPantalla(una.nombre, (cuerpo) => {
    cuerpo.append(el('div', { class: 'grupo' }, [
      el('p', { class: 'grupo-titulo', texto: una.miembros.length ? cuantas(una.miembros.length) : 'Sin nadie todavía' }),
      ...una.miembros.map(({ persona, relacion }) => el('button', {
        class: 'tarjeta fila-persona', type: 'button', onclick: () => abrirFicha(persona.id, ctx),
      }, [
        el('div', { class: 'tarjeta-fila' }, [
          el('h3', { texto: nombreCompleto(persona) }),
          el('span', { class: 'empujar' }, [celdaDeCumple(persona)]),
        ]),
        palabraDeRelacion(relacion, persona) ? el('p', { texto: palabraDeRelacion(relacion, persona) }) : null,
      ])),
    ]));
    if (administra) {
      cuerpo.append(el('button', { class: 'fila-nueva', type: 'button', onclick: () => { toque(); abrirAnadir(id, ctx); } }, ['Añadir a alguien']));
    }
  }, [
    administra ? botonIcono('editar', { etiqueta: 'Editar la familia', onclick: () => abrirFormularioFamilia(ctx, { id }) }) : null,
  ], { clave: `familia:${id}`, otraVez: () => abrirFamilia(id, ctx) });
}

/** Se busca y, si no está, se crea aquí mismo. La hoja sigue abierta: lo normal
 *  es añadir a varios seguidos. */
function abrirAnadir(id, ctx) {
  const inicial = familia(ctx, id);
  if (!inicial) return;
  abrirHoja(`Añadir a ${inicial.nombre}`, (cuerpo) => {
    const quien = entrada({ type: 'search', placeholder: 'Nombre y apellidos', autocomplete: 'off' });
    const relacion = seleccion(deRelacion(), encabezan(inicial).length < 2 ? 'pareja' : 'hijo');
    const lista = el('div', { class: 'grupo' });
    let guardando = false;

    const anadir = async (persona) => {
      const actual = familia(ctx, id);
      const texto = quien.value.trim().replace(/\s+/g, ' ');
      if (guardando || !actual || (!persona && !texto)) return;
      guardando = true;
      const cambios = [];
      let personaId = persona?.id;
      if (!persona) {
        const [nombre, ...apellidos] = texto.split(' ');
        personaId = nuevoId();
        cambios.push({
          tipo: 'persona', id: personaId, campos: {
            nombre,
            // Un hijo creado aquí lleva los apellidos de la familia si no se escriben otros.
            apellidos: apellidos.join(' ') || (relacion.value === 'hijo' ? apellidosDeFamilia(actual.nombre) : ''),
            circulo: actual.circulo, parentesco: '', tiene_cuenta: 0, rol: null, activa: 1,
          },
        });
      }
      cambios.push({
        tipo: 'familia_miembro', id: idDeMiembro(id, personaId),
        campos: { familia_id: id, persona_id: personaId, relacion: relacion.value, activo: 1 },
      });
      await guardarVarios(cambios);
      guardando = false;
      toque('media');
      avisar(`${persona?.nombre || texto} ya está en la familia`);
      quien.value = '';
      ctx.refrescar();
      pintar();
      quien.focus();
    };

    const pintar = () => {
      vaciar(lista);
      const aguja = normalizar(quien.value).trim();
      lista.hidden = !aguja;
      if (!aguja) return;
      const dentro = new Set((familia(ctx, id)?.miembros || []).map((m) => m.persona_id));
      const encontradas = ctx.vista.personas()
        .filter((p) => !dentro.has(p.id) && normalizar(nombreCompleto(p)).includes(aguja)).slice(0, 6);
      lista.append(
        ...encontradas.map((p) => el('button', { class: 'fila-nueva fila-de-alguien', type: 'button', onclick: () => anadir(p) }, [
          el('span', { texto: nombreCompleto(p) }),
          el('span', { class: 'fila-ajuste-nota', texto: familiasDePersona(ctx.vista.datos, p.id)[0]?.familia.nombre || CIRCULOS[p.circulo || 'extendida'] }),
        ])),
        el('button', { class: 'fila-nueva', type: 'button', onclick: () => anadir(null) }, [`Crear «${quien.value.trim()}»`]),
      );
    };
    quien.addEventListener('input', pintar);
    enfocarAlAbrir(quien);
    pintar();
    cuerpo.append(campo('Quién', quien), campo('Es', relacion), lista);
  });
}

/** Crear y corregir: el nombre, dónde sale y, al corregir, qué es cada uno. */
export function abrirFormularioFamilia(ctx, { id = null, circulo = 'extendida' } = {}) {
  const una = id ? familia(ctx, id) : null;
  abrirHoja(una ? 'Editar la familia' : 'Nueva familia', (cuerpo) => {
    const nombre = entrada({ value: una?.nombre || '', placeholder: 'Pérez-Soler', maxlength: TOPE_DE_FAMILIA, autocomplete: 'off' });
    const donde = seleccion(ABIERTOS.map((c) => ({ valor: c, texto: CIRCULOS[c] })), una?.circulo || circulo);
    const relaciones = (una?.miembros || []).map((m) => ({
      m, control: seleccion([...deRelacion(), { valor: 'quitar', texto: 'Quitar de aquí' }], m.relacion),
    }));
    if (!una) enfocarAlAbrir(nombre);
    cuerpo.append(el('div', {}, [campo('Nombre', nombre), campo('Sale en', donde)]));
    if (relaciones.length) {
      cuerpo.append(el('p', { class: 'grupo-titulo', texto: 'Qué es cada uno' }),
        el('div', {}, relaciones.map(({ m, control }) => campo(nombreCompleto(m.persona), control))));
    }
    if (una) {
      cuerpo.append(el('button', { class: 'enlace-discreto', type: 'button', onclick: () => confirmarQuitar(una, ctx) }, ['Quitar la familia']));
    }
    cuerpo.append(el('div', { class: 'acciones' }, [
      el('button', {
        class: 'boton crecer', type: 'button',
        onclick: async () => {
          if (!nombre.value.trim()) { avisar('Falta el nombre'); nombre.focus(); return; }
          const suId = una?.id || nuevoId();
          await guardarVarios([
            { tipo: 'familia', id: suId, campos: { nombre: nombreDeFamilia(nombre.value), circulo: donde.value, activo: 1 } },
            ...relaciones.filter(({ m, control }) => control.value !== m.relacion).map(({ m, control }) => ({
              tipo: 'familia_miembro', id: m.id, campos: control.value === 'quitar' ? { activo: 0 } : { relacion: control.value },
            })),
          ]);
          toque('media');
          cerrarHoja();
          ctx.refrescar();
          if (!una) abrirFamilia(suId, ctx);
        },
      }, [una ? 'Guardar' : 'Crear']),
      el('button', { class: 'boton', 'data-tono': 'discreto', type: 'button', onclick: cerrarHoja }, ['Cancelar']),
    ]));
  });
}

function confirmarQuitar(una, ctx) {
  const { seVan, seQuedan } = repartoAlQuitar(ctx.vista.datos, una);
  const quitar = async (conSuGente) => {
    await guardarVarios([
      { tipo: 'familia', id: una.id, campos: { activo: 0 } },
      ...(conSuGente ? seVan : []).map((p) => ({ tipo: 'persona', id: p.id, campos: { activa: 0 } })),
    ]);
    cerrarHoja();
    avisar('Familia quitada');
    ctx.refrescar();
  };
  abrirHoja(`Quitar «${una.nombre}»`, (cuerpo) => {
    cuerpo.append(...[
      seVan.length ? el('p', { texto: `Con su gente, ${seVan.length === 1 ? 'sale' : 'salen'} también de Gente: ${enFrase(seVan.map(nombreCompleto))}.` }) : null,
      seVan.length && seQuedan.length
        ? el('p', { class: 'pista', texto: `Se queda${seQuedan.length === 1 ? '' : 'n'}: ${seQuedan.map(({ persona, porque }) => `${nombreCompleto(persona)}, que ${porque}`).join('; ')}.` }) : null,
      el('p', { class: 'pista', texto: 'Si quitas solo la familia, las personas siguen en Gente con su ficha.' }),
      seVan.length ? el('button', { class: 'fila-nueva', type: 'button', onclick: () => quitar(false) }, ['Quitar solo la familia']) : null,
      el('div', { class: 'acciones' }, [
        el('button', {
          class: 'boton crecer', 'data-tono': 'peligro', type: 'button', onclick: () => quitar(true),
        }, [seVan.length ? 'Quitar con su gente' : 'Quitar']),
        el('button', { class: 'boton', 'data-tono': 'discreto', type: 'button', onclick: cerrarHoja }, ['Cancelar']),
      ]),
    ].filter(Boolean));
  });
}

// ---------------------------------------------------- Pegar una lista --

export function abrirPegarLista(ctx, { circulo = 'amigos', texto = '' } = {}) {
  abrirHoja('Pegar una lista', (cuerpo) => {
    const donde = seleccion(ABIERTOS.map((c) => ({ valor: c, texto: CIRCULOS[c] })), circulo);
    const area = el('textarea', { rows: 9, class: 'cuaderno-area', placeholder: 'Pérez-Soler: Luis (padre), Marta (madre), Nora (hija)' });
    area.value = texto;
    enfocarAlAbrir(area);
    cuerpo.append(
      campo('Círculo', donde),
      campo('Una familia por línea', area, 'La relación va entre paréntesis: padre, madre, pareja, hijo, hija, hijo/a u otro. Lo revisas antes de guardar.'),
      el('div', { class: 'acciones' }, [
        el('button', {
          class: 'boton crecer', type: 'button',
          onclick: () => {
            const { familias, dudas } = interpretarLista(area.value);
            if (!familias.length) { avisar('No encuentro ninguna familia en ese texto'); return; }
            toque();
            abrirRevision(ctx, { circulo: donde.value, texto: area.value, dudas, plan: planDeLista(ctx.vista.datos, familias, donde.value) });
          },
        }, ['Revisar']),
        el('button', { class: 'boton', 'data-tono': 'discreto', type: 'button', onclick: cerrarHoja }, ['Cancelar']),
      ]),
    );
  });
}

/** Lo que se guardaría, familia a familia. Lo parecido se toca para decir si es
 *  o no la misma persona. */
function abrirRevision(ctx, { circulo, texto, dudas, plan }) {
  abrirHoja('Revisar', (cuerpo) => {
    const resumen = el('p', { class: 'pista', role: 'status' });
    const lista = el('div', { class: 'lista' });
    const pintar = () => {
      const huecos = new Set(plan.flatMap((f) => f.miembros.map((m) => m.hueco)));
      const nuevas = [...huecos].filter((h) => !h.persona).length;
      const parecidas = [...huecos].filter((h) => h.parecida).length;
      resumen.textContent = `${plan.length === 1 ? '1 familia' : `${plan.length} familias`}, ${cuantas(huecos.size)}: ${nuevas} por crear y ${huecos.size - nuevas} que ya están.`
        + (parecidas ? ' Toca a quien lleva «¿es…?» para decir que no es la misma persona.' : '');
      vaciar(lista).append(...plan.map((f) => el('div', { class: 'grupo' }, [
        el('p', { class: 'grupo-titulo', texto: f.familia ? `${f.nombre} · ya existe` : f.nombre }),
        ...f.miembros.map(({ hueco, relacion }) => {
          const nota = hueco.persona
            ? (hueco.parecida ? `¿es ${nombreCompleto(hueco.persona)}?` : 'ya está')
            : 'nueva';
          const dentro = [
            el('span', { class: 'fila-ajuste-nombre' }, [
              nombreCompleto(hueco),
              el('span', { class: 'fila-relacion', texto: palabraDeRelacion(relacion, hueco) || 'otro' }),
            ]),
            el('span', { class: 'fila-ajuste-nota', 'data-viva': hueco.parecida ? 'si' : null, texto: nota }),
          ];
          const duda = hueco.parecida || hueco.descartada;
          return duda
            ? el('button', {
                class: 'fila-ajuste fila-quieta', type: 'button',
                onclick: () => {
                  toque();
                  if (hueco.parecida) Object.assign(hueco, { descartada: hueco.persona, persona: null, parecida: false });
                  else Object.assign(hueco, { persona: hueco.descartada, parecida: true, descartada: null });
                  pintar();
                },
              }, dentro)
            : el('div', { class: 'fila-ajuste fila-quieta' }, dentro);
        }),
      ])));
    };
    pintar();
    if (dudas.length) {
      cuerpo.append(el('div', { class: 'grupo' }, [
        el('p', { class: 'grupo-titulo', texto: 'Esto no se ha entendido y no se guardará' }),
        ...dudas.map((d) => el('div', { class: 'fila-ajuste fila-quieta' }, [el('span', { texto: d })])),
      ]));
    }
    cuerpo.append(resumen, lista, el('div', { class: 'acciones' }, [
      el('button', {
        class: 'boton crecer', type: 'button',
        onclick: async (evento) => {
          evento.currentTarget.disabled = true;
          await guardarVarios(cambiosDelPlan(plan, circulo, nuevoId));
          toque('media');
          cerrarHoja();
          avisar(plan.length === 1 ? 'Familia guardada' : `${plan.length} familias guardadas`);
          ctx.refrescar();
        },
      }, ['Guardar']),
      el('button', { class: 'boton', 'data-tono': 'discreto', type: 'button', onclick: () => abrirPegarLista(ctx, { circulo, texto }) }, ['Volver']),
    ]));
  });
}
