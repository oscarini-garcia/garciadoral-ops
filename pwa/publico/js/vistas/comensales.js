/**
 * Quién viene a una comida con invitados: se elige la familia entera o persona a persona.
 *
 * Cada persona sale en una sola familia aunque esté en varias; la casilla y la
 * cuenta de una familia son siempre las de toda su gente.
 *
 * Se rellena y se guarda de una vez
 * (`specs/compra-y-comidas-con-invitados.md` §4). Lo elegido son los
 * participantes del evento, los mismos de «Quién más va», y con ellos salen los
 * comensales: los que tienen nombre y los que vienen sin él.
 */

import { avisar, el, entrada, icono, vaciar } from '../ui.js';
import { abrirFormulario, cerrarFormulario } from '../pantallas.js';
import { toque } from '../native.js';
import { guardar } from '../sincronizacion.js';
import { normalizar, nombreCompleto } from '../modelo.js';
import { gruposDeGente, sinRepetirGente } from '../familias.js';
import { TOPE_DE_COMENSALES, cuentaDeComensales, participantesCon, sinNombreAhora } from '../compra.js';
import { comensalesDe, repartoPorEdad, RACION_DE_ADOLESCENTE, RACION_DE_NINO } from '../compra-reglas.js';

const enComa = (n) => String(n).replace('.', ',');

