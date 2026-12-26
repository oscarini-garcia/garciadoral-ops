/**
 * API de la Agenda Familiar sobre Cloudflare Workers y D1.
 *
 * Cierra la decisión pendiente §12.1 de `specs/plan-semanal.md`: el registro
 * canónico vive en D1 y el control de acceso por lector lo hace este Worker,
 * que filtra **antes de transmitir**. Ningún dispositivo recibe lo que su
 * titular no puede ver, que es el requisito no funcional de mayor importancia
 * del sistema (spec funcional §9).
 *
 * Rutas:
 *   GET    /api/salud       · comprobación sin autenticar
 *   POST   /api/sesion      · canjea un token de Apple por la sesión que corresponda
 *   POST   /api/solicitud   · pide entrar (sala de espera)
 *   GET    /api/solicitud   · en qué ha quedado la solicitud propia
 *   DELETE /api/solicitud   · retira la solicitud propia (App Store 5.1.1)
 *   POST   /api/cuenta/baja · elimina la cuenta de quien la pide (App Store 5.1.1)
 *   GET    /api/sync        · instantánea filtrada para el lector autenticado
 *   POST   /api/cambios     · aplica la cola de cambios del dispositivo
 *   POST   /api/avisos      · este aparato quiere avisos, y este es su token
 *   DELETE /api/avisos      · este aparato deja de querer avisos
 *   GET    /api/conflictos  · coordinación pendiente de revisar (administradores)
 *   GET    /api/solicitudes · bandeja de quien espera (administradores)
 *   POST   /api/solicitudes/resolver · aprueba o rechaza (administradores)
 *   GET    /api/registro    · registro completo para el generador del plan semanal
 *   POST   /api/viajes/sincronizar · descarga el calendario de viajes ahora (servicio)
 *   POST   /api/viajes/refrescar    · lo mismo, desde Ajustes (administradores)
 *   POST   /api/viajes/enlace  · pega el enlace de Flighty de una persona, y lo lee ya
 *   DELETE /api/viajes/enlace  · quita ese enlace, y retira sus vuelos
 *   POST   /api/persona/santo  · el día del santo de un nombre, contestado por un modelo
 *   POST   /api/redactar    · un día o un tramo de días, contado por un modelo
 *   POST   /api/regalo/sugerir · cinco propuestas de regalo para una persona
 *   POST   /api/cumple/felicitar · cinco felicitaciones para quien cumple
 *   POST   /api/sitio/apuntar · cinco apuntes para un sitio y una clase
 *   POST   /api/sitio/emoji · cinco emojis para el nombre de un sitio
 *   POST   /api/cena/proponer · cenas para una noche, o una por noche de la semana
 *   POST   /api/cena/receta · ingredientes y pasos de una receta del recetario
 *   POST   /api/comida/ingredientes · ingredientes con cantidades de los platos de una comida
 *   POST   /api/celebracion/repartir · un texto sobre una celebración, repartido en notas
 *   POST   /api/adjunto     · sube una foto o un PDF a una idea o un regalo
 *   GET    /api/adjunto     · los bytes de un adjunto (?id=…, &miniatura=1)
 *   GET    /api/ia          · configuración de la redacción (administradores)
 *   POST   /api/ia          · guarda clave e instrucciones (administradores)
 *   POST   /api/ia/modelos  · busca ya los últimos modelos (administradores)
 *   POST   /api/ia/chispa   · cinco frases para la pantalla de Hoy
 *   POST   /api/ia/lio      · cinco frases dichas por el perro
 *   POST   /api/ia/probar   · redacta y devuelve la traza entera (administradores)
 *   GET    /api/mcp/enlace  · el enlace propio para conectar Claude, si lo hay
 *   POST   /api/mcp/enlace  · crea el enlace propio, y apaga el anterior
 *   DELETE /api/mcp/enlace  · quita el enlace propio
 *   GET    /api/evento/enlaces  · los invitados de un evento, con el enlace de cada uno
 *   POST   /api/evento/enlaces  · crea el enlace de un invitado, si no lo tenía
 *   DELETE /api/evento/enlaces  · quita el de un invitado, o todos los del evento
 *   GET    /api/invitado  · el evento que ve un invitado, con su enlace por credencial
 *
 * Y fuera de la tabla, por prefijo, el servidor MCP con el que Claude consulta
 * y apunta: `/mcp/<enlace>`, donde el enlace es a la vez la credencial
 * (`mcp/enlace.js`, `mcp/protocolo.js` y `asistente.js`).
 */

import { verificarTokenDeApple } from './portero/apple.js';
import {
  coincideEnTiempoConstante,
  emitirEspera,
  emitirSesion,
  verificarSesionDeEspera,
  verificarSesionPlena,
} from './portero/sesion.js';
import { Rechazo, SinCredencial } from './portero/errores.js';
import {
  administradoresRestantes,
  aplicarCambio,
  darDeBajaCuenta,
  leerRegistro,
  personaPorApple,
  personaPorId,
} from './repositorio.js';
import { empujarRecordatorios } from './recordatorios.js';
import { sincronizarViajes } from './viajes.js';
import {
  anotarLlegada,
  aprobarSolicitud,
  pendientes,
  purgarCaducadas,
  rechazarSolicitud,
  registrarSolicitud,
  retirarSolicitud,
  solicitudPorApple,
} from './portero/solicitudes.js';
import { TOPE_DE_CUADERNO } from './celebraciones-reglas.js';
import { esDeLaCasa, llevaCelebraciones } from './lio.js';
import { cuentas } from './cuentas.js';
import { hayRevocacionConfigurada, revocarEnApple } from './portero/revocacion.js';
import { derivarEstados } from './derivar.js';
import { componerInstantanea } from './filtrado.js';
import { FICHA, bytesDe, idDelTelefono, prepararAdjunto } from './adjuntos.js';
import { empujar, empujarSolicitud } from './avisos.js';
import { hayApnsConfigurado } from './apns.js';
import { conEncargo } from './encargos.js';
import { servirMcp } from './mcp/protocolo.js';
import {
  anotarUso, crearEnlace, credencialDe, enlaceVivo, filaDelEnlace, quitarEnlace,
} from './mcp/enlace.js';
import {
  admitePagina, anotarVisita, crearEnlaceDeInvitado, filaDelInvitado, invitadosDe, paginaDe, quitarEnlacesDeEvento, validaHasta,
} from './invitados.js';
import { SERVIDOR, herramientasDe, instruccionesDe } from './asistente.js';
import {
  cabeUnaMas,
  componerMaterial,
  componerMaterialDePeriodo,
  componerMaterialDeApunte,
  componerMaterialDeCena,
  componerMaterialDeBorrador, componerMaterialDeIngredientes, componerMaterialDeNotas, componerMaterialDeReceta,
  componerMaterialDeChispa,
  componerMaterialDeEmoji,
  componerMaterialDeFelicitacion,
  componerMaterialDeLio,
  componerMaterialDeRegalo,
  componerMaterialDeSanto,
  configuracionPublica,
  guardarConfiguracion,
  INSTRUCCION_EMOJI_POR_DEFECTO,
  INSTRUCCION_BORRADOR_POR_DEFECTO, INSTRUCCION_CONVERSA_POR_DEFECTO, INSTRUCCION_INGREDIENTES_POR_DEFECTO, INSTRUCCION_NOTAS_POR_DEFECTO, INSTRUCCION_RECETA_POR_DEFECTO,
  INSTRUCCION_SANTO_POR_DEFECTO,
  interpretarCenas,
  interpretarConversa, interpretarIngredientes, interpretarNotas, interpretarReceta,
  interpretarChispas,
  interpretarSanto,
  interpretarEmojis,
  interpretarFelicitaciones,
  interpretarPropuestas,
  leerConfiguracion,
  redactar,
  temasDeLaCasa,
} from './redaccion.js';
import { probarModelo, revisarModelos, revisarSiToca } from './modelos.js';

const TIPOS_JSON = { 'content-type': 'application/json; charset=utf-8' };

// Un día inventado para el botón de probar de Ajustes, cuando el de verdad no
// tiene nada. Lo que se prueba es la configuración, no la agenda.
const MATERIAL_DE_PRUEBA = {
  titulo: 'martes 14 de Abril',
  lineas: ['09:00 · Dentista de Marta · Calle Mayor 3', '17:30 · Entreno de baloncesto', 'todo el día · Cumpleaños de la abuela'],
};

function json(cuerpo, estado = 200, cabeceras = {}) {
  return new Response(JSON.stringify(cuerpo), {
    status: estado,
    headers: { ...TIPOS_JSON, ...cabeceras },
  });
}

function cabecerasCors(env, peticion) {
  const permitidos = (env.ORIGENES_PERMITIDOS || '').split(',').map((o) => o.trim()).filter(Boolean);
  const origen = peticion.headers.get('Origin');
  if (!origen || !permitidos.includes(origen)) return {};
  return {
    'Access-Control-Allow-Origin': origen,
    'Access-Control-Allow-Headers': 'Authorization, Content-Type',
    'Access-Control-Allow-Methods': 'GET, POST, DELETE, OPTIONS',
    'Access-Control-Max-Age': '86400',
    Vary: 'Origin',
  };
}

function credencial(peticion) {
  const cabecera = peticion.headers.get('Authorization') || '';
  return cabecera.startsWith('Bearer ') ? cabecera.slice(7) : '';
}

async function lectorAutenticado(peticion, env) {
  const sesion = await verificarSesionPlena(env.SESION_SECRETO, credencial(peticion));
  const persona = await personaPorId(env.DB, sesion.sub);
  if (!persona || !persona.tiene_cuenta || !persona.activa) {
    throw new SinCredencial('la sesión ya no corresponde a una persona con cuenta activa');
  }
  // El cuerpo del token viaja con la persona: la baja necesita saber por qué
  // plataforma entró esta sesión, y volver a verificar la misma credencial para
  // leerlo es lo que dejó a `darDeBaja` llamando a una función sin importar.
  return { ...persona, sesion };
}

