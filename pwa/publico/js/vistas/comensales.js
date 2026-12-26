/**
 * Quién viene a una comida con invitados: cada familia con sus nombres a la vista.
 *
 * Decidido como A1 · B1 · C2 en `specs/propuesta-quien-viene.html` y A2 · B2 · C3
 * en `specs/propuesta-quien-viene-aspecto.html`: un toque en
 * un nombre lo pone o lo quita, y quien viene sin estar en Gente se cuenta como
 * acompañante de su familia. Se rellena y se guarda de una vez
 * (`specs/compra-y-comidas-con-invitados.md` §4). Lo elegido son los
 * participantes del evento, y con los acompañantes salen los comensales.
 *
 * Cada persona sale en una sola familia aunque esté en varias.
 */

import { avisar, el, entrada, filaConFlecha, seleccion, vaciar } from '../ui.js';
import { abrirFormulario, cerrarFormulario } from '../pantallas.js';
import { toque } from '../native.js';
import { guardar } from '../sincronizacion.js';
import { normalizar, nombreCompleto } from '../modelo.js';
import { gruposDeGente, sinRepetirGente } from '../familias.js';
import { TOPE_DE_COMENSALES, cuentaDeComensales, participantesCon, sinNombreAhora } from '../compra.js';
import {
  EDADES, RACION_DE_ADOLESCENTE, RACION_DE_NINO, acompanantesDe, aniosEn, comensalesDe, edadEn, edadPorFecha, repartoPorEdad, textoDeEdades,
} from '../compra-reglas.js';

const enComa = (n) => String(n).replace('.', ',');
const suma = (mapa) => [...mapa.values()].reduce((a, b) => a + b, 0);

/** Los nombres de un grupo como se dicen en casa, con apellidos si dos coinciden. */
function nombresDelGrupo(personas) {
  const corto = (p) => p.apodo || p.nombre;
  const veces = new Map();
  for (const p of personas) veces.set(corto(p), (veces.get(corto(p)) || 0) + 1);
  return new Map(personas.map((p) => [p.id, veces.get(corto(p)) > 1 ? nombreCompleto(p) : corto(p)]));
}

