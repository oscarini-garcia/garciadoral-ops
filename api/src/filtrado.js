/**
 * Composición del conjunto que se transmite a un dispositivo.
 *
 * El filtrado se produce **antes de la transmisión**, nunca en la presentación
 * (specs/modelo-datos.md §7.3). Cada dispositivo recibe una instantánea completa
 * de lo que su titular puede ver; sustituir el almacén local por ella resuelve
 * de paso la retirada retroactiva descrita en la rama inferior de ese diagrama:
 * cuando alguien pasa a ser destinatario de un elemento que ya tenía
 * sincronizado, la siguiente conexión sencillamente no lo trae.
 *
 * El volumen de un hogar —unos cientos de filas— hace que la instantánea
 * completa sea preferible a un delta: es más simple y no deja huecos por los que
 * un elemento retirado sobreviva en un dispositivo.
 */

import { visible } from './visibilidad.js';
import { comentariosVisibles } from './comentables.js';
import { adjuntosVisibles } from './adjuntos.js';
import { esDeLaCasa, llevaCelebraciones } from './lio.js';
import { circuloAdmite, circuloDe, pluginDeEvento } from './plugins.js';

/** Categorías que el observador puede ver. Las que no, no existen para él.
 *  No se muestra un contenedor bloqueado: la existencia misma de la categoría
 *  es información (spec funcional §3.1). */
function categoriasVisibles(registro, observador) {
  return registro.categorias.filter((categoria) => {
    if (categoria.regla === 'publica') return true;
    if (categoria.regla === 'privada') return observador.rol === 'administrador';
    return (registro.acceso_categoria || []).some(
      (a) => a.categoria_id === categoria.id && a.persona_id === observador.id,
    );
  });
}

