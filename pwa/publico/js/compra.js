/**
 * La compra en el teléfono: qué hay que escribir en cada gesto de la cesta y del repaso.
 *
 * Aquí no se escribe nada ni se dibuja nada: cada función recibe la instantánea
 * y devuelve los cambios que hay que mandar por la cola, para que las reglas
 * —no duplicar, no tocar lo corregido a mano, qué entra en el recetario— se
 * puedan probar sin pantalla. Las cuentas son de `compra-reglas.js`, que es el
 * mismo fichero en el Worker. Lo decidido está en
 * `specs/compra-y-comidas-con-invitados.md` §3 a §6.
 */

import {
  TOPE_DE_NOMBRE, articulosDe, claveDeNombre, comensalesDe, esBasico, estaComprado, ingredientesDelPlato,
  lineaIgual, menuDe, necesidades, paraDelPlato, partirArticulo, platosDe, racionesDe, racionesDeLaComida, repasar, seCompra, seccionDe,
} from './compra-reglas.js';
import { estaActivo, nuevoId } from './modelo.js';

/** La compra es de casa: fuera de ella la instantánea no la trae. */
export const hayCompra = (datos) => Array.isArray(datos?.compras);

/**
 * Lo escrito en la fila de una lista. Devuelve el cambio, si hace falta, y la
 * línea que hay que señalar cuando ya estaba: lo pendiente no se duplica y lo
 * comprado vuelve a estar pendiente.
 */
export function alAnadir(datos, texto, { eventoId = null, yo }) {
  const { nombre, cantidad = null, unidad = null } = partirArticulo(texto);
  const limpio = String(nombre || '').trim().slice(0, TOPE_DE_NOMBRE);
  if (!limpio) return null;
  const igual = lineaIgual(articulosDe(datos, eventoId), limpio);
  if (igual && !estaComprado(igual)) return { id: igual.id, cambio: null, yaEstaba: true };
  if (igual) {
    return {
      id: igual.id,
      yaEstaba: false,
      cambio: {
        tipo: 'compra', id: igual.id,
        campos: { comprado_en: null, comprado_por_id: null, ...(cantidad !== null ? { cantidad, unidad, origen: 'mano' } : {}) },
      },
    };
  }
  const id = nuevoId();
  return {
    id,
    yaEstaba: false,
    cambio: {
      tipo: 'compra', id,
      campos: {
        evento_id: eventoId, nombre: limpio.charAt(0).toLocaleUpperCase('es') + limpio.slice(1), cantidad, unidad,
        seccion: seccionDe(limpio), nota: null, platos: [], origen: 'mano',
        comprado_en: null, comprado_por_id: null, autor_id: yo, activo: 1,
      },
    },
  };
}

/** Marcar o desmarcar. */
export const alMarcar = (articulo, yo) => ({
  tipo: 'compra',
  id: articulo.id,
  campos: estaComprado(articulo)
    ? { comprado_en: null, comprado_por_id: null }
    : { comprado_en: new Date().toISOString(), comprado_por_id: yo },
});

/** «Quitar lo comprado», que solo existe en General. */
export const alQuitarLoComprado = (datos) => articulosDe(datos).filter(estaComprado)
  .map((a) => ({ tipo: 'compra', id: a.id, campos: { activo: 0 } }));

// ----------------------------------------------------------------- El repaso --

/** Los platos que entran en la compra. */
export const platosQueSeCompran = (datos, eventoId) => menuDe(datos, eventoId).filter((p) => seCompra(datos, p));

/**
 * La marca de con qué se hizo la compra: los platos que entraban, su receta, lo
 * que decía el menú y cuántos erais. Se guarda en `extra.compra_de` del evento,
 * y si ya no coincide puede que haya algo que actualizar.
 */
export function huellaDeCompra(datos, evento) {
  const texto = JSON.stringify([racionesDeLaComida(datos, evento), ...platosQueSeCompran(datos, evento.id).map((p) => [
    p.id, p.nombre, p.receta_id || null, Number(p.para) || null, p.cantidad || null,
    (datos.recetas || []).find((r) => r.id === p.receta_id)?.ingredientes || null,
    ...(p.para_edades ? [p.para_edades] : []),
  ]).sort((a, b) => a[0].localeCompare(b[0]))]);
  let suma = 5381;
  for (let i = 0; i < texto.length; i += 1) suma = (suma * 33 + texto.charCodeAt(i)) >>> 0;
  return suma.toString(36);
}