async function administradorAutenticado(peticion, env) {
  const lector = await lectorAutenticado(peticion, env);
  if (lector.rol !== 'administrador') throw new SinPermiso('reservado a los administradores');
  return lector;
}

/** Quien espera en la puerta. Su credencial no vale para nada más, y lleva
 *  dentro el correo tal como lo dijo Apple. */
async function enEspera(peticion, env) {
  return verificarSesionDeEspera(env.SESION_SECRETO, credencial(peticion));
}

/** Un «no» por falta de permisos, que responde 403 en lugar de 500. */
class SinPermiso extends Error {}

// ---------------------------------------------------------------------------
// Rutas
// ---------------------------------------------------------------------------

/**
 * Canjea el token de Apple por la credencial que corresponda.
 *
 * Responde siempre 200 y dice en qué estado está ese identificador, porque
 * llegar sin cuenta no es un error de autorización: es el estado normal de
 * quien acaba de descargarse la aplicación, y el cliente necesita saber qué
 * pantalla pintar. El identificador de Apple ya no se devuelve a nadie: con la
 * bandeja no hay que copiarlo a ninguna parte (specs/autenticacion.md §7).
 */
async function abrirSesion(peticion, env) {
  const { id_token: idToken, plataforma = 'web' } = await peticion.json();

  const { sub, email, correoPrivado } = await verificarTokenDeApple(
    idToken,
    [env.APPLE_AUD_IOS, env.APPLE_AUD_WEB],
  );

  const persona = await personaPorApple(env.DB, sub);
  if (persona) {
    const token = await emitirSesion(env.SESION_SECRETO, persona, plataforma);
    return json({
      estado: 'activa',
      token,
      persona: { id: persona.id, nombre: persona.nombre, rol: persona.rol },
    });
  }

  // Quien llama a la puerta es el momento natural para barrer lo caducado.
  await purgarCaducadas(env.DB);

  const solicitud = await solicitudPorApple(env.DB, sub);
  if (solicitud) await anotarLlegada(env.DB, sub);

  return json({
    // Solo puede ser 'pendiente' o 'rechazada': la aprobación borra la fila, y
    // quien la tuviera aprobada ya habría salido por la rama de arriba.
    estado: solicitud ? solicitud.estado : 'sin_solicitud',
    token_espera: await emitirEspera(env.SESION_SECRETO, sub, plataforma, {
      direccion: email,
      privado: correoPrivado,
    }),
    // El correo se devuelve para que la sala de espera pueda decir con cuál se
    // ha solicitado: es lo único que verá quien decide, y quien lo envía tiene
    // derecho a saberlo antes de enviarlo.
    correo: email,
    correo_privado: correoPrivado,
    // Y el nombre con el que ya se pidió, si se pidió. Quien vuelve a abrir la
    // aplicación cae aquí, y la sala de espera lo enseña para poder corregirlo:
    // hoy lo pone Apple sola, sin que nadie lo haya visto antes de mandarlo.
    nombre: solicitud ? solicitud.nombre_declarado : null,
  });
}

// ------------------------------------------------------------ Sala de espera --

async function pedirEntrar(peticion, env, ctx) {
  const espera = await enEspera(peticion, env);
  const { nombre } = await peticion.json().catch(() => ({}));

  // Que ya esté vinculado significa que le aprobaron mientras rellenaba el
  // formulario. No es un error: se le dice que ya está.
  if (await personaPorApple(env.DB, espera.sub)) return json({ estado: 'activa' });

  await purgarCaducadas(env.DB);
  const solicitud = await registrarSolicitud(env.DB, {
    identificadorApple: espera.sub,
    correo: espera.correo,
    correoPrivado: espera.correo_privado,
    nombre,
  });

  // Que le suene el teléfono a quien puede abrirle la puerta. Va en `waitUntil`
  // como el resto de los empujones: quien está esperando en la puerta no tiene
  // que esperar además a que APNs conteste.
  const empuje = empujarSolicitud(env, solicitud).catch(() => {});
  if (ctx?.waitUntil) ctx.waitUntil(empuje);

  return json({
    estado: solicitud.estado,
    solicitado_en: solicitud.creado_en,
    nombre: solicitud.nombre_declarado,
  });
}

async function estadoDeLaSolicitud(peticion, env) {
  const espera = await enEspera(peticion, env);
  if (await personaPorApple(env.DB, espera.sub)) return json({ estado: 'activa' });

  const solicitud = await solicitudPorApple(env.DB, espera.sub);
  // El nombre viaja de vuelta para que la sala de espera pueda enseñarlo: la
  // solicitud se manda ahora con el que da Apple, sin que nadie lo teclee, y
  // quien espera tiene derecho a ver con qué nombre está esperando.
  return json({
    estado: solicitud ? solicitud.estado : 'sin_solicitud',
    nombre: solicitud ? solicitud.nombre_declarado : null,
  });
}

/**
 * Retirar la solicitud propia, que es la baja de quien todavía no es del hogar.
 *
 * Se le avisa a Apple igual que en la baja de una cuenta aprobada, y por la
 * misma razón: quien deja una solicitud ha pasado por Sign in with Apple, de
 * modo que la aplicación le figura entre las que usan su Apple ID. Borrar aquí
 * su correo y dejársela puesta allí sería cumplir media directriz.
 *
 * De las dos bajas, además, esta es la única que quien revisa la aplicación
 * puede ejercer: a la cuenta aprobada no va a llegar. Si alguna de las dos
 * tenía que revocar de verdad, era esta.
 */
async function retirar(peticion, env) {
  const espera = await enEspera(peticion, env);
  const { codigo_apple: codigo } = await peticion.json().catch(() => ({}));

  // Sin solicitud no hay nada que retirar ni que revocar: responder que ya
  // está evita, de paso, que un token de espera sirva para hacer que este
  // Worker llame a Apple tantas veces como se quiera.
  if (!(await solicitudPorApple(env.DB, espera.sub))) {
    return json({ retirada: true, revocado_en_apple: false, motivo_revocacion: 'sin_solicitud' });
  }

  const revocacion = await revocarEnApple(env, {
    codigo,
    plataforma: espera.plataforma,
    redireccion: env.REDIRECCION_WEB || (env.ORIGENES_PERMITIDOS || '').split(',')[0].trim(),
  });

  if (!revocacion.revocado) {
    console.warn(`retirada de una solicitud: no se revocó en Apple (${revocacion.motivo})`, revocacion.detalle || '');
  }

  await retirarSolicitud(env.DB, espera.sub);
  return json({
    retirada: true,
    revocado_en_apple: revocacion.revocado,
    motivo_revocacion: revocacion.revocado ? null : revocacion.motivo,
  });
}

// ------------------------------------------------------------------ Bandeja --

async function bandeja(peticion, env) {
  await administradorAutenticado(peticion, env);
  await purgarCaducadas(env.DB);
  return json({ solicitudes: await pendientes(env.DB) });
}

async function resolverSolicitud(peticion, env) {
  const actor = await administradorAutenticado(peticion, env);
  const { id, accion, persona_id: personaId, persona, rol, circulo } = await peticion.json();

  if (accion === 'rechazar') {
    return json(await rechazarSolicitud(env.DB, { id, actorId: actor.id }));
  }
  if (accion !== 'aprobar') return json({ error: `acción desconocida: ${accion}` }, 400);

  return json(
    await aprobarSolicitud(env.DB, cuentas, { id, personaId, persona, rol, circulo }),
  );
}

/**
 * Baja de la cuenta, a petición de su titular.
 *
 * La directriz 5.1.1(v) de la App Store exige que quien puede crear una cuenta
 * pueda eliminarla **desde dentro de la aplicación**, sin escribir a nadie. Aquí
 * la cuenta es el vínculo entre un identificador de Apple y una persona del
 * registro, y eliminarla es deshacer ese vínculo: `darDeBajaCuenta` explica qué
 * se va y qué se queda.
 *
 * El orden importa. Primero se avisa a Apple, mientras todavía se sabe por
 * dónde entró esta persona, y después se deshace el vínculo; al revés, un fallo
 * a mitad dejaría una cuenta viva ante Apple sin nada aquí que la identifique.
 * Que la revocación falle, en cambio, no detiene nada: lo que no puede ocurrir
 * es que alguien se quede sin poder darse de baja porque un servidor ajeno no
 * respondió.
 */
async function darDeBaja(peticion, env) {
  const lector = await lectorAutenticado(peticion, env);
  const { codigo_apple: codigo } = await peticion.json().catch(() => ({}));

  const revocacion = await revocarEnApple(env, {
    codigo,
    plataforma: lector.sesion.plataforma,
    redireccion: env.REDIRECCION_WEB || (env.ORIGENES_PERMITIDOS || '').split(',')[0].trim(),
  });

  if (!revocacion.revocado) {
    console.warn(`baja de ${lector.id}: no se revocó en Apple (${revocacion.motivo})`, revocacion.detalle || '');
  }

  // Se cuenta antes de la baja, mientras esta persona todavía figura. Que se
  // vaya la última administradora es legítimo —impedir la baja no lo es— pero
  // deja el hogar sin nadie que pueda vincular cuentas desde la aplicación, y
  // cuando eso se note nadie recordará que ocurrió: queda dicho en el log.
  const restantes = await administradoresRestantes(env.DB, lector.id);
  if (lector.rol === 'administrador' && restantes === 0) {
    console.warn(`baja de ${lector.id}: era la última cuenta administradora del hogar`);
  }

  await darDeBajaCuenta(env.DB, lector.id);

  return json({
    baja: true,
    revocado_en_apple: revocacion.revocado,
    motivo_revocacion: revocacion.revocado ? null : revocacion.motivo,
    revocacion_configurada: hayRevocacionConfigurada(env),
    administradores_restantes: restantes,
  });
}