export function componerInstantanea(registro, observador) {
  const esAdministrador = observador.rol === 'administrador';
  // Lío es de la casa. Para quien no vive en ella el módulo no existe: no
  // recibe el cuadro, ni los paseos, ni las propuestas, y su aplicación no
  // dibuja el carril porque no tiene con qué.
  const deLaCasa = esDeLaCasa(observador);
  const conCuaderno = llevaCelebraciones(observador);

  // Un evento pasa por dos puertas: la visibilidad de siempre —la categoría
  // reservada— y el círculo hasta el que está abierto su plugin, que es el
  // único mando común que se aplica antes de transmitir
  // (`specs/propuesta-plugins-agenda.html`, D2). Lo derivado en el dispositivo
  // —cumpleaños y santos— no pasa por aquí: la pantalla ya sabe en qué círculo
  // está quien mira, y `plugins` viaja con la instantánea para eso.
  const plugins = registro.plugins || {};
  const admitePlugin = (evento) => circuloAdmite(circuloDe(plugins, pluginDeEvento(evento)), observador.circulo);
  const eventos = registro.eventos.filter((e) => visible(registro, e, 'evento', observador) && admitePlugin(e));
  const idsDeEventos = new Set(eventos.map((e) => e.id));
  const ideas = registro.ideas.filter((i) => visible(registro, i, 'idea', observador));
  const regalos = registro.regalos.filter((r) => visible(registro, r, 'regalo', observador));

  // Sitios es de la casa, como Lío, y por eso no se recorta elemento a elemento:
  // se transmite entero o no se transmite. De ahí sale que el módulo no tenga
  // que evaluar nunca la función de visibilidad, y que el voto pueda enseñar las
  // iniciales de quien votó sin que eso delate nada a nadie.
  const lugares = deLaCasa ? registro.lugares || [] : [];
  const apuntes = deLaCasa ? registro.apuntes || [] : [];
  const votos = deLaCasa ? registro.votos || [] : [];

  // Los comentarios heredan la visibilidad del objeto al que pertenecen, y qué
  // objetos la admiten está declarado en `comentables.js` y en ningún otro
  // sitio. Lo que aquí se compone es de qué identificadores se sabe ya que
  // viajan; lo que no aparezca en este mapa no transmite sus comentarios.
  const comentarios = comentariosVisibles(registro.comentarios, {
    evento: new Set(eventos.map((e) => e.id)),
    idea: new Set(ideas.map((i) => i.id)),
    regalo: new Set(regalos.map((r) => r.id)),
    apunte: new Set(apuntes.map((a) => a.id)),
  });

  // Los adjuntos, igual que los comentarios: viajan si viaja su idea o su
  // regalo, y solo su ficha.
  const adjuntos = adjuntosVisibles(registro.adjuntos, { ideas, regalos });

  // Las ocasiones son contenedores y se transmiten enteras; lo que se recorta
  // son sus regalos. El presupuesto queda reservado a los administradores
  // (spec funcional §6.3), así que ni siquiera viaja al resto de dispositivos.
  const ocasiones = registro.ocasiones.map((ocasion) => ({
    ...ocasion,
    presupuestos: esAdministrador ? ocasion.presupuestos : [],
  }));

  return {
    generado_en: new Date().toISOString(),
    yo: {
      id: observador.id,
      nombre: observador.nombre,
      rol: observador.rol,
      es_administrador: esAdministrador,
      // Para que el dispositivo aplique el círculo de un plugin a lo que
      // deriva por su cuenta, que aquí no pasa.
      circulo: observador.circulo || 'extendida',
    },
    personas: registro.personas,
    atributos_persona: registro.atributos_persona,
    // Quién es de qué familia lo sabe quien ya ve a las personas (`specs/familias.md` §2).
    familias: registro.familias || [],
    familia_miembros: (registro.familia_miembros || []).filter((m) => (registro.familias || []).some((f) => f.id === m.familia_id)),
    categorias: categoriasVisibles(registro, observador),
    etiquetas: registro.etiquetas,
    tipos_evento: registro.tipos_evento,
    // Los calendarios externos viajan con su metadato —nombre, dueño y sello de
    // última sincronización—, que no es secreto (los viajes son públicos en
    // casa, calendario-viajes.md §8). **El enlace del feed no**: es una
    // credencial, y de él solo sale si lo hay.
    calendarios_externos: (registro.calendarios_externos || []).map(({ url_feed: url, ...calendario }) => ({
      ...calendario,
      tiene_enlace: Boolean(url),
    })),
    // Lo que la casa ha ajustado de cada plugin, para que la pantalla lo lea.
    plugins,
    // Los festivos oficiales del lugar de la casa, ya calculados: hasta donde
    // llegue su plugin, como lo escrito. Fuera del círculo, una lista vacía.
    festivos: circuloAdmite(circuloDe(plugins, 'festivos'), observador.circulo)
      ? registro.festivos
      : { ...(registro.festivos || {}), dias: [], por_regla: [] },
    emojis_permitidos: registro.emojis_permitidos,
    eventos,
    ideas,
    ocasiones,
    regalos,
    comentarios,
    adjuntos,
    lugares,
    apuntes,
    votos,
    // Cenas es de la casa, como Sitios: se transmite entero o no se transmite.
    // Fuera de casa ni siquiera llegan las listas vacías, y así la pestaña
    // sabe que no le toca pintarse.
    recetas: deLaCasa ? registro.recetas || [] : undefined,
    cenas: deLaCasa ? registro.cenas || [] : undefined,
    cenas_casa: deLaCasa ? registro.cenas_casa || {} : undefined,
    // El menú y la compra de una comida heredan la visibilidad de su evento, y
    // la lista General es de la casa
    // (`specs/compra-y-comidas-con-invitados.md` §8).
    platos: deLaCasa ? (registro.platos || []).filter((p) => idsDeEventos.has(p.evento_id)) : undefined,
    compras: deLaCasa
      ? (registro.compras || []).filter((c) => !c.evento_id || idsDeEventos.has(c.evento_id))
      : undefined,
    // Qué eventos tienen página para invitados, solo para quien puede quitarla.
    enlaces_evento: deLaCasa ? (registro.enlaces_evento || []).filter((e) => idsDeEventos.has(e.evento_id)) : undefined,
    // El cuaderno de celebraciones, solo para quien administra la casa
    // (`specs/celebraciones.md` §2). Las notas de una celebración retirada no viajan.
    celebraciones: conCuaderno ? registro.celebraciones || [] : undefined,
    notas_celebracion: conCuaderno
      ? (registro.notas_celebracion || []).filter((n) => (registro.celebraciones || []).some((c) => c.id === n.celebracion_id))
      : undefined,
    // Sin filtrar por destinatario, porque una mejora no lo tiene: es sobre la
    // aplicación y no hay de quién ocultarla. Lo único que se le pide a quien la
    // recibe es tener cuenta, que es lo mismo que decir «usa esto»: a quien no
    // la tiene no le sirve de nada una idea sobre una pantalla que no abre.
    mejoras: observador.tiene_cuenta ? registro.mejoras || [] : [],
    // Lo visto no se recorta por visibilidad sino por dueño: las filas de otra
    // persona no le dicen nada a esta, y mandarlas contaría además qué ha
    // mirado cada uno, que no es asunto de nadie.
    vistos: (registro.vistos || []).filter((v) => v.persona_id === observador.id),
    lio_cuadro: deLaCasa ? registro.lio_cuadro || [] : [],
    paseos: deLaCasa ? registro.paseos || [] : [],
    // Las ausencias son de la casa, como Lío: es él quien las lee.
    ausencias: deLaCasa ? registro.ausencias || [] : [],
    // Lo que le pasa a un día suelto de un evento viaja con el evento: quien no
    // recibe la hípica tampoco recibe que el jueves no la hay.
    dias_evento: (registro.dias_evento || []).filter((d) => idsDeEventos.has(d.evento_id)),
    // Las propuestas llegan enteras y no solo las dirigidas al lector: quien
    // pidió un cambio tiene que ver que sigue sin contestar, y el carril de la
    // semana marca el turno pedido para los dos.
    tratos_paseo: deLaCasa ? registro.tratos_paseo || [] : [],
    // Las propuestas sobre un día de una actividad son de casa, como la
    // actividad; y solo las de actividades que esta persona ve.
    tratos_dia: deLaCasa
      ? (registro.tratos_dia || []).filter((t) => idsDeEventos.has(t.evento_id))
      : [],
    // Los conflictos de coordinación solo interesan a quien coordina.
    conflictos: esAdministrador ? registro.conflictos || [] : [],
    // El recuento de quien espera en la puerta, solo para quien puede abrirla.
    //
    // La regla de §9 de la especificación funcional prohíbe que un aviso se
    // genere a partir de un recuento recibido del servidor, pero aquello
    // hablaba de los regalos ocultos al destinatario, donde el número *es* el
    // dato que se pretende ocultar. Aquí quien lo recibe es el administrador, y
    // no hay nada que ocultarle sobre las solicitudes.
    solicitudes_pendientes: esAdministrador ? registro.solicitudes_pendientes || 0 : 0,
  };
}