/** ¿Hay algo que actualizar en la compra? Que el menú o los comensales hayan
 *  cambiado no basta: tiene que faltar, sobrar o cambiar algo. Lo que el repaso
 *  propone sin marcar, como la sal, no cuenta. */
export function compraAntigua(datos, evento) {
  if (!evento.extra?.compra_de || evento.extra.compra_de === huellaDeCompra(datos, evento)) return false;
  const { lineas, sobran, sinDatos } = componerRepaso(datos, evento);
  return lineas.some((l) => l.marcada) || sobran.length > 0 || sinDatos.length > 0;
}

/** Los platos que se compran y de los que no se sabe qué llevan. */
export const platosSinIngredientes = (datos, eventoId) => platosQueSeCompran(datos, eventoId)
  .filter((p) => !ingredientesDelPlato(p, datos.recetas));

/** Para cuántos vienen las cantidades de la IA: las de una receta escrita, tal
 *  como están en ella; las que se inventa, para los de la comida. */
const racionesDeLaIA = (datos, plato, comensales) => {
  const receta = (datos.recetas || []).find((r) => r.id === plato.receta_id);
  return (receta?.ingredientes && racionesDe(datos, receta)) || comensales;
};

/**
 * El repaso de una comida: qué falta por añadir, qué cambia y qué sobra.
 *
 * `propuestos` es lo que ha contestado la IA, por identificador de plato, ya
 * para los comensales de esta comida. De un plato del que no se sabe nada no se
 * dice que sobre lo suyo.
 */
export function componerRepaso(datos, evento, propuestos = new Map()) {
  const comensales = comensalesDe(evento);
  const sinDatos = [];
  const platos = [];
  for (const plato of platosQueSeCompran(datos, evento.id)) {
    const sabidos = ingredientesDelPlato(plato, datos.recetas)
      || (propuestos.has(plato.id) ? { raciones: racionesDeLaIA(datos, plato, comensales), ingredientes: propuestos.get(plato.id) } : null);
    if (sabidos) {
      platos.push({
        id: plato.id, ...sabidos, raciones: sabidos.raciones || comensales,
        para: paraDelPlato(plato, datos, comensales, sabidos, racionesDeLaComida(datos, evento) || undefined),
      });
    }
    else sinDatos.push(plato);
  }
  const { anadir, cambiar, sobran } = repasar(
    necesidades(platos, comensales), articulosDe(datos, evento.id), sinDatos.map((p) => p.id),
  );
  return {
    sinDatos,
    sobran,
    lineas: [
      ...anadir.map((l) => ({ ...l, articulo: null, marcada: !esBasico(l.nombre) })),
      ...cambiar.map((c) => ({
        ...c, nombre: c.articulo.nombre, seccion: c.articulo.seccion, clave: c.articulo.id, marcada: true,
      })),
    ],
  };
}

/** ¿Es el plato su propio ingrediente? «Jamón» lleva jamón, y no es una receta. */
const esLoQueEs = (plato, ingredientes) => ingredientes.length === 1
  && claveDeNombre(ingredientes[0].nombre) === claveDeNombre(plato.nombre);

const enTexto = (i) => [i.nombre, i.cantidad ? `${String(i.cantidad).replace('.', ',')} ${i.unidad || ''}`.trim() : null]
  .filter(Boolean).join(', ');

/**
 * Lo que hay que escribir al aceptar el repaso.
 *
 * Lo propuesto por la IA se queda guardado con su plato, para que la próxima vez
 * no haga falta pedirlo: en el recetario, marcado «para invitados» si la receta
 * es nueva, o en el propio plato si no hay receta que escribir (§6). Una receta
 * que ya existía conserva su marca y su texto.
 */
