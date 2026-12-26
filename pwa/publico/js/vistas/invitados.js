/**
 * «Página para invitados»: el enlace de cada uno para ver un evento sin la aplicación.
 *
 * `specs/pagina-para-invitados.md` §3. Los enlaces se piden al abrir y no se
 * guardan en el teléfono: cada uno es una credencial. En la instantánea solo
 * viaja cuántos hay, que es lo que dice la fila del evento.
 */
import { abrirHoja, avisar, cerrarHoja, el, filaConFlecha, vaciar } from '../ui.js';
import { abrirPantalla } from '../pantallas.js';
import { compartir, toque } from '../native.js';
import { crearEnlaceDeInvitado, leerEnlacesDeEvento, quitarEnlacesDeEvento, sincronizar } from '../sincronizacion.js';
import { formatearFechaLarga, formatearHace, formatearHora, hoy, iso, parsearMomento, sumarDias } from '../semana.js';

const ultimoDia = (evento) => parsearMomento(String(evento.fin || evento.inicio).slice(0, 10));

/** La fila del evento, o `null` si no lleva página: solo la tiene lo escrito a
 *  mano que cae en un día, y solo la ven los de casa. */
export function filaDePagina(evento, ctx) {
  const enlaces = ctx.vista.datos.enlaces_evento;
  if (!enlaces || evento.origen !== 'manual' || (evento.repeticion || 'ninguna') !== 'ninguna') return null;
  if (iso(sumarDias(ultimoDia(evento), 1)) < iso(hoy())) return null;
  const cuantos = enlaces.find((e) => e.evento_id === evento.id)?.cuantos;
  return filaConFlecha('Página para invitados', () => { toque(); abrirPagina(evento.id, ctx); }, {
    nota: cuantos ? 'Activa' : null,
  });
}

function mensajeDe(evento, ctx, url) {
  const { emoji, titulo } = ctx.vista.caraDe(evento);
  const inicio = parsearMomento(evento.inicio);
  const cuando = [formatearFechaLarga(inicio), evento.jornada_completa ? null : formatearHora(inicio)].filter(Boolean).join(' · ');
  return `${emoji} ${titulo}\n${cuando[0].toUpperCase()}${cuando.slice(1)}\n${url}`;
}

function abrirPagina(eventoId, ctx) {
  const evento = ctx.vista.evento(eventoId);
  if (!evento) return;
  abrirPantalla('Página para invitados', (cuerpo) => {
    const nodo = el('div', { class: 'invitados' });
    cuerpo.append(nodo);
    let datos = null;

    /** Hace algo con los enlaces y repinta con lo que quede. */
    const hacer = async (trabajo) => {
      try {
        datos = await trabajo();
        pintar();
        return true;
      } catch (error) {
        if (datos) avisar(error.message);
        else vaciar(nodo).append(el('p', { class: 'pista', 'data-tono': 'aviso', texto: `No se han podido leer: ${error.message}` }), verbo('Volver a intentarlo', cargar));
        return false;
      }
    };

    const verbo = (texto, onclick, clase = 'boton') => el('button', { class: clase, type: 'button', onclick }, [texto]);

    const enviar = async (invitado, boton) => {
      toque();
      let url = invitado.url;
      if (!url) {
        boton.disabled = true;
        if (!await hacer(() => crearEnlaceDeInvitado(eventoId, invitado.para))) { boton.disabled = false; return; }
        url = datos.invitados.find((i) => i.para === invitado.para)?.url;
        sincronizar();
      }
      const fresco = ctx.vista.evento(eventoId) || evento;
      if (url && !await compartir({ titulo: ctx.vista.caraDe(fresco).titulo, texto: mensajeDe(fresco, ctx, url) })) {
        avisar('El enlace está listo: toca Enviar otra vez');
      }
    };

    const quitar = (invitado = null) => abrirHoja(invitado ? `Quitar el enlace de ${invitado.nombre}` : 'Quitar todos los enlaces', (hoja) => {
      hoja.append(
        el('p', { class: 'pista', texto: 'Dejará de funcionar en el acto. Para volver a enseñarlo habrá que enviar otro.' }),
        el('div', { class: 'acciones' }, [
          el('button', {
            class: 'boton crecer', 'data-tono': 'peligro', type: 'button',
            onclick: async () => {
              cerrarHoja();
              if (await hacer(() => quitarEnlacesDeEvento(eventoId, invitado?.para))) { toque('media'); sincronizar(); }
            },
          }, ['Quitar']),
          el('button', { class: 'boton', 'data-tono': 'discreto', type: 'button', onclick: cerrarHoja }, ['Cancelar']),
        ]),
      );
    });

    function pintar() {
      const conEnlace = datos.invitados.filter((i) => i.url);
      vaciar(nodo).append(
        el('p', {
          class: 'pista',
          texto: `Cada uno recibe el suyo y ve cuándo es, dónde, quién viene, el menú y las recetas, siempre al día. Solo puede mirar. Funciona hasta el ${formatearFechaLarga(parsearMomento(datos.hasta))}.`,
        }),
        el('div', { class: 'acordeon-lista' }, datos.invitados.map((i) => el('div', { class: 'invitado' }, [
          el('div', { class: 'invitado-quien' }, [
            el('span', { texto: i.nombre }),
            el('span', { class: 'pista', texto: !i.url ? 'Sin enlace' : i.usado_en ? `La abrió ${formatearHace(new Date(i.usado_en))}` : 'Aún no la ha abierto' }),
            i.url ? el('div', { class: 'invitado-verbos' }, [
              el('a', { class: 'enlace-discreto', href: i.url.replace('/e/#', '/e/?vista=casa#'), target: '_blank', rel: 'noopener' }, ['Ver cómo la ve']),
              verbo('Quitar', () => quitar(i), 'enlace-discreto'),
            ]) : null,
          ]),
          el('button', { class: 'boton-mini', type: 'button', 'aria-label': `Enviar a ${i.nombre}`, onclick: (e) => enviar(i, e.currentTarget) }, ['Enviar']),
        ]))),
      );
      if (conEnlace.length > 1) nodo.append(el('div', { class: 'acciones en-su-sitio' }, [verbo('Quitar todos', () => quitar(), 'enlace-discreto')]));
    }

    function cargar() {
      vaciar(nodo).append(el('p', { class: 'pista', texto: 'Buscando los enlaces…' }));
      return hacer(() => leerEnlacesDeEvento(eventoId));
    }
    cargar();
  }, [], { clave: `pagina:${eventoId}` });
}