export function abrirQuienViene(ctx, eventoId) {
  const eventoAhora = () => (ctx.vista.datos.eventos || []).find((e) => e.id === eventoId);
  const evento = eventoAhora();
  if (!evento) return;

  abrirFormulario('Quién viene', (cuerpo) => {
    const antes = new Set(ctx.vista.participantes(evento));
    const elegidos = new Set(antes);

    // Quien solo sale en otra familia no se repite, y una familia sin nadie que
    // enseñar no sale.
    const grupos = sinRepetirGente(gruposDeGente(ctx.vista.datos)).filter((g) => g.personas.length)
      .map((g) => ({ ...g, nombres: g.id.startsWith('sueltas:')
        ? new Map(g.personas.map((p) => [p.id, nombreCompleto(p)])) : nombresDelGrupo(g.personas) }));
    // Primero las familias de quien ya viene, que es lo que se viene a corregir.
    const viene = (g) => g.personas.some((p) => antes.has(p.id));
    grupos.sort((a, b) => viene(b) - viene(a));

    const conocidos = new Set(grupos.map((g) => g.id));
    const acompanan = new Map(Object.entries(acompanantesDe(evento)).filter(([id]) => conocidos.has(id)));
    // Los que se contaron sin decir de quién son, como al escribir la cifra al
    // crear la comida: se gastan al poner nombres.
    let sinFamilia = Math.max(0, (comensalesDe(evento) || 0) - antes.size - suma(acompanan));
    const habiaSinFamilia = sinFamilia > 0;
    const yaElegidos = antes.size;
    const quedanSinFamilia = () => sinNombreAhora(sinFamilia, yaElegidos, elegidos.size);
    const sinNombre = () => quedanSinFamilia() + suma(acompanan);
    const cuantosSon = () => elegidos.size + sinNombre();
    const personasQueVienen = () => (ctx.vista.datos.personas || []).filter((p) => elegidos.has(p.id));

    const total = el('p', { class: 'pista', 'aria-live': 'polite' });
    const arriba = el('div', { class: 'grupo' });
    const buscar = entrada({ type: 'search', placeholder: 'Buscar una familia o a alguien', 'aria-label': 'Buscar', autocomplete: 'off' });
    const lista = el('div', { class: 'quien-viene' });

    const chip = (texto, puesto, alTocar, mas = {}) => el('button', {
      class: 'opcion', type: 'button', ...(puesto === null ? {} : { 'aria-pressed': puesto ? 'true' : 'false' }), ...mas,
      onclick: () => { toque(); alTocar(); pintar(); },
    }, [].concat(texto));
    const cabe = () => {
      if (cuantosSon() < TOPE_DE_COMENSALES) return true;
      avisar(`Son ${TOPE_DE_COMENSALES} como mucho`);
      return false;
    };

    const tarjeta = (grupo, personas) => {
      const suyos = grupo.personas.filter((p) => elegidos.has(p.id)).length;
      const todos = suyos === grupo.personas.length;
      const deMas = acompanan.get(grupo.id) || 0;
      return el('div', { class: 'quien-viene-familia', role: 'group', 'aria-label': grupo.nombre }, [
        el('button', {
          class: 'quien-viene-nombre', type: 'button', 'data-viene': suyos || deMas ? 'si' : 'no',
          'aria-label': `${todos ? 'Quitar a todos' : 'Todos'}, ${grupo.nombre}`,
          onclick: () => {
            toque();
            for (const p of grupo.personas) if (todos) elegidos.delete(p.id); else elegidos.add(p.id);
            if (todos) acompanan.delete(grupo.id);
            pintar();
          },
        }, [grupo.nombre]),
        el('div', { class: 'opciones' }, [
          ...personas.map((p) => chip(grupo.nombres.get(p.id), elegidos.has(p.id), () => { if (!elegidos.delete(p.id)) elegidos.add(p.id); })),
          deMas ? chip([`+${deMas} sin nombre`, el('span', { class: 'opcion-quitar', 'aria-hidden': 'true', texto: '−' })], true, () => {
            if (deMas > 1) acompanan.set(grupo.id, deMas - 1); else acompanan.delete(grupo.id);
          }, { 'aria-label': `Quitar un acompañante de ${grupo.nombre}: ahora ${deMas}` }) : null,
          suyos || deMas ? chip('+1', null, () => { if (cabe()) acompanan.set(grupo.id, deMas + 1); }, {
            'data-vacia': '', 'aria-label': `Un acompañante más de ${grupo.nombre}`,
          }) : null,
        ]),
      ]);
    };

    function pintar() {
      const son = cuantosSon();
      total.textContent = cuentaDeComensales(elegidos.size, sinNombre());
      // Lo que el buscador esconde también cuenta como puesto.
      total.dataset.puesto = JSON.stringify([[...elegidos].sort(), [...acompanan].sort()]);

      const reparto = repartoPorEdad(personasQueVienen(), evento.inicio, son);
      const cifra = el('span', { class: 'comida-cuantos', texto: String(quedanSinFamilia()) });
      const mover = (n) => {
        if (n > 0 && !cabe()) return;
        toque();
        // Se corrige lo que se ve: la cuenta de partida se mueve lo mismo.
        sinFamilia = quedanSinFamilia() + n + Math.max(0, elegidos.size - yaElegidos);
        pintar();
      };
      const filas = [
        elegidos.size ? filaConFlecha('Edades', () => { toque(); abrirEdades(ctx, eventoId, grupos, elegidos, pintar); }, {
          nota: textoDeEdades(reparto) || 'Todos adultos',
        }) : null,
        habiaSinFamilia ? el('div', { class: 'fila-ajuste fila-quieta' }, [
          el('span', { class: 'fila-ajuste-nombre', texto: 'Sin decir quién' }),
          el('div', { class: 'paso comida-paso' }, [
            el('button', { type: 'button', 'aria-label': 'Uno menos sin decir quién', disabled: !quedanSinFamilia(), onclick: () => mover(-1) }, ['−']),
            cifra,
            el('button', { type: 'button', 'aria-label': 'Uno más sin decir quién', onclick: () => mover(1) }, ['+']),
          ]),
        ]) : null,
      ].filter(Boolean);
      vaciar(arriba).append(...filas);
      arriba.hidden = !filas.length;

      const aguja = normalizar(buscar.value).trim();
      vaciar(lista);
      for (const grupo of grupos) {
        const personas = !aguja || normalizar(grupo.nombre).includes(aguja) ? grupo.personas
          : grupo.personas.filter((p) => normalizar(`${nombreCompleto(p)} ${p.apodo || ''}`).includes(aguja));
        if (personas.length) lista.append(tarjeta(grupo, personas));
      }
      if (!lista.children.length) lista.append(el('p', { class: 'vacio', texto: 'Nadie se llama así en Gente.' }));
    }
    buscar.addEventListener('input', pintar);

    cuerpo.append(
      total, arriba,
      el('div', { class: 'buscador quien-viene-buscar' }, [buscar]),
      el('p', { class: 'pista quien-viene-pista', texto: 'Toca un nombre para ponerlo o quitarlo, o la familia para todos. «+1» es alguien que no está en Gente.' }), lista,
      el('div', { class: 'acciones' }, [
        el('button', {
          class: 'boton crecer', type: 'button',
          onclick: async () => {
            const fresco = eventoAhora();
            if (!fresco) { cerrarFormulario(); return; }
            const comensales = cuantosSon();
            if (comensales > TOPE_DE_COMENSALES) { avisar(`Son ${TOPE_DE_COMENSALES} como mucho`); return; }
            // `ninos` y `adolescentes` eran los contadores de la 2.19.0.
            const { ninos: _ninos, adolescentes: _adolescentes, acompanantes: _antes, ...resto } = fresco.extra || {};
            await guardar('evento', eventoId, {
              participantes: participantesCon(fresco.participantes, elegidos),
              extra: {
                ...resto, comensales: comensales || null,
                ...(acompanan.size ? { acompanantes: Object.fromEntries(acompanan) } : {}),
              },
            });
            toque('media');
            cerrarFormulario();
            ctx.refrescar();
          },
        }, ['Guardar']),
      ]),
    );
    pintar();
  });
}