export function abrirQuienViene(ctx, eventoId) {
  const eventoAhora = () => (ctx.vista.datos.eventos || []).find((e) => e.id === eventoId);
  const evento = eventoAhora();
  if (!evento) return;

  abrirFormulario('Quién viene', (cuerpo) => {
    const antes = new Set(ctx.vista.participantes(evento));
    const elegidos = new Set(antes);
    const abiertos = new Set();
    let sinNombre = Math.max(0, (comensalesDe(evento) || 0) - antes.size);
    const yaElegidos = antes.size;
    const quedanSinNombre = () => sinNombreAhora(sinNombre, yaElegidos, elegidos.size);

    const grupos = gruposDeGente(ctx.vista.datos).map((g) => ({ ...g, todas: g.personas }));

    const buscar = entrada({ type: 'search', placeholder: 'Buscar una familia o a alguien', 'aria-label': 'Buscar', autocomplete: 'off' });
    const total = el('p', { class: 'pista', 'aria-live': 'polite' });
    const cifra = el('span', { class: 'comida-cuantos' });
    const poner = (cuanto) => {
      const nuevo = quedanSinNombre() + cuanto;
      if (nuevo < 0 || elegidos.size + nuevo > TOPE_DE_COMENSALES) return;
      toque();
      // Se corrige lo que se ve: la cuenta de partida se mueve lo mismo.
      sinNombre = nuevo + Math.max(0, elegidos.size - yaElegidos);
      pintar();
    };
    const menos = el('button', { type: 'button', 'aria-label': 'Uno menos sin nombre', onclick: () => poner(-1) }, ['−']);
    const lista = el('div', { class: 'quien-viene' });

    // Los niños y adolescentes que se dicen; los elegidos con fecha cuentan solos.
    const dicho = { ninos: evento.extra?.ninos || 0, adolescentes: evento.extra?.adolescentes || 0 };
    const reparto = () => repartoPorEdad(
      (ctx.vista.datos.personas || []).filter((p) => elegidos.has(p.id)), evento.inicio, elegidos.size + quedanSinNombre(), dicho,
    );
    const filaDeEdad = (cual, nombre, pista, uno) => {
      const cuantos = el('span', { class: 'comida-cuantos' });
      const mover = (n) => { toque(); dicho[cual] = reparto()[cual] + n; pintar(); };
      const quitar = el('button', { type: 'button', 'aria-label': `Un ${uno} menos`, onclick: () => mover(-1) }, ['−']);
      const poner1 = el('button', { type: 'button', 'aria-label': `Un ${uno} más`, onclick: () => mover(1) }, ['+']);
      return {
        fila: el('div', { class: 'fila-ajuste fila-quieta' }, [
          el('span', { class: 'fila-ajuste-nombre' }, [nombre, ' ', el('span', { class: 'quien-viene-edad', texto: pista })]),
          el('div', { class: 'paso comida-paso' }, [quitar, cuantos, poner1]),
        ]),
        pintar: (r, suelo) => {
          cuantos.textContent = String(r[cual]);
          quitar.disabled = r[cual] <= suelo;
          poner1.disabled = r.adultos <= 0;
        },
      };
    };
    const ninos = filaDeEdad('ninos', 'Niños', 'hasta 11 años', 'niño');
    const adolescentes = filaDeEdad('adolescentes', 'Adolescentes', '12 a 17', 'adolescente');
    const adultos = el('span', { class: 'fila-ajuste-nota' });
    const enRaciones = el('p', { class: 'pista' });

    const casilla = (texto, estado, alTocar) => el('button', {
      class: 'llevar-casilla', type: 'button', role: 'checkbox', 'aria-label': texto, 'aria-checked': estado,
      onclick: () => { toque(); alTocar(); pintar(); },
    }, [estado === 'true' ? icono('visto') : estado === 'mixed' ? el('span', { class: 'quien-viene-parte', 'aria-hidden': 'true' }) : null]);
    const cambiar = (id) => { if (!elegidos.delete(id)) elegidos.add(id); };

    const filaDePersona = (persona) => el('div', { class: 'llevar quien-viene-persona' }, [
      el('div', { class: 'llevar-cuerpo' }, [
        casilla(nombreCompleto(persona), elegidos.has(persona.id) ? 'true' : 'false', () => cambiar(persona.id)),
        el('button', {
          class: 'llevar-texto', type: 'button', tabindex: '-1', 'aria-hidden': 'true',
          onclick: () => { toque(); cambiar(persona.id); pintar(); },
        }, [el('span', { class: 'llevar-titulo', texto: nombreCompleto(persona) })]),
      ]),
    ]);

    const filaDeGrupo = (grupo, abierto) => {
      // Si todos los suyos salen en otra familia, no hay nada que desplegar.
      const seAbre = grupo.personas.length > 0;
      const alternar = () => {
        for (const p of grupo.todas) if (todos) elegidos.delete(p.id); else elegidos.add(p.id);
      };
      const vienen = grupo.todas.filter((p) => elegidos.has(p.id)).length;
      const todos = vienen === grupo.todas.length;
      return el('div', { class: 'llevar quien-viene-familia' }, [
        el('div', { class: 'llevar-cuerpo' }, [
          casilla(`${grupo.nombre}, todos`, todos ? 'true' : vienen ? 'mixed' : 'false', alternar),
          el('button', {
            class: 'llevar-texto', type: 'button', ...(seAbre ? { 'aria-expanded': abierto ? 'true' : 'false' } : { tabindex: '-1' }),
            onclick: () => { toque(); if (!seAbre) alternar(); else if (!abiertos.delete(grupo.id)) abiertos.add(grupo.id); pintar(); },
          }, [
            el('span', { class: 'llevar-titulo', texto: grupo.nombre }),
            el('span', { class: 'llevar-firma', texto: vienen ? `${vienen} de ${grupo.todas.length}` : String(grupo.todas.length) }),
          ]),
        ]),
        seAbre ? el('span', { class: 'quien-viene-angulo', 'data-abierto': abierto ? 'si' : 'no', 'aria-hidden': 'true' }, [icono('angulo')]) : null,
      ]);
    };

    function pintar() {
      const quedan = quedanSinNombre();
      total.textContent = cuentaDeComensales(elegidos.size, quedan);
      cifra.textContent = String(quedan);
      const r = reparto();
      ninos.pintar(r, r.conocidos.nino);
      adolescentes.pintar(r, r.conocidos.adolescente);
      adultos.textContent = String(r.adultos);
      const cuenta = r.adultos + r.ninos * RACION_DE_NINO + r.adolescentes * RACION_DE_ADOLESCENTE;
      enRaciones.textContent = `Para la compra, un niño cuenta como ${enComa(RACION_DE_NINO)} raciones de adulto y un adolescente como ${enComa(RACION_DE_ADOLESCENTE)}.${
        r.ninos || r.adolescentes ? ` Sois unas ${Math.round(cuenta)} raciones.` : ''}`;
      // Una familia plegada no enseña quién de ella viene.
      total.dataset.puesto = [...elegidos].sort().join();
      menos.disabled = quedan === 0;

      const aguja = normalizar(buscar.value).trim();
      vaciar(lista);
      let hay = false;
      const encaja = (grupo) => !aguja || normalizar(grupo.nombre).includes(aguja);
      const quedanGrupos = sinRepetirGente(grupos.map((g) => (encaja(g) ? g : {
        ...g, personas: g.personas.filter((p) => normalizar(`${nombreCompleto(p)} ${p.apodo || ''}`).includes(aguja)),
      })));
      // Primero las familias de quien ya viene, que es lo que se viene a corregir.
      const viene = (g) => g.personas.some((p) => antes.has(p.id));
      for (const grupo of quedanGrupos.sort((a, b) => viene(b) - viene(a))) {
        const { personas } = grupo;
        if (!personas.length && !encaja(grupo)) continue;
        hay = true;
        const abierto = personas.length > 0 && (abiertos.has(grupo.id) || !encaja(grupo));
        lista.append(el('div', { class: 'acordeon-lista' }, [
          filaDeGrupo(grupo, abierto),
          ...(abierto ? personas.map(filaDePersona) : []),
        ]));
      }
      if (!hay) lista.append(el('p', { class: 'vacio', texto: 'Nadie se llama así en Gente.' }));
    }
    buscar.addEventListener('input', pintar);

    cuerpo.append(
      total,
      el('div', { class: 'grupo' }, [el('div', { class: 'fila-ajuste fila-quieta' }, [
        el('span', { class: 'fila-ajuste-nombre', texto: 'Sin nombre' }),
        el('div', { class: 'paso comida-paso' }, [
          menos, cifra, el('button', { type: 'button', 'aria-label': 'Uno más sin nombre', onclick: () => poner(1) }, ['+']),
        ]),
      ])]),
      el('div', { class: 'grupo quien-viene-edades' }, [
        el('div', { class: 'fila-ajuste fila-quieta' }, [el('span', { class: 'fila-ajuste-nombre', texto: 'Adultos' }), adultos]),
        ninos.fila, adolescentes.fila,
      ]),
      enRaciones,
      el('div', { class: 'buscador quien-viene-buscar' }, [buscar]), lista,
      el('div', { class: 'acciones' }, [
        el('button', {
          class: 'boton crecer', type: 'button',
          onclick: async () => {
            const fresco = eventoAhora();
            if (!fresco) { cerrarFormulario(); return; }
            const comensales = elegidos.size + quedanSinNombre();
            if (comensales > TOPE_DE_COMENSALES) { avisar(`Son ${TOPE_DE_COMENSALES} como mucho`); return; }
            await guardar('evento', eventoId, {
              participantes: participantesCon(fresco.participantes, elegidos),
              extra: {
                ...(fresco.extra || {}), comensales: comensales || null,
                ninos: Math.min(dicho.ninos, comensales) || null, adolescentes: Math.min(dicho.adolescentes, comensales) || null,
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
