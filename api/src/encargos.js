/**
 * Los encargos a la IA que siguen aunque el teléfono se vaya: se terminan, se
 * guardan un día y se recogen con el mismo identificador.
 *
 * iOS corta la conexión al cambiar de aplicación. El identificador lo pone el
 * teléfono, y repetir la petición con él no encarga nada dos veces: devuelve lo
 * ya contestado, o dice que sigue en marcha.
 */

import { Rechazo } from './portero/errores.js';

/** Cada cuánto dice un encargo que sigue vivo, y cuánto callado se da por
 *  perdido: sin nadie al otro lado, Cloudflare puede pararlo a medias. */
const LATIDO = 4000;
const PERDIDO = 15000;
const UN_DIA = 86400000;

const contestar = (cuerpo, estado) => new Response(cuerpo, {
  status: estado, headers: { 'Content-Type': 'application/json; charset=utf-8' },
});

/**
 * Hace `trabajo` —que devuelve una `Response`— una sola vez por identificador.
 * Sin identificador, como lo mandan los teléfonos sin actualizar, lo hace y ya.
 */
export async function conEncargo({ db, id, personaId, ctx, trabajo, ahora = Date.now, latido = LATIDO }) {
  if (id === undefined || id === null || id === '') return trabajo();
  if (!/^[\w-]{8,64}$/.test(String(id))) throw new Rechazo('ese encargo no se entiende');

  const instante = (menos = 0) => new Date(ahora() - menos).toISOString();
  await db.prepare('DELETE FROM encargo WHERE creado_en < ?').bind(instante(UN_DIA)).run();
  const nuevo = await db
    .prepare('INSERT OR IGNORE INTO encargo (id, persona_id, creado_en, latido) VALUES (?, ?, ?, ?)')
    .bind(id, personaId, instante(), instante())
    .run();
  if (!nuevo.meta?.changes) {
    const fila = await db.prepare('SELECT estado, respuesta FROM encargo WHERE id = ? AND persona_id = ?').bind(id, personaId).first();
    if (!fila) throw new Rechazo('ese encargo no es tuyo');
    if (fila.estado) return contestar(fila.respuesta, fila.estado);
    // En marcha, salvo que lleve un rato callado: entonces se retoma.
    const retomado = await db
      .prepare('UPDATE encargo SET latido = ? WHERE id = ? AND estado IS NULL AND latido < ?')
      .bind(instante(), id, instante(PERDIDO))
      .run();
    if (!retomado.meta?.changes) return contestar('{"en_marcha":true}', 202);
  }

  const hacer = async () => {
    const vivo = setInterval(() => {
      db.prepare('UPDATE encargo SET latido = ? WHERE id = ?').bind(instante(), id).run().catch(() => {});
    }, latido);
    try {
      const respuesta = await trabajo();
      await db.prepare('UPDATE encargo SET estado = ?, respuesta = ? WHERE id = ?')
        .bind(respuesta.status, await respuesta.clone().text(), id).run();
      return respuesta;
    } catch (error) {
      // Un fallo no se recuerda: volver a pedirlo lo intenta otra vez.
      await db.prepare('DELETE FROM encargo WHERE id = ?').bind(id).run().catch(() => {});
      throw error;
    } finally {
      clearInterval(vivo);
    }
  };
  const enMarcha = hacer();
  ctx?.waitUntil?.(enMarcha.catch(() => {}));
  return enMarcha;
}