/** Niño, adolescente o adulto, persona a persona: la fecha de nacimiento
 *  propone y aquí se corrige. Se guarda en su ficha al
 *  tocar, y vale para las demás comidas. */
function abrirEdades(ctx, eventoId, grupos, elegidos, alCambiar) {
  const evento = (ctx.vista.datos.eventos || []).find((e) => e.id === eventoId);
  if (!evento) return;
  const puede = ctx.vista.esAdministrador();
  abrirFormulario('Edades', (cuerpo) => {
    cuerpo.append(el('p', {
      class: 'pista',
      texto: `Se dice una vez y vale para todas las comidas. En la compra, un niño (hasta 11 años) cuenta como ${enComa(RACION_DE_NINO)} raciones de adulto y un adolescente (12 a 17) como ${enComa(RACION_DE_ADOLESCENTE)}.${
        puede ? '' : ' Lo cambia quien administra la casa.'}`,
    }));
    for (const grupo of grupos) {
      const suyos = grupo.personas.filter((p) => elegidos.has(p.id));
      if (!suyos.length) continue;
      cuerpo.append(el('div', { class: 'grupo quien-viene-edades' }, [
        el('p', { class: 'grupo-titulo', texto: grupo.nombre }),
        el('div', { class: 'acordeon-lista' }, suyos.map((p) => filaDeEdad(p, grupo.nombres.get(p.id)))),
      ]));
    }
  }, [], { guardaSolo: true });

  function filaDeEdad({ id }, nombre) {
    const persona = (ctx.vista.datos.personas || []).find((p) => p.id === id);
    const anios = aniosEn(persona, evento.inicio);
    const porFecha = edadPorFecha(persona, evento.inicio) || 'adulto';
    const ahora = edadEn(persona, evento.inicio) || 'adulto';
    const elegir = seleccion(EDADES.map((e) => ({ valor: e.id, texto: e.nombre })), ahora, {
      'aria-label': `Edad de ${nombre}`, disabled: !puede, 'data-edad': ahora,
      onchange: async () => {
        toque();
        elegir.dataset.edad = elegir.value;
        // Lo mismo que dice la fecha no se apunta: así sigue cambiando con ella.
        await guardar('persona', id, { edad: elegir.value === porFecha ? null : elegir.value });
        alCambiar();
      },
    });
    return el('div', { class: 'quien-viene-edad' }, [
      el('span', { class: 'quien-viene-quien' }, [
        el('span', { texto: nombre }),
        anios === null ? null : el('span', { class: 'quien-viene-anios', texto: anios === 1 ? '1 año' : `${anios} años` }),
      ]),
      elegir,
    ]);
  }
}