export function alAceptarElRepaso(datos, evento, { propuestos = new Map(), lineas = [], quitar = [], yo }) {
  const cambios = [];
  const comensales = comensalesDe(evento);
  const nuevas = new Map();
  const recetas = (datos.recetas || []).filter((r) => estaActivo(r));

  for (const plato of menuDe(datos, evento.id)) {
    const ingredientes = propuestos.get(plato.id);
    if (!ingredientes?.length) continue;
    const calculado = { raciones: comensales, ingredientes_datos: ingredientes };
    const clave = claveDeNombre(plato.nombre);
    const receta = recetas.find((r) => r.id === plato.receta_id) || recetas.find((r) => claveDeNombre(r.nombre) === clave);
    if (receta) {
      // Un texto escrito para 8 sigue siendo para 8. Si la IA no lo ha tenido
      // delante, sus cantidades son para esta comida y se llevan a esa medida.
      const suyas = racionesDe(datos, receta) || comensales;
      const deLaIA = racionesDeLaIA(datos, plato, comensales);
      cambios.push({
        tipo: 'receta', id: receta.id,
        campos: receta.ingredientes
          ? {
            raciones: suyas,
            ingredientes_datos: ingredientes.map((i) => (i.cantidad
              ? { ...i, cantidad: Number(((i.cantidad * suyas) / deLaIA).toFixed(4)) } : i)),
          }
          : { ...calculado, ingredientes: ingredientes.map(enTexto).join('\n') },
      });
      if (plato.receta_id !== receta.id) cambios.push({ tipo: 'plato', id: plato.id, campos: { receta_id: receta.id } });
    } else if (esLoQueEs(plato, ingredientes)) {
      cambios.push({ tipo: 'plato', id: plato.id, campos: calculado });
    } else {
      if (!nuevas.has(clave)) {
        nuevas.set(clave, nuevoId());
        cambios.push({
          tipo: 'receta', id: nuevas.get(clave),
          campos: {
            nombre: plato.nombre, ingredientes: ingredientes.map(enTexto).join('\n'), para_invitados: 1,
            ...calculado, autor_id: yo, activo: 1,
          },
        });
      }
      cambios.push({ tipo: 'plato', id: plato.id, campos: { receta_id: nuevas.get(clave) } });
    }
  }

  for (const linea of lineas) {
    const campos = { cantidad: linea.cantidad, unidad: linea.unidad, origen: linea.corregida ? 'mano' : 'propuesta' };
    if (linea.articulo) {
      cambios.push({ tipo: 'compra', id: linea.articulo.id, campos: { ...campos, platos: linea.platos } });
    } else {
      cambios.push({
        tipo: 'compra', id: nuevoId(),
        campos: {
          evento_id: evento.id, nombre: linea.nombre, seccion: linea.seccion, nota: null, platos: linea.platos,
          ...campos, comprado_en: null, comprado_por_id: null, autor_id: yo, activo: 1,
        },
      });
    }
  }
  for (const articulo of quitar) cambios.push({ tipo: 'compra', id: articulo.id, campos: { activo: 0 } });
  return cambios;
}

// ------------------------------------------------------------------- El menú --

/** Dónde queda un plato al subirlo o bajarlo dentro de su parte. */
export function alMover(datos, plato, haciaArriba) {
  const parte = menuDe(datos, plato.evento_id).filter((p) => p.parte === plato.parte);
  const desde = parte.findIndex((p) => p.id === plato.id);
  const hasta = desde + (haciaArriba ? -1 : 1);
  if (hasta < 0 || hasta >= parte.length) return [];
  parte.splice(hasta, 0, ...parte.splice(desde, 1));
  return parte.map((p, i) => ({ tipo: 'plato', id: p.id, campos: { orden: i } }))
    .filter((c, i) => parte[i].orden !== i);
}

/** El puesto de un plato nuevo: el último de su parte. */
export const ordenDelUltimo = (datos, eventoId, parte) => menuDe(datos, eventoId)
  .filter((p) => p.parte === parte).reduce((mayor, p) => Math.max(mayor, (p.orden || 0) + 1), 0);

/** Lo que falta por comprar de un plato. */
export const faltaDelPlato = (datos, plato) => articulosDe(datos, plato.evento_id)
  .filter((a) => !estaComprado(a) && platosDe(a).includes(plato.id));

// --------------------------------------------------------------- Quién viene --

export const TOPE_DE_COMENSALES = 200;

/** Los comensales sin nombre que quedan al elegir gente: poner nombre a alguien
 *  gasta uno de los que no lo tenían, y quitárselo a uno recién puesto lo devuelve. */
export const sinNombreAhora = (sinNombre, antes, ahora) => Math.max(0, sinNombre - Math.max(0, ahora - antes));

export function cuentaDeComensales(conNombre, sinNombre) {
  const total = conNombre + sinNombre;
  if (!total) return 'Nadie todavía. Marca una familia entera o ábrela para elegir.';
  return `${total} ${total === 1 ? 'comensal' : 'comensales'}${sinNombre && conNombre ? ` · ${conNombre} con nombre y ${sinNombre} sin él` : ''}`;
}

/** Los participantes del evento con los elegidos: quien ya estaba conserva su papel. */
export function participantesCon(participantes, elegidos) {
  const estaban = (participantes || []).filter((p) => elegidos.has(p.persona_id));
  const ya = new Set(estaban.map((p) => p.persona_id));
  return [...estaban, ...[...elegidos].filter((id) => !ya.has(id)).map((persona_id) => ({ persona_id, rol: 'asistente' }))];
}