async function sincronizar(peticion, env) {
  const lector = await lectorAutenticado(peticion, env);
  const registro = await leerRegistro(env.DB);
  const instantanea = await conBanderaDeRedaccion(env, componerInstantanea(registro, lector));

  await env.DB.prepare(
    `INSERT INTO dispositivo (id, persona_id, plataforma, ultima_sincronizacion)
     VALUES (?, ?, ?, datetime('now'))
     ON CONFLICT(id) DO UPDATE SET ultima_sincronizacion = excluded.ultima_sincronizacion`,
  )
    .bind(
      peticion.headers.get('X-Dispositivo') || `${lector.id}:desconocido`,
      lector.id,
      peticion.headers.get('X-Plataforma') || 'web',
    )
    .run();

  return json(instantanea);
}

/**
 * Un lote de cambios escrito como lo escribe siempre este Worker: cada uno por
 * `aplicarCambio`, los estados derivados después y, a quien le afecte, su aviso.
 * Lo usan la cola del teléfono y lo que se apunta desde Claude, para que las dos
 * puertas no puedan escribir de dos maneras.
 */
async function aplicarLote(env, ctx, lector, cambios) {
  const resultados = [];
  const aplicados = [];
  for (const cambio of cambios) {
    try {
      const resultado = await aplicarCambio(env.DB, lector, cambio);
      resultados.push({ id: cambio.id, tipo: cambio.tipo, ...resultado });
      if (resultado.aplicado) aplicados.push({ ...cambio, novedad: resultado.novedad !== false });
    } catch (error) {
      resultados.push({ id: cambio.id, tipo: cambio.tipo, aplicado: false, motivo: String(error.message || error) });
    }
  }

  await derivarEstados(env.DB);

  // Se devuelve el registro recién releído: el dispositivo se queda siempre con
  // lo que le corresponde ver, incluido lo que acaba de dejar de corresponderle
  // por haber pasado a ser destinatario de algo.
  const registro = await leerRegistro(env.DB);

  // Y a quien le afecte, se le hace sonar el teléfono. Va detrás de la respuesta
  // y no dentro de ella: quien acaba de guardar algo no tiene por qué esperar a
  // que APNs conteste, y un aviso que no sale no puede tumbar una escritura que
  // ya está hecha. Por eso `empujar` no lanza nunca.
  if (aplicados.length) {
    const empuje = empujar(env, registro, lector, aplicados).catch(() => ({ enviados: 0 }));
    if (ctx?.waitUntil) ctx.waitUntil(empuje);
  }

  return { resultados, registro };
}

async function recibirCambios(peticion, env, ctx) {
  const lector = await lectorAutenticado(peticion, env);
  const { cambios = [] } = await peticion.json();
  const { resultados, registro } = await aplicarLote(env, ctx, lector, cambios);
  return json({ resultados, instantanea: await conBanderaDeRedaccion(env, componerInstantanea(registro, lector)) });
}

// ------------------------------------------------------- Avisos remotos --

/** Un token de APNs son 32 octetos en hexadecimal; se admite algo más de largo
 *  porque Apple se ha reservado poder alargarlo. Lo que no se admite es
 *  cualquier cosa: esto acaba en una URL hacia Apple. */
const TOKEN_DE_AVISOS = /^[0-9a-fA-F]{64,200}$/;

/** Qué aparato es este. Sin cabecera no hay fila propia, y entonces el token se
 *  guarda en la del titular, que es donde estaba antes de que hubiera avisos. */
const aparatoDe = (peticion, lector) => peticion.headers.get('X-Dispositivo') || `${lector.id}:desconocido`;

/**
 * El teléfono dice por dónde se le alcanza.
 *
 * Se llama al encender el interruptor de Ajustes y en cada arranque con él
 * puesto: APNs cambia el token cuando le parece —al restaurar una copia, al
 * reinstalar— y el único que se entera es el propio aparato.
 */
async function darDeAltaLosAvisos(peticion, env) {
  const lector = await lectorAutenticado(peticion, env);
  const { token = '', plataforma = 'ios', avisos = null } = await peticion.json();
  if (!TOKEN_DE_AVISOS.test(token)) return json({ error: 'token de avisos no válido' }, 400);
  // Con cuánta antelación quiere este aparato que se le avise de cada plugin.
  // Es del aparato y viaja con el token, no por la cola: el cron de las
  // mañanas lo lee para componer «Mañana: …» (`recordatorios.js`).
  const antelaciones = avisos && typeof avisos === 'object'
    ? JSON.stringify(Object.fromEntries(Object.entries(avisos)
      .filter(([clave, valor]) => /^[a-z]+$/.test(clave) && /^[a-z]+$/.test(String(valor)))
      .slice(0, 12)))
    : null;

  const aparato = aparatoDe(peticion, lector);

  // El mismo token no puede estar en dos filas. Un teléfono que cambia de manos
  // —o dos cuentas en el mismo aparato— dejaría a la anterior recibiendo los
  // avisos de la nueva, que es exactamente lo que este sistema existe para no
  // hacer.
  await env.DB
    .prepare('UPDATE dispositivo SET token_push = NULL, token_push_desde = NULL WHERE token_push = ? AND id <> ?')
    .bind(token, aparato)
    .run();

  await env.DB
    .prepare(
      `INSERT INTO dispositivo (id, persona_id, plataforma, token_push, token_push_desde, avisos, ultima_sincronizacion)
       VALUES (?, ?, ?, ?, datetime('now'), ?, datetime('now'))
       ON CONFLICT(id) DO UPDATE SET
         persona_id = excluded.persona_id,
         plataforma = excluded.plataforma,
         token_push = excluded.token_push,
         token_push_desde = excluded.token_push_desde,
         avisos = excluded.avisos`,
    )
    .bind(aparato, lector.id, plataforma, token, antelaciones)
    .run();

  return json({ alta: true, empuja: hayApnsConfigurado(env) });
}

/** Se apaga el interruptor: el aparato deja de ser alcanzable, y el token se
 *  borra en lugar de marcarse, que es lo mismo y no guarda de más. */
async function darDeBajaLosAvisos(peticion, env) {
  const lector = await lectorAutenticado(peticion, env);
  await env.DB
    .prepare('UPDATE dispositivo SET token_push = NULL, token_push_desde = NULL WHERE id = ? AND persona_id = ?')
    .bind(aparatoDe(peticion, lector), lector.id)
    .run();
  return json({ baja: true });
}

async function conflictosPendientes(peticion, env) {
  await administradorAutenticado(peticion, env);
  const { results } = await env.DB.prepare(
    'SELECT * FROM conflicto WHERE revisado = 0 ORDER BY detectado_en DESC',
  ).all();
  return json({ conflictos: results || [] });
}

/**
 * Registro completo para el generador del plan semanal.
 *
 * El generador es un **lector de servidor de confianza**, no el dispositivo de
 * un miembro: que lea la fuente entera y filtre por destinatario es correcto y
 * seguro, porque el filtrado ocurre en un entorno controlado antes de que nada
 * salga hacia WhatsApp (specs/plan-semanal.md §9).
 */
async function registroCompleto(peticion, env) {
  if (!env.TOKEN_SERVICIO || !coincideEnTiempoConstante(credencial(peticion), env.TOKEN_SERVICIO)) {
    return json({ error: 'no autorizado' }, 401);
  }
  const registro = await leerRegistro(env.DB);
  return json(registro);
}

// ----------------------------------------------------- Calendario de viajes --

/**
 * Sincroniza el calendario de viajes a petición, para el botón «sincronizar
 * ahora» de Ajustes. Se autentica con el mismo token de servicio que el
 * registro: la descarga del feed la hace el servidor, nunca el dispositivo
 * (`specs/calendario-viajes.md` §5.1), y esta ruta solo la dispara.
 *
 * El cron diario del propio Worker cubre la sincronización automática; esto es
 * el atajo para no esperar al ciclo cuando se acaba de tocar algo en Google.
 */
async function sincronizarViajesManual(peticion, env) {
  if (!env.TOKEN_SERVICIO || !coincideEnTiempoConstante(credencial(peticion), env.TOKEN_SERVICIO)) {
    return json({ error: 'no autorizado' }, 401);
  }
  const resumen = await sincronizarViajes(env, { ahora: new Date().toISOString() });
  return json(resumen);
}

/**
 * Lo mismo, pero desde Ajustes: aquí manda una persona con sesión, no el token
 * del sistema. Por eso se exige rol de administrador —cambiar la agenda de la
 * casa no es cosa de cualquiera— en lugar del token de servicio, que el
 * dispositivo no tiene ni debe tener.
 */
async function refrescarViajes(peticion, env) {
  await administradorAutenticado(peticion, env);
  const resumen = await sincronizarViajes(env, { ahora: new Date().toISOString() });
  return json(resumen);
}

/**
 * El enlace de Flighty de una persona, pegado desde la hoja de Viajes.
 *
 * Una fila de `calendario_externo` por persona —`cal-<persona>`— con el enlace
 * dentro (`specs/propuesta-plugins-hojas.html`, D1). Va por su ruta y no por la
 * cola de cambios a propósito: el enlace es una credencial —quien lo tiene lee
 * el calendario— y por la cola pasaría por IndexedDB y por la instantánea de
 * ida y vuelta. Aquí entra, se guarda y no vuelve a salir: la instantánea solo
 * dice si lo hay.
 *
 * Cada uno pega el suyo; quien administra puede pegar el de otro de casa. Y se
 * lee en el acto, para que el vuelo aparezca sin esperar al cron de mañana.
 */
async function pegarEnlaceDeViajes(peticion, env) {
  const lector = await lectorAutenticado(peticion, env);
  const { url = '', persona_id: pedido } = await peticion.json().catch(() => ({}));
  const personaId = pedido || lector.id;
  if (personaId !== lector.id && lector.rol !== 'administrador') {
    throw new SinPermiso('el enlace de otra persona solo lo pone quien administra');
  }
  const enlace = String(url).trim();
  if (!/^(https?|webcal):\/\/\S+$/i.test(enlace) || enlace.length > 2000) {
    return json({ error: 'eso no parece un enlace de calendario' }, 400);
  }
  const persona = await personaPorId(env.DB, personaId);
  if (!persona || !persona.activa) return json({ error: 'esa persona no está' }, 404);

  // `webcal://` es `https://` con otro nombre, y `fetch` no lo entiende.
  const guardable = enlace.replace(/^webcal:\/\//i, 'https://');
  await env.DB
    .prepare(
      `INSERT INTO calendario_externo (id, nombre, identificador_fuente, tipo_evento_id, persona_id, url_feed)
       VALUES (?, ?, '', 'viaje', ?, ?)
       ON CONFLICT(id) DO UPDATE SET url_feed = excluded.url_feed, persona_id = excluded.persona_id`,
    )
    .bind(`cal-${personaId}`, `Viajes de ${persona.nombre}`, personaId, guardable)
    .run();

  const resumen = await sincronizarViajes(env, { ahora: new Date().toISOString() });
  return json({ alta: true, calendario: `cal-${personaId}`, resumen });
}

/**
 * Quitar el enlace de una persona. Sus vuelos se retiran con él —se marcan
 * inactivos, nada se borra—: un calendario sin enlace ya no puede decir que
 * siguen en pie.
 */
async function quitarEnlaceDeViajes(peticion, env) {
  const lector = await lectorAutenticado(peticion, env);
  const { persona_id: pedido } = await peticion.json().catch(() => ({}));
  const personaId = pedido || lector.id;
  if (personaId !== lector.id && lector.rol !== 'administrador') {
    throw new SinPermiso('el enlace de otra persona solo lo quita quien administra');
  }
  const ahora = new Date().toISOString();
  await env.DB.batch([
    env.DB.prepare('UPDATE calendario_externo SET url_feed = NULL WHERE id = ?').bind(`cal-${personaId}`),
    env.DB.prepare('UPDATE evento SET activo = 0, actualizado_en = ? WHERE calendario_id = ? AND activo = 1')
      .bind(ahora, `cal-${personaId}`),
  ]);
  return json({ baja: true });
}

/**
 * El día del santo de un nombre, contestado por un modelo.
 *
 * Es el octavo caso, y como el emoji de un sitio no es un encargo: no hay hueco
 * en Ajustes para reescribir lo que se le pide. La ficha lo llama desde el
 * destello junto al campo del santo, y lo que vuelve se enseña antes de
 * guardarse: quien lo pide lo mira y lo corrige, porque el modelo puede
 * equivocarse y esto sale en la agenda de toda la casa.
 */
async function buscarElSanto(peticion, env) {
  const lector = await lectorAutenticado(peticion, env);
  if (!(await cabeUnaMas(env.DB, lector.id))) {
    throw new Rechazo('demasiadas consultas seguidas; prueba dentro de un minuto');
  }

  const { nombre = '' } = await peticion.json().catch(() => ({}));
  const material = componerMaterialDeSanto(nombre);
  if (!material.lineas.length) return json({ error: 'falta el nombre' }, 400);

  const configuracion = await leerConfiguracion(env.DB);
  const resultado = await redactar({
    configuracion, material, instruccion: INSTRUCCION_SANTO_POR_DEFECTO, tarea: 'santo', tope: 40,
  });

  const santo = interpretarSanto(resultado.texto);
  if (!resultado.texto) {
    return json(
      {
        santo: null,
        motivo: resultado.motivo || 'ningún modelo ha contestado',
        intentos: lector.rol === 'administrador' ? resultado.intentos : undefined,
      },
      503,
    );
  }
  return json({ santo, modelo: resultado.modelo, dicho: resultado.texto });
}

// ------------------------------------------------------- Redacción con IA --

/**
 * El dispositivo necesita saber si el botón de contar el día tiene algo detrás.
 * Va la bandera, nunca la clave: la instantánea la recibe todo el mundo.
 */
async function conBanderaDeRedaccion(env, instantanea) {
  const { clave } = await leerConfiguracion(env.DB);
  return { ...instantanea, redaccion: { disponible: Boolean(clave) } };
}

/**
 * Un día suelto o un tramo de días, según lo que traiga el cuerpo. Es la misma
 * petición porque para quien la hace es el mismo gesto: contar lo que está
 * mirando, sea un día, una semana o lo que viene.
 */
/** Qué día es hoy en casa, para que la redacción sepa si cuenta el futuro. */
const hoyEnCasa = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Madrid' }).format(new Date());

function materialDe(instantanea, { fecha, eventos = [], desde, hasta, dias }) {
  const hoy = hoyEnCasa();
  if (desde) return componerMaterialDePeriodo(instantanea, { desde, hasta: hasta || desde, dias, hoy });
  return componerMaterial(instantanea, fecha, eventos, { hoy });
}

/**
 * El día de hoy, contado por un modelo.
 *
 * El cliente manda una fecha y los identificadores de lo que está viendo; el
 * texto que llega al modelo se compone aquí, a partir de la instantánea
 * filtrada de quien pide, de modo que ni se le puede inyectar nada ni puede
 * salir por ahí un evento que esa persona no ve.
 */
async function contarElDia(peticion, env) {
  const lector = await lectorAutenticado(peticion, env);
  if (!(await cabeUnaMas(env.DB, lector.id))) {
    throw new Rechazo('demasiadas redacciones seguidas; prueba dentro de un minuto');
  }

  const cuerpo = await peticion.json().catch(() => ({}));
  if (!cuerpo.fecha && !cuerpo.desde) return json({ error: 'falta la fecha' }, 400);

  const configuracion = await leerConfiguracion(env.DB);
  const registro = await leerRegistro(env.DB);
  const material = materialDe(componerInstantanea(registro, lector), cuerpo);

  // Un identificador que el servidor no sabe resolver es un fallo suyo, no de
  // quien pide: significa que el dispositivo compone algo que aquí no se
  // reconoce, y el modelo cuenta entonces una semana incompleta sin que nadie
  // se entere. Ya pasó una vez con los cumpleaños derivados.
  if (material.omitidos?.length) {
    console.warn('redacción con eventos sin resolver', JSON.stringify(material.omitidos));
  }

  const resultado = await redactar({ configuracion, material });

  if (!resultado.texto) {
    // El motivo se cuenta entero solo a quien puede arreglarlo. Al resto le
    // basta con saber que no ha podido ser: su aplicación comparte tal cual.
    console.warn('redacción fallida', JSON.stringify(resultado.intentos));
    return json(
      {
        texto: null,
        motivo: resultado.motivo || 'ningún modelo ha contestado',
        intentos: lector.rol === 'administrador' ? resultado.intentos : undefined,
      },
      503,
    );
  }

  return json({
    texto: resultado.texto,
    modelo: resultado.modelo,
    omitidos: material.omitidos?.length || 0,
  });
}

/**
 * Una tanda de regalos propuestos para una persona.
 *
 * Son cinco de una vez, y no una, porque lo caro de esta llamada es contarle al
 * modelo quién es la persona: eso se manda igual para una que para cinco, así
 * que pasar de una propuesta a otra en el teléfono no cuesta nada. Pedir otra
 * tanda sí es otra llamada, y lleva las ya propuestas para no repetirlas.
 *
 * El cliente manda a quién, la pista que quien apunta llevara escrita y los
 * títulos que ya ha visto. Lo que se le cuenta al modelo lo compone el Worker
 * con la instantánea filtrada de quien pide: sus atributos, lo que ha pedido,
 * las ideas que ya hay y lo que recibió otros años. Una idea reservada para
 * alguien no puede asomar por aquí, porque aquí no se lee el registro entero.
 *
 * Comparte el freno con la redacción del día: es la misma cuenta de pago y el
 * mismo bucle en la consola el que la gastaría.
 */
async function sugerirUnRegalo(peticion, env) {
  const lector = await lectorAutenticado(peticion, env);
  if (!(await cabeUnaMas(env.DB, lector.id))) {
    throw new Rechazo('demasiadas propuestas seguidas; prueba dentro de un minuto');
  }

  const {
    persona_id: personaId, pista = '', descartadas = [],
  } = await peticion.json().catch(() => ({}));
  if (!personaId) return json({ error: 'falta la persona' }, 400);

  const configuracion = await leerConfiguracion(env.DB);
  const registro = await leerRegistro(env.DB);
  const material = componerMaterialDeRegalo(componerInstantanea(registro, lector), {
    personaId, pista, descartadas,
  });

  if (!material.lineas.length) return json({ error: 'esa persona no está' }, 404);

  // Cinco propuestas no caben en el tope de dos frases con el que se cuenta un
  // día: con él, la quinta llega cortada a la mitad.
  const resultado = await redactar({
    configuracion, material, instruccion: configuracion.regalo, tarea: 'regalo', tope: 700,
  });

  const propuestas = interpretarPropuestas(resultado.texto);

  if (!propuestas.length) {
    console.warn('sugerencia fallida', JSON.stringify(resultado.intentos));
    return json(
      {
        propuestas: [],
        motivo: resultado.motivo || 'ningún modelo ha contestado',
        intentos: lector.rol === 'administrador' ? resultado.intentos : undefined,
      },
      503,
    );
  }

  return json({ propuestas, modelo: resultado.modelo });
}

/**
 * Cinco felicitaciones para quien cumple, que se copian y se pegan en WhatsApp.
 *
 * Va por el mismo camino que la sugerencia de regalo —el mismo freno por minuto y
 * la misma cadena de modelos—, y se diferencia en el material: lo compone
 * `componerMaterialDeFelicitacion` con lo que quien cumple ya sabe de sí mismo, de
 * modo que por aquí no puede salir hacia el modelo un regalo pendiente.
 */
async function felicitarUnCumple(peticion, env) {
  const lector = await lectorAutenticado(peticion, env);
  if (!(await cabeUnaMas(env.DB, lector.id))) {
    throw new Rechazo('demasiadas felicitaciones seguidas; prueba dentro de un minuto');
  }

  const { persona_id: personaId, descartadas = [] } = await peticion.json().catch(() => ({}));
  if (!personaId) return json({ error: 'falta la persona' }, 400);

  const configuracion = await leerConfiguracion(env.DB);
  const registro = await leerRegistro(env.DB);
  const material = componerMaterialDeFelicitacion(componerInstantanea(registro, lector), {
    personaId, descartadas,
  });

  if (!material.lineas.length) return json({ error: 'esa persona no está' }, 404);

  const resultado = await redactar({
    configuracion, material, instruccion: configuracion.felicitacion, tarea: 'felicitacion', tope: 700,
  });

  const felicitaciones = interpretarFelicitaciones(resultado.texto);

  if (!felicitaciones.length) {
    console.warn('felicitación fallida', JSON.stringify(resultado.intentos));
    return json(
      {
        felicitaciones: [],
        motivo: resultado.motivo || 'ningún modelo ha contestado',
        intentos: lector.rol === 'administrador' ? resultado.intentos : undefined,
      },
      503,
    );
  }

  return json({ felicitaciones, modelo: resultado.modelo });
}

/**
 * Cinco cosas que apuntar en un sitio, de la clase que se pida.
 *
 * El cuarto encargo, y el que menos maquinaria estrena: mismo freno por minuto,
 * misma cadena de modelos y el mismo formato de respuesta que la sugerencia de
 * regalo. Lo único suyo es el material, que lo compone `componerMaterialDeApunte`
 * con el sitio, la clase y **lo que ya hay apuntado ahí**.
 *
 * Como todo Sitios, es de la casa: quien no vive en ella no recibe los sitios en
 * su instantánea, así que aquí no encontraría ninguno que pedir.
 */
async function apuntarEnUnSitio(peticion, env) {
  const lector = await lectorAutenticado(peticion, env);
  if (!(await cabeUnaMas(env.DB, lector.id))) {
    throw new Rechazo('demasiadas propuestas seguidas; prueba dentro de un minuto');
  }

  const { lugar_id: lugarId, clase = 'saber', descartadas = [] } = await peticion.json().catch(() => ({}));
  if (!lugarId) return json({ error: 'falta el sitio' }, 400);

  const configuracion = await leerConfiguracion(env.DB);
  const registro = await leerRegistro(env.DB);
  const material = componerMaterialDeApunte(componerInstantanea(registro, lector), {
    lugarId, clase, descartadas,
  });

  if (!material.lineas.length) return json({ error: 'ese sitio no está' }, 404);

  const resultado = await redactar({
    configuracion, material, instruccion: configuracion.apunte, tarea: 'apunte', tope: 700,
  });

  const propuestas = interpretarPropuestas(resultado.texto);

  if (!propuestas.length) {
    console.warn('apuntes fallidos', JSON.stringify(resultado.intentos));
    return json(
      {
        propuestas: [],
        motivo: resultado.motivo || 'ningún modelo ha contestado',
        intentos: lector.rol === 'administrador' ? resultado.intentos : undefined,
      },
      503,
    );
  }

  return json({ propuestas, modelo: resultado.modelo });
}

/**
 * Cenas para una noche —cinco propuestas— o una para cada noche vacía de una
 * semana, que es el séptimo encargo (`specs/propuesta-cenas.html`, C1 y E1).
 *
 * Viajan las noches, lo que hay en casa si se ha escrito y lo ya propuesto; lo
 * demás —lo cenado, el recetario, la dieta, quién no está— lo reúne el Worker
 * de la instantánea filtrada de quien pide, que fuera de casa no trae nada.
 */
async function proponerCenas(peticion, env) {
  const lector = await lectorAutenticado(peticion, env);
  if (!(await cabeUnaMas(env.DB, lector.id))) {
    throw new Rechazo('demasiadas propuestas seguidas; prueba dentro de un minuto');
  }

  const { fechas = [], hay = '', descartadas = [] } = await peticion.json().catch(() => ({}));
  if (!Array.isArray(fechas) || !fechas.length) return json({ error: 'faltan las noches' }, 400);

  const configuracion = await leerConfiguracion(env.DB);
  const registro = await leerRegistro(env.DB);
  const material = componerMaterialDeCena(componerInstantanea(registro, lector), {
    fechas, hay, descartadas: Array.isArray(descartadas) ? descartadas : [], hoy: hoyEnCasa(),
  });

  if (!material.lineas.length) return json({ error: 'las cenas son de quien vive en casa' }, 403);

  const resultado = await redactar({
    configuracion, material, instruccion: configuracion.cena, tarea: 'cena', tope: 900,
  });

  const propuestas = interpretarCenas(resultado.texto, material.cuantas);

  // Rellenar la semana es una por noche y en orden: si falta alguna, el orden
  // ya no dice a qué noche va cada una, y es mejor no apuntar nada.
  const incompleta = material.noches > 1 && propuestas.length < material.cuantas;
  if (!propuestas.length || incompleta) {
    console.warn('cenas fallidas', JSON.stringify(resultado.intentos));
    return json(
      {
        propuestas: [],
        motivo: incompleta
          ? 'la IA no ha contestado con una cena para cada noche; prueba otra vez'
          : resultado.motivo || 'la IA no ha contestado con platos; prueba otra vez',
        intentos: lector.rol === 'administrador' ? resultado.intentos : undefined,
      },
      503,
    );
  }

  return json({ propuestas, modelo: resultado.modelo });
}

/**
 * Sube un adjunto a una idea o un regalo. Llega en JSON, con los bytes en
 * base64 y ya reducidos en el teléfono (`api/src/adjuntos.js`). Solo se adjunta
 * a lo que quien sube ve, y la respuesta es la ficha, sin los bytes, que es lo
 * que la instantánea traerá en la siguiente sincronización.
 */
async function subirAdjunto(peticion, env) {
  const lector = await lectorAutenticado(peticion, env);
  const cuerpo = await peticion.json().catch(() => null);
  if (!cuerpo) return json({ error: 'falta el adjunto' }, 400);

  // Una subida repetida: ya está, y se contesta lo mismo que la primera vez.
  const id = idDelTelefono(cuerpo);
  if (id) {
    const ya = await env.DB.prepare(`SELECT ${FICHA} FROM adjunto WHERE id = ?`).bind(id).first();
    if (ya && ya.autor_id !== lector.id) throw new Rechazo('ese adjunto ya existe');
    if (ya) return json({ adjunto: { ...ya, activo: Boolean(ya.activo) } });
  }

  const registro = await leerRegistro(env.DB);
  const visibles = componerInstantanea(registro, lector);
  const yaHay = (registro.adjuntos || [])
    .filter((a) => a.objeto_tipo === cuerpo.objeto_tipo && a.objeto_id === cuerpo.objeto_id).length;
  const fila = prepararAdjunto(cuerpo, lector, visibles, {
    id: id || crypto.randomUUID(), ahora: new Date().toISOString(), yaHay,
  });
  await env.DB
    .prepare(`INSERT INTO adjunto (id, objeto_tipo, objeto_id, nombre, tipo_mime, tamano, ancho, alto,
      datos, miniatura, autor_id, activo, creado_en, actualizado_en)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
    .bind(
      fila.id, fila.objeto_tipo, fila.objeto_id, fila.nombre, fila.tipo_mime, fila.tamano, fila.ancho, fila.alto,
      fila.datos, fila.miniatura, fila.autor_id, fila.activo, fila.creado_en, fila.actualizado_en,
    )
    .run();
  const { datos, miniatura, ...ficha } = fila;
  return json({ adjunto: { ...ficha, activo: true } });
}

/**
 * Los bytes de un adjunto, o de su miniatura con `&miniatura=1`. Se comprueba
 * contra la instantánea de quien lo pide: un identificador conocido no basta
 * para ver la foto de una idea que no se ve.
 */
async function descargarAdjunto(peticion, env) {
  const lector = await lectorAutenticado(peticion, env);
  const url = new URL(peticion.url);
  const id = url.searchParams.get('id') || '';
  const miniatura = url.searchParams.get('miniatura') === '1';

  const registro = await leerRegistro(env.DB);
  const visibles = componerInstantanea(registro, lector);
  if (!(visibles.adjuntos || []).some((a) => a.id === id)) return json({ error: 'no encontrado' }, 404);

  const fila = await env.DB
    .prepare('SELECT tipo_mime, datos, miniatura FROM adjunto WHERE id = ? AND activo = 1')
    .bind(id)
    .first();
  if (!fila) return json({ error: 'no encontrado' }, 404);
  const usarMiniatura = miniatura && fila.miniatura;
  return new Response(bytesDe(usarMiniatura ? fila.miniatura : fila.datos), {
    headers: {
      'Content-Type': usarMiniatura ? 'image/jpeg' : fila.tipo_mime,
      // Un adjunto no cambia nunca: lo que cambia es que se quite.
      'Cache-Control': 'private, max-age=31536000, immutable',
    },
  });
}

/**
 * Los ingredientes y los pasos de una receta del recetario
 * (specs/propuesta-recurrentes-y-recetas.html, C1).
 *
 * Solo para quien vive en casa, y solo de una receta que su instantánea ya
 * trae, o de la que se está escribiendo en el formulario, que viaja entera en
 * `borrador` porque aún no está guardada
 * (specs/propuesta-receta-en-un-plato.html, C2). Devuelve lo escrito y no lo guarda: lo guarda el teléfono por la cola
 * de siempre, como guarda una cena elegida, para que una receta pedida dos
 * veces a la vez no pise nada.
 */
async function escribirReceta(peticion, env, ctx) {
  const lector = await lectorAutenticado(peticion, env);
  const cuerpo = await peticion.json().catch(() => ({}));
  return conEncargo({
    db: env.DB, id: cuerpo?.encargo, personaId: lector.id, ctx, trabajo: () => redactarReceta(cuerpo || {}, lector, env),
  });
}

async function redactarReceta({ receta_id: recetaId = '', borrador = null }, lector, env) {
  if (!(await cabeUnaMas(env.DB, lector.id))) {
    throw new Rechazo('demasiadas propuestas seguidas; prueba dentro de un minuto');
  }
  if (borrador && !String(borrador.nombre || '').trim()) return json({ error: 'falta el nombre del plato' }, 400);
  if (!recetaId && !borrador) return json({ error: 'falta la receta' }, 400);

  const conversa = borrador?.conversa === true;
  const registro = await leerRegistro(env.DB);
  const instantanea = componerInstantanea(registro, lector);
  const material = borrador
    ? componerMaterialDeBorrador(instantanea, borrador)
    : componerMaterialDeReceta(instantanea, String(recetaId));
  if (!material.lineas.length) {
    return json({ error: borrador ? 'no se puede con esta cuenta' : 'esa receta no está en tu recetario' }, 403);
  }

  const configuracion = await leerConfiguracion(env.DB);
  const resultado = await redactar({
    configuracion,
    material,
    instruccion: conversa ? INSTRUCCION_CONVERSA_POR_DEFECTO : borrador ? INSTRUCCION_BORRADOR_POR_DEFECTO : INSTRUCCION_RECETA_POR_DEFECTO,
    tarea: borrador ? 'borrador' : 'receta',
    tope: conversa ? 5000 : borrador ? 4000 : 1200,
  });
  // A medias no vale: sustituiría a una entera y se llevaría los últimos pasos.
  const receta = (conversa ? interpretarConversa : interpretarReceta)(resultado.cortado ? '' : resultado.texto);
  if (receta.pregunta) return json({ pregunta: receta.pregunta, opciones: receta.opciones, modelo: resultado.modelo });
  if (!receta.ingredientes.length) {
    console.warn('receta fallida', JSON.stringify(resultado.intentos));
    return json(
      {
        ...receta,
        motivo: resultado.motivo || 'la IA no ha contestado con una receta; prueba otra vez',
        intentos: lector.rol === 'administrador' ? resultado.intentos : undefined,
      },
      503,
    );
  }
  return json({ ...receta, modelo: resultado.modelo });
}

/**
 * Los ingredientes con cantidades de los platos de una comida con invitados
 * (`specs/compra-y-comidas-con-invitados.md` §5).
 *
 * Solo para quien vive en casa y ve ese evento, porque los platos salen de su
 * instantánea. Propone y no guarda: lo aceptado en el repaso lo guarda el
 * teléfono por la cola de siempre.
 */
async function proponerIngredientes(peticion, env, ctx) {
  const lector = await lectorAutenticado(peticion, env);
  const cuerpo = await peticion.json().catch(() => ({}));
  return conEncargo({
    db: env.DB, id: cuerpo?.encargo, personaId: lector.id, ctx, trabajo: () => calcularIngredientes(cuerpo || {}, lector, env),
  });
}

async function calcularIngredientes({ evento_id: eventoId = '', platos: pedidos = [], tal_cual: talCual = false }, lector, env) {
  if (!(await cabeUnaMas(env.DB, lector.id))) {
    throw new Rechazo('demasiadas propuestas seguidas; prueba dentro de un minuto');
  }
  if (!eventoId || !Array.isArray(pedidos)) return json({ error: 'falta la comida' }, 400);

  const registro = await leerRegistro(env.DB);
  const material = componerMaterialDeIngredientes(
    componerInstantanea(registro, lector), String(eventoId), pedidos.map(String), { talCual: Boolean(talCual) },
  );
  if (!material.platos.length) return json({ error: 'esos platos no están en tu agenda' }, 403);

  const configuracion = await leerConfiguracion(env.DB);
  const resultado = await redactar({
    configuracion, material, instruccion: INSTRUCCION_INGREDIENTES_POR_DEFECTO, tarea: 'ingredientes',
    tope: 400 + material.platos.length * 350,
  });
  const leidos = interpretarIngredientes(resultado.texto);
  const platos = material.platos
    .map((plato, i) => ({ plato_id: plato.id, ingredientes: leidos.get(i + 1) || [] }))
    .filter((plato) => plato.ingredientes.length);
  if (!platos.length) {
    console.warn('ingredientes fallidos', JSON.stringify(resultado.intentos));
    return json(
      {
        platos,
        motivo: resultado.motivo || 'la IA no ha contestado con los ingredientes; prueba otra vez',
        intentos: lector.rol === 'administrador' ? resultado.intentos : undefined,
      },
      503,
    );
  }
  return json({ platos, modelo: resultado.modelo });
}

/**
 * Lo que se ha escrito de una celebración, repartido en notas
 * (`specs/celebraciones.md` §5). Propone y no guarda: las guarda el teléfono
 * después de que alguien las revise. Solo para quien tiene el cuaderno.
 */
async function repartirCelebracion(peticion, env) {
  const lector = await lectorAutenticado(peticion, env);
  if (!llevaCelebraciones(lector)) return json({ error: 'no se puede con esta cuenta' }, 403);
  const { nombre = '', anio = null, texto = '' } = await peticion.json().catch(() => ({}));
  const material = componerMaterialDeNotas({ nombre: String(nombre).slice(0, 80), anio: Number(anio) || null, texto });
  if (!material.lineas.length) return json({ error: 'falta el texto' }, 400);
  if (String(texto).length > TOPE_DE_CUADERNO) return json({ error: `son ${TOPE_DE_CUADERNO} caracteres como mucho` }, 400);
  if (!(await cabeUnaMas(env.DB, lector.id))) {
    throw new Rechazo('demasiadas propuestas seguidas; prueba dentro de un minuto');
  }

  const resultado = await redactar({
    configuracion: await leerConfiguracion(env.DB), material, instruccion: INSTRUCCION_NOTAS_POR_DEFECTO, tarea: 'notas',
    tope: Math.min(4000, 500 + String(texto).length),
  });
  const notas = interpretarNotas(resultado.texto);
  if (!notas.length) {
    // Los intentos y no el texto: lo escrito es de dos personas y no va a los registros.
    console.warn('reparto fallido', JSON.stringify(resultado.intentos.map(({ texto: _texto, ...resto }) => resto)));
    return json(
      {
        notas,
        motivo: resultado.motivo || 'la IA no ha contestado con las notas; prueba otra vez',
        intentos: resultado.intentos,
      },
      503,
    );
  }
  return json({ notas, modelo: resultado.modelo });
}

/**
 * Cinco emojis para un sitio, a partir de lo que se lleva escrito en su
 * nombre.
 *
 * No es uno de los seis encargos —no tiene instrucción propia en
 * `configuracion`—, pero comparte freno y cadena de modelos con todos ellos. Y
 * a menudo no hay sitio todavía: se pide desde el formulario de «Un sitio
 * nuevo», antes de que exista un `lugar_id` contra el que comprobar nada.
 */
async function sugerirEmojiDeSitio(peticion, env) {
  const lector = await lectorAutenticado(peticion, env);
  if (!(await cabeUnaMas(env.DB, lector.id))) {
    throw new Rechazo('demasiadas propuestas seguidas; prueba dentro de un minuto');
  }

  const { nombre = '', descartados = [] } = await peticion.json().catch(() => ({}));
  const material = componerMaterialDeEmoji(nombre, descartados);
  if (!material.lineas.length) return json({ error: 'falta el nombre' }, 400);

  const configuracion = await leerConfiguracion(env.DB);
  const resultado = await redactar({
    configuracion, material, instruccion: INSTRUCCION_EMOJI_POR_DEFECTO, tarea: 'emoji', tope: 100,
  });

  const emojis = interpretarEmojis(resultado.texto);

  if (!emojis.length) {
    console.warn('emoji fallido', JSON.stringify(resultado.intentos));
    return json(
      {
        emojis: [],
        motivo: resultado.motivo || 'ningún modelo ha contestado',
        intentos: lector.rol === 'administrador' ? resultado.intentos : undefined,
      },
      503,
    );
  }

  return json({ emojis, modelo: resultado.modelo });
}

/**
 * Las cinco frases con las que abre la pantalla de Hoy.
 *
 * El quinto encargo, y el único que no nace de un toque: la pide la pantalla al
 * abrirse el primer día. Por eso es también el único que **contesta 200 con la
 * lista vacía** en vez de 503 cuando algo falla —no hay clave puesta, ningún
 * modelo responde, el freno por minuto salta—. Un error aquí no tiene a quién
 * dárselo: nadie ha pedido nada, así que la línea sencillamente no aparece y la
 * pantalla queda como estaba.
 *
 * Cinco de golpe y no una: cuestan lo mismo —lo que se paga es el encargo y el
 * material— y el teléfono las va enseñando de una en una sin volver a preguntar,
 * de modo que tocar la frase contesta en el acto. `descartadas` son las que ya se
 * han enseñado hoy, y viajan al pedir la segunda tanda.
 *
 * El tema se sortea aquí y no en el teléfono para que salga de lo que la casa
 * usa de verdad, que es un dato del registro y no del dispositivo.
 */
async function escribirLaChispa(peticion, env) {
  const lector = await lectorAutenticado(peticion, env);
  const {
    fecha, eventos = [], proximos = [], descartadas = [],
  } = await peticion.json().catch(() => ({}));
  if (!fecha) return json({ error: 'falta la fecha' }, 400);

  const configuracion = await leerConfiguracion(env.DB);
  if (!configuracion.clave) return json({ frases: [] });
  if (!(await cabeUnaMas(env.DB, lector.id))) return json({ frases: [] });

  const instantanea = componerInstantanea(await leerRegistro(env.DB), lector);
  const temas = temasDeLaCasa(instantanea);
  const material = componerMaterialDeChispa(instantanea, {
    fecha,
    eventos,
    proximos,
    descartadas,
    tema: temas.length ? temas[Math.floor(Math.random() * temas.length)] : null,
  });

  if (material.omitidos.length) {
    console.warn('chispa con identificadores sin resolver', JSON.stringify(material.omitidos));
  }

  const resultado = await redactar({
    configuracion, material, instruccion: configuracion.chispa, tarea: 'chispa', tope: 700,
  });

  const frases = interpretarChispas(resultado.texto);
  if (!frases.length) console.warn('chispa fallida', JSON.stringify(resultado.intentos));

  return json({ frases, modelo: frases.length ? resultado.modelo : null });
}

/**
 * Las cinco frases que dice Lío en su bloque de Hoy.
 *
 * Hermana de la frase del día y con sus mismas costumbres: cinco de golpe para
 * que el toque conteste en el acto, y 200 con la lista vacía cuando algo falla,
 * porque tampoco esto lo ha pedido nadie.
 *
 * Solo para quien es de casa: los turnos del perro no salen de la instantánea de
 * quien no lo es, así que el material vendría vacío y la llamada sería un gasto
 * sin destinatario.
 */
async function escribirLoDeLio(peticion, env) {
  const lector = await lectorAutenticado(peticion, env);
  const { fecha, descartadas = [] } = await peticion.json().catch(() => ({}));
  if (!fecha) return json({ error: 'falta la fecha' }, 400);

  const configuracion = await leerConfiguracion(env.DB);
  if (!configuracion.clave) return json({ frases: [] });
  if (!(await cabeUnaMas(env.DB, lector.id))) return json({ frases: [] });

  const instantanea = componerInstantanea(await leerRegistro(env.DB), lector);
  if (!(instantanea.lio_cuadro || []).length) return json({ frases: [] });

  const material = componerMaterialDeLio(instantanea, { fecha });
  if (descartadas.length) {
    material.lineas.push('Ya has dicho estas hoy, di otras distintas:');
    material.lineas.push(...descartadas.slice(0, 30).map((frase) => `  ${String(frase).trim()}`));
  }

  const resultado = await redactar({
    configuracion, material, instruccion: configuracion.lio, tarea: 'lio', tope: 700,
  });

  const frases = interpretarChispas(resultado.texto);
  if (!frases.length) console.warn('voz de Lío fallida', JSON.stringify(resultado.intentos));

  return json({ frases, modelo: frases.length ? resultado.modelo : null });
}

async function leerAjustesDeIa(peticion, env) {
  await administradorAutenticado(peticion, env);
  return json(configuracionPublica(await leerConfiguracion(env.DB)));
}

/** La revisión del mes, a mano: por si acaba de salir uno. */
async function revisarLosModelos(peticion, env) {
  await administradorAutenticado(peticion, env);
  await revisarModelos(env.DB);
  return json(configuracionPublica(await leerConfiguracion(env.DB)));
}

async function guardarAjustesDeIa(peticion, env) {
  const administrador = await administradorAutenticado(peticion, env);
  const {
    clave, instruccion, regalo, felicitacion, apunte, chispa, lio, cena,
  } = await peticion.json().catch(() => ({}));
  const configuracion = await guardarConfiguracion(env.DB, administrador, {
    clave, instruccion, regalo, felicitacion, apunte, chispa, lio, cena,
  });
  return json(configuracionPublica(configuracion));
}

/**
 * Redacta y devuelve la traza entera, haya salido bien o mal: con qué modelo se
 * intentó, qué contestó cada uno y cuánto tardó. Es lo que convierte «no
 * funciona» en algo que se puede mirar.
 */
async function probarLaRedaccion(peticion, env) {
  const administrador = await administradorAutenticado(peticion, env);
  const { fecha, eventos = [] } = await peticion.json().catch(() => ({}));

  const configuracion = await leerConfiguracion(env.DB);
  const registro = await leerRegistro(env.DB);
  const propio = componerMaterial(
    componerInstantanea(registro, administrador),
    fecha || new Date().toISOString().slice(0, 10),
    eventos,
  );

  // Probar tiene que probar aunque el día esté vacío: lo que se comprueba es la
  // clave, el modelo y la instrucción, no que hoy haya algo que contar.
  const material = propio.lineas.length ? propio : MATERIAL_DE_PRUEBA;
  const resultado = await redactar({ configuracion, material });
  // Contar un día solo pasa por uno de los tres: a los demás se les pregunta
  // aparte, que una prueba que no los toca no dice si funcionan.
  const probados = new Set(resultado.intentos.map((i) => i.modelo));
  const otros = configuracion.clave
    ? await Promise.all(Object.values(configuracion.modelos.familias)
      .filter(({ id }) => !probados.has(id))
      .map(({ id }) => probarModelo(configuracion.clave, id)))
    : [];

  return json({
    texto: resultado.texto,
    modelo: resultado.modelo,
    motivo: resultado.motivo || null,
    intentos: [...resultado.intentos, ...otros],
    material: material.lineas,
    omitidos: material.omitidos || [],
  });
}

// ------------------------------------------------------- Claude, por MCP --

/** El enlace tal como se pega en Claude: la dirección de este Worker con la
 *  credencial detrás. Sale del propio `peticion.url` para que valga igual en
 *  `workers.dev` que en un dominio propio. */
async function enlaceParaAjustes(peticion, env, fila) {
  if (!fila) return null;
  return {
    url: `${new URL(peticion.url).origin}/mcp/${await credencialDe(env.SESION_SECRETO, fila)}`,
    creado_en: fila.creado_en,
    usado_en: fila.usado_en || null,
  };
}

/**
 * El enlace propio, para enseñarlo en Ajustes. Se le da solo a su dueño y por su
 * ruta, nunca en la instantánea: es una credencial, y la instantánea pasa por
 * IndexedDB y por la cola de ida y vuelta.
 */
async function leerEnlaceDeClaude(peticion, env) {
  const lector = await lectorAutenticado(peticion, env);
  return json({ enlace: await enlaceParaAjustes(peticion, env, await enlaceVivo(env.DB, lector.id)) });
}

async function crearEnlaceDeClaude(peticion, env) {
  const lector = await lectorAutenticado(peticion, env);
  return json({ enlace: await enlaceParaAjustes(peticion, env, await crearEnlace(env.DB, lector.id)) });
}

async function quitarEnlaceDeClaude(peticion, env) {
  const lector = await lectorAutenticado(peticion, env);
  await quitarEnlace(env.DB, lector.id);
  return json({ baja: true });
}

/** Un evento que quien pide ve y que admite página, con el registro del que sale. */
async function eventoConPagina(peticion, env, eventoId) {
  const lector = await lectorAutenticado(peticion, env);
  if (!esDeLaCasa(lector)) throw new SinPermiso('reservado a los de casa');
  const registro = await leerRegistro(env.DB);
  const evento = componerInstantanea(registro, lector).eventos.find((e) => e.id === eventoId);
  if (!evento) throw new Rechazo('ese evento ya no está');
  if (!admitePagina(evento)) throw new Rechazo('este evento no admite página');
  const responder = async () => json({
    invitados: await invitadosDe(env.DB, { web: env.REDIRECCION_WEB, secreto: env.SESION_SECRETO }, registro, evento),
    hasta: validaHasta(evento),
    pasado: hoyEnCasa() > validaHasta(evento),
  });
  return { lector, registro, evento, responder };
}

/** Los enlaces de un evento (`specs/pagina-para-invitados.md` §3). Por su ruta y
 *  nunca en la instantánea, por lo mismo que el de Claude: son credenciales. */
async function leerEnlacesDeEvento(peticion, env) {
  return (await eventoConPagina(peticion, env, new URL(peticion.url).searchParams.get('evento'))).responder();
}

async function crearEnlaceDeEvento(peticion, env) {
  const { evento_id: eventoId, para } = await peticion.json();
  const { lector, registro, evento, responder } = await eventoConPagina(peticion, env, eventoId);
  if (hoyEnCasa() > validaHasta(evento)) throw new Rechazo('este evento ya pasó');
  await crearEnlaceDeInvitado(env.DB, registro, evento, String(para || ''), lector.id);
  return responder();
}

async function quitarEnlaceDeEvento(peticion, env) {
  const { evento_id: eventoId, para = null } = await peticion.json();
  const { evento, responder } = await eventoConPagina(peticion, env, eventoId);
  await quitarEnlacesDeEvento(env.DB, evento.id, para);
  return responder();
}

/** Lo que abre un invitado, sin cuenta: solo lectura, y siempre lo de ahora.
 *  Con `vista=casa` lo mira quien lo envía, y eso no cuenta como abierto. */
async function verComoInvitado(peticion, env, ctx) {
  const fila = await filaDelInvitado(env.DB, env.SESION_SECRETO, credencial(peticion));
  const registro = await leerRegistro(env.DB);
  const evento = registro.eventos.find((e) => e.id === fila.evento_id);
  const pagina = evento && admitePagina(evento) ? paginaDe(registro, evento, fila.para, hoyEnCasa()) : null;
  if (!pagina) throw new SinCredencial('este enlace ya no vale');
  if (new URL(peticion.url).searchParams.get('vista') !== 'casa') {
    const visita = anotarVisita(env.DB, fila).catch(() => {});
    if (ctx?.waitUntil) ctx.waitUntil(visita);
  }
  const respuesta = json(pagina);
  respuesta.headers.set('Cache-Control', 'no-store');
  return respuesta;
}

/**
 * Claude, por MCP: consultar la agenda y apuntar cosas desde una conversación.
 *
 * La credencial va en el camino —`/mcp/<enlace>`— porque así basta con pegar la
 * dirección en Claude; también se acepta en `Authorization`, para el cliente que
 * prefiera llevarla en una cabecera. Se comprueba en cada petición, y con ella
 * que la persona siga teniendo cuenta: un enlace no sobrevive a una baja.
 *
 * Lo demás es lo de siempre con otra puerta: la instantánea de esa persona para
 * leer y `aplicarLote` para escribir.
 */
async function atenderMcp(peticion, env, ctx) {
  const enCamino = new URL(peticion.url).pathname.replace(/^\/mcp\/?/, '').replace(/\/+$/, '');
  const fila = await filaDelEnlace(env.DB, env.SESION_SECRETO, enCamino || credencial(peticion));
  const lector = await personaPorId(env.DB, fila.persona_id);
  if (!lector || !lector.tiene_cuenta || !lector.activa) {
    throw new SinCredencial('este enlace es de una cuenta que ya no está');
  }

  const uso = anotarUso(env.DB, fila).catch(() => {});
  if (ctx?.waitUntil) ctx.waitUntil(uso);

  const contexto = {
    lector,
    hoy: hoyEnCasa(),
    leer: async () => componerInstantanea(await leerRegistro(env.DB), lector),
    escribir: (cambios) => aplicarLote(env, ctx, lector, cambios),
  };
  return servirMcp(peticion, {
    servidor: SERVIDOR,
    instrucciones: () => instruccionesDe(contexto),
    herramientas: herramientasDe(contexto),
  });
}

const esCaminoDeMcp = (camino) => camino === '/mcp' || camino.startsWith('/mcp/');

// ---------------------------------------------------------------------------

// La resolución va por cuerpo y no por ruta con parámetro porque aquí los
// caminos se comparan enteros. Meter segmentos variables obligaría a reescribir
// el enrutador para una sola ruta.
const RUTAS = [
  ['GET', '/api/salud', async () => json({ estado: 'ok', ahora: new Date().toISOString() })],
  ['POST', '/api/sesion', abrirSesion],
  ['POST', '/api/solicitud', pedirEntrar],
  ['GET', '/api/solicitud', estadoDeLaSolicitud],
  ['DELETE', '/api/solicitud', retirar],
  ['POST', '/api/cuenta/baja', darDeBaja],
  ['GET', '/api/sync', sincronizar],
  ['POST', '/api/cambios', recibirCambios],
  ['POST', '/api/avisos', darDeAltaLosAvisos],
  ['DELETE', '/api/avisos', darDeBajaLosAvisos],
  ['GET', '/api/conflictos', conflictosPendientes],
  ['GET', '/api/solicitudes', bandeja],
  ['POST', '/api/solicitudes/resolver', resolverSolicitud],
  ['GET', '/api/registro', registroCompleto],
  ['POST', '/api/viajes/sincronizar', sincronizarViajesManual],
  ['POST', '/api/viajes/refrescar', refrescarViajes],
  ['POST', '/api/viajes/enlace', pegarEnlaceDeViajes],
  ['DELETE', '/api/viajes/enlace', quitarEnlaceDeViajes],
  ['POST', '/api/persona/santo', buscarElSanto],
  ['POST', '/api/redactar', contarElDia],
  ['POST', '/api/regalo/sugerir', sugerirUnRegalo],
  ['POST', '/api/sitio/apuntar', apuntarEnUnSitio],
  ['POST', '/api/sitio/emoji', sugerirEmojiDeSitio],
  ['POST', '/api/cena/proponer', proponerCenas],
  ['POST', '/api/cena/receta', escribirReceta],
  ['POST', '/api/comida/ingredientes', proponerIngredientes],
  ['POST', '/api/celebracion/repartir', repartirCelebracion],
  ['POST', '/api/adjunto', subirAdjunto],
  ['GET', '/api/adjunto', descargarAdjunto],
  ['POST', '/api/cumple/felicitar', felicitarUnCumple],
  ['GET', '/api/ia', leerAjustesDeIa],
  ['POST', '/api/ia', guardarAjustesDeIa],
  ['POST', '/api/ia/chispa', escribirLaChispa],
  ['POST', '/api/ia/lio', escribirLoDeLio],
  ['POST', '/api/ia/modelos', revisarLosModelos],
  ['POST', '/api/ia/probar', probarLaRedaccion],
  ['GET', '/api/mcp/enlace', leerEnlaceDeClaude],
  ['POST', '/api/mcp/enlace', crearEnlaceDeClaude],
  ['DELETE', '/api/mcp/enlace', quitarEnlaceDeClaude],
  ['GET', '/api/evento/enlaces', leerEnlacesDeEvento],
  ['POST', '/api/evento/enlaces', crearEnlaceDeEvento],
  ['DELETE', '/api/evento/enlaces', quitarEnlaceDeEvento],
  ['GET', '/api/invitado', verComoInvitado],
];

/**
 * Lo único que el cron puede hacer con una excepción: dejarla escrita.
 *
 * `sincronizarViajes` ya anota los fallos que sabe nombrar —una descarga que no
 * llega, un 404—; esto atrapa lo que se le escape por debajo, que si no se
 * perdería entero.
 */
async function anotarFalloDeCron(env, ahora, error) {
  try {
    await env.DB
      .prepare('UPDATE calendario_externo SET ultimo_resultado = ?, ultimo_intento = ? WHERE id = ?')
      .bind(`falló sin llegar a leer: ${String(error?.message || error)}`, ahora, 'cal-viajes')
      .run();
  } catch {
    // Si ni siquiera esto se puede escribir, no queda nada que hacer desde aquí.
  }
}

/** La expresión del segundo cron de `wrangler.toml`, tal cual la escribe. */
const CRON_RECORDATORIOS = '0 7 * * *';

export default {
  // `ctx` llega hasta aquí por los avisos remotos: son lo único que continúa
  // después de haber contestado, y sin `waitUntil` el isolate se apagaría con
  // ellos a medio salir.
  async fetch(peticion, env, ctx) {
    const cors = cabecerasCors(env, peticion);

    if (peticion.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: cors });
    }

    const url = new URL(peticion.url);
    // El punto MCP va por prefijo y con cualquier método: lleva la credencial
    // en el camino, y qué métodos admite lo decide el protocolo, no la tabla.
    const manejador = esCaminoDeMcp(url.pathname)
      ? atenderMcp
      : RUTAS.find(([metodo, camino]) => metodo === peticion.method && camino === url.pathname)?.[2];

    if (!manejador) return json({ error: 'no encontrado' }, 404, cors);

    try {
      const respuesta = await manejador(peticion, env, ctx);
      for (const [clave, valor] of Object.entries(cors)) respuesta.headers.set(clave, valor);
      return respuesta;
    } catch (error) {
      const mensaje = String(error.message || error);
      // Un «no» previsible no es una avería: la sala de espera llena, una
      // solicitud que el otro administrador acaba de resolver o una persona que
      // ya tiene cuenta son respuestas legítimas, y el cliente tiene que poder
      // distinguirlas de un fallo del servidor para saber qué decirle a quien
      // está mirando la pantalla.
      if (error instanceof SinCredencial) return json({ error: mensaje }, 401, cors);
      if (error instanceof SinPermiso) return json({ error: mensaje }, 403, cors);
      if (error instanceof Rechazo) return json({ error: mensaje }, 409, cors);
      return json({ error: mensaje }, 500, cors);
    }
  },

  // El cron del propio Worker sincroniza el calendario de viajes. Es el servidor
  // quien descarga el feed —por el secreto y porque aquí se escribe el registro
  // (`specs/calendario-viajes.md` §5.1)—, y una vez al día basta para una fuente
  // que Google regenera cada varias horas (§5.4).
  //
  // La excepción sigue sin propagarse, porque el cron no tiene a quién
  // contestar, pero **ya no se pierde**: `sincronizarViajes` anota en el propio
  // calendario qué pasó, y Ajustes lo lee de la instantánea. Antes esto era un
  // `.catch(() => …)` con el resultado tirado, de modo que una descarga que
  // llevara semanas fallando no lo decía en ningún sitio: lo único que quedaba
  // era una fecha de «última sincronización» cada vez más vieja que nadie mira.
  //
  // Hay dos crons y se distinguen por su expresión: el de la madrugada
  // sincroniza los viajes, y el de las nueve empuja el aviso previo de cada
  // plugin a cada aparato (`recordatorios.js`).
  async scheduled(controlador, env, ctx) {
    const ahora = new Date().toISOString();
    if (controlador?.cron === CRON_RECORDATORIOS) {
      ctx.waitUntil(empujarRecordatorios(env, { leerRegistro }).catch(() => ({ enviados: 0 })));
      return;
    }
    ctx.waitUntil(
      sincronizarViajes(env, { ahora }).catch(async (error) => {
        await anotarFalloDeCron(env, ahora, error);
        return { estado: 'error' };
      }),
    );
    // Y, la primera madrugada de cada mes, los modelos de la IA (`modelos.js`).
    ctx.waitUntil(
      revisarSiToca(env.DB, { ahora }).catch((error) => {
        console.warn('revisión de modelos fallida', String(error?.message || error));
      }),
    );
  },
};
