/**
 * Lectura y escritura del registro canónico sobre D1.
 *
 * La lectura devuelve el registro entero; el recorte por lector lo hace
 * `filtrado.js` justo antes de responder. Es una separación deliberada: quien
 * lee de la base no decide qué se transmite, y quien decide qué se transmite no
 * habla con la base.
 */

import { contarPendientes } from './portero/solicitudes.js';
import { Rechazo } from './portero/errores.js';
import { esDeLaCasa, llevaCelebraciones, guardarCuadro, leerCuadro } from './lio.js';
import { guardarPlugin, leerPlugins } from './plugins.js';
import { festivosDelRegistro } from './festivos.js';
import { VEREDICTOS, guardarCocina, leerCocina } from './cenas.js';
import { venDe, visible } from './visibilidad.js';
import {
  PARTES, SECCIONES, TOPE_DE_CUANTO, TOPE_DE_NOMBRE, TOPE_DE_NOTA, TOPE_DE_NOTA_DE_PLATO, UNIDADES,
} from './compra-reglas.js';
import {
  TEMAS, TOPE_DE_CELEBRACION, TOPE_DE_CUADERNO, TOPE_DE_DETALLE, TOPE_DE_TITULO_DE_NOTA, VERBOS, esAnio,
} from './celebraciones-reglas.js';
import { FICHA } from './adjuntos.js';

const CAMPOS = {
  persona: [
    'nombre', 'apellidos', 'fecha_nacimiento', 'parentesco',
    'tiene_cuenta', 'identificador_apple', 'rol', 'circulo', 'genero', 'rama', 'santo', 'apodo', 'edad', 'activa',
  ],
  atributo_persona: ['persona_id', 'clave', 'valor', 'activo'],
  categoria: ['nombre', 'regla', 'orden', 'activa'],
  etiqueta: ['nombre', 'activa', 'fusionada_en'],
  evento: [
    'titulo', 'tipo_id', 'emoji', 'inicio', 'fin', 'jornada_completa',
    'ubicacion', 'notas', 'repeticion', 'repeticion_hasta', 'lleva_regalos',
    'categoria_id', 'origen', 'persona_origen_id', 'calendario_id', 'autor_id', 'activo',
    // De qué plugin escrito viene y lo que ese plugin sabe de suyo, en JSON
    // (`api/migraciones/0021_plugins.unavez.sql`).
    'plugin_id', 'extra',
  ],
  // Lo que le pasa a una aparición concreta de un evento que se repite: que ese
  // día no hay, o que ese martes lleva y recoge otro. El identificador se
  // compone —`dia:<evento>:<fecha>`— como el de un paseo de Lío.
  evento_dia: [
    'evento_id', 'fecha', 'cancelado', 'lleva_id', 'recoge_id', 'lleva_otro', 'recoge_otro', 'autor_id', 'activo',
    // «Sí hay» en un festivo: ese día la recurrente va aunque el festivo la
    // anulara (`api/migraciones/0031_festivos.unavez.sql`).
    'hay_en_festivo',
  ],
  // Que alguien no está unos días. Se escribe en su ficha y la lee Lío.
  ausencia: ['persona_id', 'desde', 'hasta', 'cubre_id', 'motivo', 'autor_id', 'activo'],
  idea: [
    'tipo', 'titulo', 'descripcion', 'categoria_id', 'precio_min', 'precio_max',
    'enlace', 'establecimiento', 'estado', 'autor_id', 'activa', 'para_todos',
    // Quién la ve, persona a persona (`api/migraciones/0032_quien_lo_ve.unavez.sql`).
    'ven',
  ],
  ocasion: ['nombre', 'fecha', 'estado', 'evento_id', 'autor_id', 'activa'],
  regalo: [
    'ocasion_id', 'idea_id', 'destinatario_principal_id', 'compartido',
    'responsable_id', 'coste_real', 'estado', 'categoria_id', 'autor_id', 'activo', 'para_todos',
    'ven',
  ],
  comentario: ['objeto_tipo', 'objeto_id', 'autor_id', 'texto', 'activo'],
  paseo: ['fecha', 'turno', 'asignado_id', 'hecho_por_id', 'hecho_en', 'activo'],
  trato_paseo: [
    'fecha', 'turno', 'clase', 'proponente_id', 'destinatario_id',
    'asignado_previo_id', 'estado', 'resuelto_en', 'activo',
  ],
  trato_dia: [
    'evento_id', 'fecha', 'campo', 'proponente_id', 'destinatario_id',
    'previo_id', 'nuevo_id', 'nuevo_otro', 'estado', 'resuelto_en', 'activo',
  ],
  lugar: ['nombre', 'emoji', 'evento_id', 'autor_id', 'archivado', 'activo'],
  apunte: ['lugar_id', 'clase', 'titulo', 'detalle', 'hecho', 'autor_id', 'activo'],
  voto: ['apunte_id', 'persona_id', 'activo'],
  visto: ['persona_id', 'objeto_tipo', 'objeto_id', 'hasta'],
  mejora: ['texto', 'hecho', 'autor_id', 'activo'],
  // Cenas (`api/migraciones/0025_cenas.sql`): el recetario de la casa y lo que
  // se cena cada noche, con lo de las niñas aparte cuando no es lo mismo.
  receta: [
    'nombre', 'como', 'tiempo', 'etiquetas', 'nota', 'ingredientes', 'pasos', 'autor_id', 'activo',
    // Para comidas con invitados, y sus ingredientes con cantidades
    // (`api/migraciones/0034_compra.unavez.sql`).
    'para_invitados', 'raciones', 'ingredientes_datos',
    // Qué día se hace cada cosa (`0041_cuando_se_hace.unavez.sql`).
    'cuando',
  ],
  // El menú de una comida con invitados y la compra, General o de esa comida
  // (`specs/compra-y-comidas-con-invitados.md` §10).
  plato: [
    'evento_id', 'nombre', 'parte', 'orden', 'receta_id', 'lo_trae', 'lo_traen', 'cantidad', 'nota', 'raciones', 'ingredientes_datos',
    // Si entra en la compra, y para cuántos (`0043_que_se_compra.unavez.sql`).
    'se_compra', 'para', 'para_edades',
    'autor_id', 'activo',
  ],
  compra: [
    'evento_id', 'nombre', 'cantidad', 'unidad', 'seccion', 'nota', 'platos', 'origen',
    'comprado_en', 'comprado_por_id', 'autor_id', 'activo',
  ],
  cena: [
    'fecha', 'receta_id', 'texto', 'ninas_receta_id', 'ninas_texto', 'veredicto', 'autor_id', 'activo',
  ],
  // Un adjunto se crea por `POST /api/adjunto`, con sus bytes; por la cola solo
  // se puede quitar (`api/migraciones/0033_adjuntos.sql`).
  adjunto: ['activo'],
  // El cuaderno de celebraciones (`api/migraciones/0035_celebraciones.sql`,
  // `specs/celebraciones.md` §3).
  celebracion: ['nombre', 'anio', 'texto', 'autor_id', 'activo'],
  nota_celebracion: ['celebracion_id', 'verbo', 'tema', 'titulo', 'detalle', 'autor_id', 'activo'],
  // Las familias de Gente (`api/migraciones/0036_familias.sql`, `specs/familias.md` §2).
  familia: ['nombre', 'circulo', 'activo'],
  familia_miembro: ['familia_id', 'persona_id', 'relacion', 'activo'],
};

/** Campos cuyo conflicto se conserva para revisión en lugar de descartarse en
 *  silencio: suelen indicar que dos personas actúan sobre el mismo regalo. */
const CAMPOS_DE_COORDINACION = { regalo: ['responsable_id', 'estado'] };

const bool = (valor) => valor === 1 || valor === true;

/** Lo que cabe en una mejora. El mismo número que corta el dispositivo. */
export const TOPE_DE_MEJORA = 2000;

async function filas(db, sql, ...parametros) {
  const { results } = await db.prepare(sql).bind(...parametros).all();
  return results || [];
}

/**
 * Lo mismo, pero para una tabla que puede no existir todavía.
 *
 * Desplegar y migrar son dos pasos distintos: el empujón a `main` sube el
 * Worker solo, y las tablas nuevas se aplican marcando una casilla que alguien
 * tiene que marcar. Entre una cosa y la otra hay una ventana, y sin esto la
 * ventana es una caída: una consulta a una tabla que no está tumba
 * `leerRegistro` entera, y con ella la sincronización de todos los dispositivos
 * por una función que ninguno estaba usando.
 *
 * Solo se traga ese error y solo para las tablas que se le pasan. Cualquier otro
 * fallo de la base sigue subiendo, que es lo que tiene que hacer.
 */
async function filasSiLaTablaEsta(db, sql, ...parametros) {
  try {
    return await filas(db, sql, ...parametros);
  } catch (error) {
    if (/no such table/i.test(String(error?.message || error))) return [];
    throw error;
  }
}

/** El JSON de `evento.extra`, o `null` si no hay nada o no se puede leer. */
function extraDe(texto) {
  if (texto === null || texto === undefined || texto === '') return null;
  if (typeof texto === 'object') return texto;
  try {
    const valor = JSON.parse(texto);
    return valor && typeof valor === 'object' ? valor : null;
  } catch {
    return null;
  }
}

/**
 * Lee el registro completo. `soloActivos` deja fuera lo marcado como inactivo,
 * que es lo que quieren tanto la sincronización como el generador del plan.
 */
export async function leerRegistro(db, { soloActivos = true } = {}) {
  const activo = (columna) => (soloActivos ? `WHERE ${columna} = 1` : '');

  const [
    personas, atributos, categorias, accesos, etiquetas, tipos,
    eventos, participantesEvento, ideas, orientaciones,
    ocasiones, participantesOcasion, presupuestos,
    regalos, codestinatarios, comentarios, conflictos,
    paseos, tratos, tratosDia, cuadroLio,
    lugares, apuntes, votos, vistos, calendarios, mejoras,
    diasDeEvento, ausencias, plugins,
    recetas, cenas, cocina, adjuntos, platos, compras,
    celebraciones, notasDeCelebracion, familias, miembros, enlaces,
  ] = await Promise.all([
    filas(db, `SELECT * FROM persona ${activo('activa')} ORDER BY nombre`),
    filas(db, `SELECT * FROM atributo_persona ${activo('activo')}`),
    filas(db, `SELECT * FROM categoria ${activo('activa')} ORDER BY orden`),
    filas(db, 'SELECT * FROM acceso_categoria'),
    filas(db, `SELECT * FROM etiqueta ${activo('activa')} ORDER BY nombre`),
    filas(db, 'SELECT * FROM tipo_evento ORDER BY orden'),
    filas(db, `SELECT * FROM evento ${activo('activo')} ORDER BY inicio`),
    filas(db, 'SELECT * FROM participante_evento'),
    filas(db, `SELECT * FROM idea ${activo('activa')} ORDER BY creado_en DESC`),
    filas(db, 'SELECT * FROM orientacion_idea'),
    filas(db, `SELECT * FROM ocasion ${activo('activa')} ORDER BY fecha`),
    filas(db, 'SELECT * FROM participante_ocasion'),
    filas(db, 'SELECT * FROM presupuesto_persona'),
    filas(db, `SELECT * FROM regalo ${activo('activo')}`),
    filas(db, 'SELECT * FROM codestinatario_regalo'),
    filas(db, `SELECT * FROM comentario ${activo('activo')} ORDER BY creado_en`),
    filas(db, 'SELECT * FROM conflicto WHERE revisado = 0'),
    filasSiLaTablaEsta(db, `SELECT * FROM paseo ${activo('activo')} ORDER BY fecha`),
    // Las propuestas resueltas se quedan en la base pero no viajan: lo que la
    // pantalla necesita es lo que hay que contestar, y una bandeja con el
    // historial de todos los cambios del año no la lee nadie.
    filasSiLaTablaEsta(
      db,
      `SELECT * FROM trato_paseo WHERE estado = 'pendiente' ${soloActivos ? 'AND activo = 1' : ''}`,
    ),
    // Las propuestas sobre un día suelto de una actividad, con la misma regla:
    // solo viaja lo que hay que contestar.
    filasSiLaTablaEsta(
      db,
      `SELECT * FROM trato_dia WHERE estado = 'pendiente' ${soloActivos ? 'AND activo = 1' : ''}`,
    ),
    leerCuadro(db),
    // Sitios llega por `filasSiLaTablaEsta` como Lío: desplegar el Worker y
    // aplicar las migraciones son dos pasos, y entre uno y otro hay una ventana
    // en la que estas tablas no existen todavía. Sin esto, esa ventana es una
    // caída de la sincronización entera.
    filasSiLaTablaEsta(db, `SELECT * FROM lugar ${activo('activo')} ORDER BY nombre`),
    filasSiLaTablaEsta(db, `SELECT * FROM apunte ${activo('activo')} ORDER BY creado_en`),
    filasSiLaTablaEsta(db, `SELECT * FROM voto ${activo('activo')}`),
    filasSiLaTablaEsta(db, 'SELECT * FROM visto'),
    filas(db, 'SELECT * FROM calendario_externo ORDER BY nombre'),
    filasSiLaTablaEsta(db, `SELECT * FROM mejora ${activo('activo')} ORDER BY creado_en DESC`),
    // Los plugins llegan con la 0021, y por el mismo resguardo que Lío y Sitios.
    filasSiLaTablaEsta(db, `SELECT * FROM evento_dia ${activo('activo')} ORDER BY fecha`),
    filasSiLaTablaEsta(db, `SELECT * FROM ausencia ${activo('activo')} ORDER BY desde`),
    leerPlugins(db),
    // Cenas llega con la 0025, y por el mismo resguardo que Lío y Sitios.
    filasSiLaTablaEsta(db, `SELECT * FROM receta ${activo('activo')} ORDER BY nombre`),
    filasSiLaTablaEsta(db, `SELECT * FROM cena ${activo('activo')} ORDER BY fecha`),
    leerCocina(db),
    // Los adjuntos llegan con la 0033: la ficha, nunca los bytes.
    filasSiLaTablaEsta(db, `SELECT ${FICHA} FROM adjunto ${activo('activo')} ORDER BY creado_en`),
    // El menú de las comidas con invitados y la compra llegan con la 0034.
    filasSiLaTablaEsta(db, `SELECT * FROM plato ${activo('activo')} ORDER BY orden, creado_en`),
    filasSiLaTablaEsta(db, `SELECT * FROM compra ${activo('activo')} ORDER BY creado_en`),
    // El cuaderno de celebraciones llega con la 0035.
    filasSiLaTablaEsta(db, `SELECT * FROM celebracion ${activo('activo')} ORDER BY creado_en`),
    filasSiLaTablaEsta(db, `SELECT * FROM nota_celebracion ${activo('activo')} ORDER BY creado_en`),
    // Las familias de Gente llegan con la 0036.
    filasSiLaTablaEsta(db, `SELECT * FROM familia ${activo('activo')} ORDER BY nombre`),
    filasSiLaTablaEsta(db, `SELECT * FROM familia_miembro ${activo('activo')}`),
    // Cuántas páginas para invitados tiene abiertas cada evento: cuántas, nunca
    // cuáles, que cada una es una credencial (llegan con la 0044).
    filasSiLaTablaEsta(db, 'SELECT evento_id, COUNT(*) AS cuantos FROM enlace_evento WHERE activo = 1 GROUP BY evento_id'),
  ]);

  const agrupar = (lista, clave) => {
    const indice = new Map();
    for (const fila of lista) {
      if (!indice.has(fila[clave])) indice.set(fila[clave], []);
      indice.get(fila[clave]).push(fila);
    }
    return indice;
  };

  const porEvento = agrupar(participantesEvento, 'evento_id');
  const porIdea = agrupar(orientaciones, 'idea_id');
  const porOcasion = agrupar(participantesOcasion, 'ocasion_id');
  const presupuestosPorOcasion = agrupar(presupuestos, 'ocasion_id');
  const porRegalo = agrupar(codestinatarios, 'regalo_id');

  return {
    personas: personas.map((p) => ({
      ...p,
      tiene_cuenta: bool(p.tiene_cuenta),
      activa: bool(p.activa),
    })),
    // Todos los indicadores viajan como booleanos de verdad, nunca como el 0 y
    // el 1 de SQLite: los tres clientes —web, iOS y el generador del plan— los
    // decodifican con tipos estrictos y una conversión suelta rompe el conjunto.
    atributos_persona: atributos.map((a) => ({ ...a, activo: bool(a.activo) })),
    categorias: categorias.map((c) => ({ ...c, activa: bool(c.activa) })),
    acceso_categoria: accesos,
    etiquetas: etiquetas.map((e) => ({ ...e, activa: bool(e.activa) })),
    tipos_evento: tipos.map((t) => ({ ...t, lleva_regalos: bool(t.lleva_regalos) })),
    // Los calendarios externos que se importan (§2.4): su metadato —nombre y
    // sello de última sincronización— viaja para que Ajustes pueda mostrarlo. El
    // secreto del feed sale de aquí con la fila —`url_feed`, desde la 0021— y lo
    // recorta `filtrado.js` antes de transmitir: fuera del Worker solo se sabe
    // si hay enlace, nunca cuál.
    calendarios_externos: calendarios,
    eventos: eventos.map((e) => ({
      ...e,
      jornada_completa: bool(e.jornada_completa),
      lleva_regalos: e.lleva_regalos === null ? null : bool(e.lleva_regalos),
      activo: bool(e.activo),
      // Lo propio del plugin viaja ya interpretado: la base guarda texto y el
      // dispositivo quiere un objeto, y un JSON a medias no puede tumbar la
      // sincronización de todo el hogar.
      extra: extraDe(e.extra),
      participantes: (porEvento.get(e.id) || []).map((p) => ({
        persona_id: p.persona_id,
        rol: p.rol,
      })),
    })),
    ideas: ideas.map((i) => ({
      ...i,
      activa: bool(i.activa),
      para_todos: bool(i.para_todos),
      ven: venDe(i),
      orientaciones: (porIdea.get(i.id) || []).map((o) =>
        o.persona_id ? { persona_id: o.persona_id } : { etiqueta_id: o.etiqueta_id },
      ),
    })),
    ocasiones: ocasiones.map((o) => ({
      ...o,
      activa: bool(o.activa),
      participantes: (porOcasion.get(o.id) || []).map((p) => p.persona_id),
      presupuestos: (presupuestosPorOcasion.get(o.id) || []).map((p) => ({
        persona_id: p.persona_id,
        importe: p.importe,
      })),
    })),
    regalos: regalos.map((r) => ({
      ...r,
      compartido: bool(r.compartido),
      para_todos: bool(r.para_todos),
      ven: venDe(r),
      activo: bool(r.activo),
      codestinatarios: (porRegalo.get(r.id) || []).map((c) => c.persona_id),
    })),
    comentarios: comentarios.map((c) => ({ ...c, activo: bool(c.activo) })),
    adjuntos: adjuntos.map((a) => ({ ...a, activo: bool(a.activo) })),
    conflictos,
    // Lío: el cuadro es la regla y los paseos son las excepciones escritas. Van
    // los dos porque sin el cuadro un día sin fila no diría nada, y sin las
    // filas el cuadro reescribiría el pasado cada vez que se cambia.
    lio_cuadro: cuadroLio,
    paseos: paseos.map((p) => ({ ...p, activo: bool(p.activo) })),
    tratos_paseo: tratos.map((t) => ({ ...t, activo: bool(t.activo) })),
    tratos_dia: tratosDia.map((t) => ({ ...t, activo: bool(t.activo) })),
    // Sitios: la carpeta, lo que hay dentro y a quién le apetece cada cosa.
    lugares: lugares.map((l) => ({ ...l, archivado: bool(l.archivado), activo: bool(l.activo) })),
    apuntes: apuntes.map((a) => ({ ...a, hecho: bool(a.hecho), activo: bool(a.activo) })),
    votos: votos.map((v) => ({ ...v, activo: bool(v.activo) })),
    // Las mejoras son sobre la aplicación y no sobre la casa, así que no tienen
    // destinatario y no pasan por la visibilidad: las ve quien tiene cuenta.
    mejoras: mejoras.map((m) => ({ ...m, hecho: bool(m.hecho), activo: bool(m.activo) })),
    // Los plugins: lo que le pasa a un día suelto de un evento que se repite,
    // quién no está unos días, y lo que la casa ha ajustado de cada plugin.
    dias_evento: diasDeEvento.map((d) => ({
      ...d, cancelado: bool(d.cancelado), hay_en_festivo: bool(d.hay_en_festivo), activo: bool(d.activo),
    })),
    ausencias: ausencias.map((a) => ({ ...a, activo: bool(a.activo) })),
    plugins,
    // Los festivos oficiales del lugar de la casa, de la tabla por año o, donde
    // no llega, de la regla (`festivos.js`). Se componen aquí y no en cada
    // pantalla para que la regla exista en un solo sitio.
    festivos: festivosDelRegistro(plugins),
    // Cenas: el recetario, lo cenado cada noche y cómo se cocina en casa.
    recetas: recetas.map((r) => ({
      ...r, activo: bool(r.activo), para_invitados: bool(r.para_invitados), ingredientes_datos: extraDe(r.ingredientes_datos),
    })),
    platos: platos.map((p) => ({ ...p, activo: bool(p.activo), ingredientes_datos: extraDe(p.ingredientes_datos), lo_traen: extraDe(p.lo_traen), para_edades: extraDe(p.para_edades) })),
    compras: compras.map((c) => ({ ...c, activo: bool(c.activo), platos: extraDe(c.platos) || [] })),
    celebraciones: celebraciones.map((c) => ({ ...c, activo: bool(c.activo) })),
    notas_celebracion: notasDeCelebracion.map((n) => ({ ...n, activo: bool(n.activo) })),
    familias: familias.map((f) => ({ ...f, activo: bool(f.activo) })),
    familia_miembros: miembros.map((m) => ({ ...m, activo: bool(m.activo) })),
    enlaces_evento: enlaces,
    cenas: cenas.map((c) => ({ ...c, activo: bool(c.activo) })),
    cenas_casa: cocina,
    // Lo visto no se recorta por visibilidad sino por dueño, y eso lo hace
    // `filtrado.js`: las filas de una persona no le sirven de nada a otra.
    vistos,
    // Cuántas personas esperan a que alguien las apruebe. Va aquí y no en una
    // ruta propia para que llegue con la sincronización, sin una petición más;
    // `filtrado.js` decide a quién se le transmite, que es solo a los
    // administradores.
    solicitudes_pendientes: await contarPendientes(db),
  };
}

/**
 * La persona con cuenta a la que pertenece un identificador de Apple.
 *
 * Exige `tiene_cuenta`, y no solo el vínculo: un identificador que quedara
 * apuntando a alguien a quien se le retiró la cuenta abriría sesión aquí y
 * fallaría en la petición siguiente, que es la peor forma de decir que no.
 */
export async function personaPorApple(db, sub) {
  const fila = await db
    .prepare(
      'SELECT * FROM persona WHERE identificador_apple = ? AND tiene_cuenta = 1 AND activa = 1',
    )
    .bind(sub)
    .first();
  return fila ? { ...fila, tiene_cuenta: bool(fila.tiene_cuenta), activa: bool(fila.activa) } : null;
}

export async function personaPorId(db, id) {
  const fila = await db.prepare('SELECT * FROM persona WHERE id = ?').bind(id).first();
  return fila ? { ...fila, tiene_cuenta: bool(fila.tiene_cuenta), activa: bool(fila.activa) } : null;
}

/**
 * Da de baja la cuenta de una persona sin borrarla del hogar.
 *
 * Aquí «cuenta» y «persona» son dos cosas distintas, y el modelo ya las
 * separaba antes de que hiciera falta para esto: una persona sin cuenta es un
 * estado de primera clase (specs/modelo-datos.md §4), el de la abuela que
 * cumple años y recibe regalos pero no entra en la aplicación. Darse de baja es
 * exactamente pasar a ese estado.
 *
 * Se va, por tanto, todo lo que constituye la cuenta: el vínculo con Apple, la
 * condición de titular, el rol, los dispositivos, las preferencias de aviso y
 * los accesos concedidos a categorías restringidas. Se queda la persona como
 * miembro del hogar, y con ella lo que otras personas escribieron sobre ella o
 * junto a ella —eventos compartidos, regalos, comentarios—, que no es dato de
 * la cuenta sino contenido del registro familiar y no le pertenece a solas.
 *
 * Sin el vínculo con Apple, ese mismo identificador vuelve a ser un
 * desconocido: `personaPorApple` no lo encuentra y `abrirSesion` responde
 * `sin_vincular`, que es la puerta por la que se entra la primera vez. Volver
 * exige que una administradora vuelva a vincular, igual que al principio.
 */
export async function darDeBajaCuenta(db, personaId) {
  await db.batch([
    ...restosDeCuenta(db, personaId),
    db.prepare(
      `UPDATE persona
          SET identificador_apple = NULL,
              tiene_cuenta = 0,
              rol = NULL,
              actualizado_en = datetime('now')
        WHERE id = ?`,
    ).bind(personaId),
  ]);
}

/**
 * Lo que una cuenta deja sembrado fuera de su fila: los aparatos con su token
 * de avisos, las preferencias, los accesos a categorías restringidas y el
 * enlace para conectar Claude. Se barre igual en la baja voluntaria y en la
 * retirada de la cuenta desde la ficha —los dos caminos acaban en el mismo
 * estado—; sin esto, el segundo dejaba el canal de push vivo a nombre de alguien
 * que ya no puede entrar. El enlace ya deja de valer sin cuenta detrás, porque
 * se comprueba en cada petición; se apaga igual para que no reviva si la cuenta
 * se vuelve a aprobar.
 */
export function restosDeCuenta(db, personaId) {
  return [
    db.prepare('DELETE FROM dispositivo WHERE persona_id = ?').bind(personaId),
    db.prepare('DELETE FROM preferencia_notificacion WHERE persona_id = ?').bind(personaId),
    db.prepare('DELETE FROM acceso_categoria WHERE persona_id = ?').bind(personaId),
    db.prepare('UPDATE enlace_mcp SET activo = 0 WHERE persona_id = ?').bind(personaId),
  ];
}

/** Cuántas personas con cuenta administradora quedarían sin contar a `exceptoId`. */
export async function administradoresRestantes(db, exceptoId) {
  const fila = await db
    .prepare(
      `SELECT COUNT(*) AS cuantos FROM persona
        WHERE rol = 'administrador' AND tiene_cuenta = 1 AND activa = 1 AND id <> ?`,
    )
    .bind(exceptoId)
    .first();
  return Number(fila?.cuantos || 0);
}

// ---------------------------------------------------------------------------
// Escritura
// ---------------------------------------------------------------------------

/** Quién puede tocar qué. La configuración del hogar es de los administradores;
 *  los contenidos, de cualquier miembro (spec funcional §2). */
/** Lo que puede llevar un plato o un artículo: un nombre, y de las listas fijas
 *  —sección, unidad, parte, origen— solo lo que hay en ellas. */
function comprobarCompra(tipo, anterior, campos) {
  if ('nombre' in campos || !anterior) {
    const nombre = String(campos.nombre ?? '').trim();
    if (!nombre) throw new Rechazo(tipo === 'plato' ? 'un plato lleva nombre' : 'un artículo lleva nombre');
    if (nombre.length > TOPE_DE_NOMBRE) throw new Rechazo(`el nombre son ${TOPE_DE_NOMBRE} caracteres como mucho`);
  }
  const deLaLista = (campo, lista) => {
    if (campo in campos && !lista.some((x) => x.id === campos[campo])) {
      throw new Rechazo(`«${campo}» es: ${lista.map((x) => x.id).join(', ')}`);
    }
  };
  if (tipo === 'plato') {
    if (!anterior && !campos.evento_id) throw new Rechazo('un plato va en una comida');
    deLaLista('parte', PARTES);
    for (const [campo, tope] of [['cantidad', TOPE_DE_CUANTO], ['nota', TOPE_DE_NOTA_DE_PLATO]]) {
      if (String(campos[campo] ?? '').length > tope) throw new Rechazo(`«${campo}» son ${tope} caracteres como mucho`);
    }
    return;
  }
  deLaLista('seccion', SECCIONES);
  if ('origen' in campos && !['propuesta', 'mano'].includes(campos.origen)) throw new Rechazo('«origen» es propuesta o mano');
  if (campos.unidad) deLaLista('unidad', UNIDADES);
  if (campos.cantidad !== undefined && campos.cantidad !== null && !(Number(campos.cantidad) > 0)) {
    throw new Rechazo('la cantidad es un número mayor que cero');
  }
  if (campos.nota && String(campos.nota).length > TOPE_DE_NOTA) {
    throw new Rechazo(`la nota son ${TOPE_DE_NOTA} caracteres como mucho`);
  }
}

/** Lo que puede llevar una celebración o una de sus notas (`specs/celebraciones.md` §3). */
function comprobarCelebracion(tipo, anterior, campos) {
  const texto = (campo, tope, obligatorio) => {
    if (!(campo in campos) && (anterior || !obligatorio)) return;
    const valor = String(campos[campo] ?? '').trim();
    if (obligatorio && !valor) throw new Rechazo(`falta «${campo}»`);
    if (valor.length > tope) throw new Rechazo(`«${campo}» son ${tope} caracteres como mucho`);
  };
  if (tipo === 'celebracion') {
    texto('nombre', TOPE_DE_CELEBRACION, true);
    texto('texto', TOPE_DE_CUADERNO, false);
    if (('anio' in campos || !anterior) && !esAnio(campos.anio)) throw new Rechazo('una celebración es de un año');
    return;
  }
  texto('titulo', TOPE_DE_TITULO_DE_NOTA, true);
  texto('detalle', TOPE_DE_DETALLE, false);
  if (!anterior && !campos.celebracion_id) throw new Rechazo('una nota va en una celebración');
  if (('verbo' in campos || !anterior) && !VERBOS.some((v) => v.id === campos.verbo)) {
    throw new Rechazo(`«verbo» es: ${VERBOS.map((v) => v.id).join(', ')}`);
  }
  if ('tema' in campos && !TEMAS.some((t) => t.id === campos.tema)) {
    throw new Rechazo(`«tema» es: ${TEMAS.map((t) => t.id).join(', ')}`);
  }
}

/** Lo que un miembro puede ser en su familia. La misma lista que
 *  `pwa/publico/js/familias.js`, y `pwa/test/familias.test.js` lo sujeta. */
export const RELACIONES_DE_FAMILIA = ['padre', 'madre', 'pareja', 'hijo', 'otro'];

/** Una familia lleva nombre y sale en uno de los dos círculos abiertos; y quien
 *  está en ella, y ella misma, existen (`specs/familias.md` §2). */
async function comprobarFamilia(db, tipo, anterior, campos) {
  if (tipo === 'familia') {
    const nombre = String(campos.nombre ?? '').trim();
    if (('nombre' in campos || !anterior) && (!nombre || nombre.length > 80)) throw new Rechazo('una familia lleva un nombre de 80 caracteres como mucho');
    if ('circulo' in campos && !['extendida', 'amigos'].includes(campos.circulo)) throw new Rechazo('una familia es de la extendida o de amigos');
    return;
  }
  if ('relacion' in campos && !RELACIONES_DE_FAMILIA.includes(campos.relacion)) {
    throw new Rechazo(`«relacion» es: ${RELACIONES_DE_FAMILIA.join(', ')}`);
  }
  if (!anterior && !(campos.familia_id && campos.persona_id)) throw new Rechazo('falta la familia o la persona');
  for (const [campo, tabla, columna] of [['familia_id', 'familia', 'activo'], ['persona_id', 'persona', 'activa']]) {
    if (!campos[campo]) continue;
    const esta = await db.prepare(`SELECT id FROM ${tabla} WHERE id = ? AND ${columna} = 1`).bind(campos[campo]).first();
    if (!esta) throw new Rechazo(`esa ${tabla} ya no está`);
  }
}

/** Una nota va en una celebración que existe: sin esto, la clave ajena tumbaría
 *  el lote entero en vez de rechazar una fila. */
async function comprobarSuCelebracion(db, campos) {
  if (!campos.celebracion_id) return;
  const suya = await db.prepare('SELECT id FROM celebracion WHERE id = ? AND activo = 1').bind(campos.celebracion_id).first();
  if (!suya) throw new Rechazo('esa celebración ya no está');
}

/**
 * El menú y la compra de una comida son de quien ve ese evento: si está en una
 * categoría reservada, quien no la ve tampoco escribe en ella. Se mira la comida
 * en la que está y aquella a la que va
 * (`specs/compra-y-comidas-con-invitados.md` §8).
 */
async function comprobarSuComida(db, actor, anterior, campos) {
  const ids = new Set([anterior?.evento_id, campos.evento_id].filter(Boolean));
  if (!ids.size) return;
  const registro = {
    categorias: await filas(db, 'SELECT * FROM categoria'),
    acceso_categoria: await filas(db, 'SELECT * FROM acceso_categoria'),
    personas: [],
  };
  for (const id of ids) {
    const evento = await db.prepare('SELECT * FROM evento WHERE id = ?').bind(id).first();
    if (!evento || !bool(evento.activo) || !visible(registro, evento, 'evento', actor)) {
      throw new Rechazo('esa comida no está en tu agenda');
    }
  }
}

function comprobarPermiso(tipo, actor, anterior, campos) {
  const soloAdministradores = [
    'persona', 'categoria', 'etiqueta', 'presupuesto', 'lio_cuadro', 'plugin', 'cenas_casa',
    'familia', 'familia_miembro',
  ];
  if (soloAdministradores.includes(tipo) && actor.rol !== 'administrador') {
    throw new Rechazo(`solo un administrador puede modificar ${tipo}`);
  }

  // El vínculo con Apple lo establece la aprobación de una solicitud, que es la
  // única operación que comprueba que ese identificador no esté ya en otra
  // ficha. Por esta vía solo se puede deshacer —ponerlo a NULL, que es lo que
  // hace quitarle la cuenta a alguien desde su ficha—, nunca escribir uno.
  if (tipo === 'persona' && 'identificador_apple' in campos && campos.identificador_apple !== null) {
    throw new Rechazo('el vínculo con Apple solo lo establece la aprobación de una solicitud');
  }

  // De Gente sale quien no tiene cuenta ni vive en casa: a los demás se les
  // quita antes la cuenta, que es lo que barre su sesión y sus avisos.
  if (tipo === 'persona' && 'activa' in campos && !campos.activa
    && (!anterior || anterior.tiene_cuenta || esDeLaCasa(anterior))) {
    throw new Rechazo('no se quita a quien tiene cuenta o vive en casa');
  }

  // Los paseos son de la casa: quien no está en el círculo cerrado no los ve
  // (`filtrado.js`) y tampoco los escribe. Y una ausencia también: la lee Lío
  // para pasar los turnos a quien cubre, y se escribe desde la ficha de
  // alguien de casa.
  if ((tipo === 'paseo' || tipo === 'trato_paseo' || tipo === 'ausencia' || tipo === 'trato_dia')
    && !esDeLaCasa(actor)) {
    throw new Rechazo(tipo === 'ausencia'
      ? 'una ausencia la escribe quien vive en casa'
      : tipo === 'trato_dia'
        ? 'quién lleva a una actividad se acuerda entre quienes viven en casa'
        : 'los paseos de Lío son de quien vive en casa');
  }

  // Una propuesta la resuelve **su destinatario y nadie más**, que es lo único
  // que la convierte en un trato y no en una imposición. Quien la hizo puede
  // retirarla —marcarla inactiva—, y ahí se acaba lo que puede hacer con ella.
  // Vale igual para el trato de un día de actividad, que es el mismo contrato
  // con otra tabla debajo.
  if ((tipo === 'trato_paseo' || tipo === 'trato_dia') && anterior) {
    const resuelve = 'estado' in campos && campos.estado !== anterior.estado;
    if (resuelve && actor.id !== anterior.destinatario_id) {
      throw new Rechazo('una propuesta la contesta la persona a la que se le hizo');
    }
    if (!resuelve && actor.id !== anterior.proponente_id && actor.id !== anterior.destinatario_id) {
      throw new Rechazo('una propuesta solo la tocan las dos partes');
    }
    if (anterior.estado !== 'pendiente' && resuelve) {
      throw new Rechazo(`esa propuesta ya está ${anterior.estado}`);
    }
  }

  // Un adjunto no nace por aquí —llega con sus bytes por `POST /api/adjunto`—,
  // y lo quita quien lo subió o un administrador, como un apunte.
  if (tipo === 'adjunto') {
    if (!anterior) throw new Rechazo('un adjunto se sube desde la propia idea o el propio regalo');
    if (anterior.autor_id !== actor.id && actor.rol !== 'administrador') {
      throw new Rechazo('un adjunto lo quita quien lo subió');
    }
  }

  // Cada comentario solo puede editarlo o eliminarlo quien lo escribió (§5.3).
  if (tipo === 'comentario' && anterior && anterior.autor_id !== actor.id) {
    throw new Rechazo('un comentario solo lo modifica quien lo escribió');
  }

  // Sitios es de la casa, igual que Lío: quien no está en el círculo cerrado no
  // lo recibe (`filtrado.js`) y tampoco lo escribe.
  if (['lugar', 'apunte', 'voto'].includes(tipo) && !esDeLaCasa(actor)) {
    throw new Rechazo('los sitios son de quien vive en casa');
  }

  // Un apunte lo borra quien lo escribió, o un administrador. Es la misma regla
  // que el comentario y por el mismo motivo: el único desperfecto que este
  // módulo puede producir es que alguien encuentre borrado lo que escribió y no
  // sepa quién fue. Editarlo sí puede cualquiera de casa —corregir una hora o
  // añadir el detalle que falta es cuidar la guía, no apropiársela—.
  if (tipo === 'apunte' && anterior && 'activo' in campos && !campos.activo) {
    if (anterior.autor_id !== actor.id && actor.rol !== 'administrador') {
      throw new Rechazo('un apunte lo borra quien lo escribió');
    }
  }

  // Cenas es de la casa, como Sitios: quien no está en el círculo cerrado no lo
  // recibe y tampoco lo escribe.
  if (['receta', 'cena', 'cenas_casa'].includes(tipo) && !esDeLaCasa(actor)) {
    throw new Rechazo('las cenas son de quien vive en casa');
  }

  // La compra y el menú de una comida con invitados, igual
  // (`specs/compra-y-comidas-con-invitados.md` §8).
  if (tipo === 'plato' || tipo === 'compra') {
    if (!esDeLaCasa(actor)) throw new Rechazo('la compra es de quien vive en casa');
    comprobarCompra(tipo, anterior, campos);
  }

  // El cuaderno de celebraciones es de quien administra la casa y de nadie más:
  // quien no lo recibe tampoco lo escribe (`specs/celebraciones.md` §2).
  if (tipo === 'celebracion' || tipo === 'nota_celebracion') {
    if (!llevaCelebraciones(actor)) throw new Rechazo('no se puede guardar con esta cuenta');
    comprobarCelebracion(tipo, anterior, campos);
  }

  // Un veredicto es uno de los dos, o ninguno.
  if (tipo === 'cena' && 'veredicto' in campos && campos.veredicto !== null
    && campos.veredicto !== '' && !VEREDICTOS.includes(campos.veredicto)) {
    throw new Rechazo(`un veredicto es ${VEREDICTOS.join(' o ')}`);
  }

  // El voto es de quien vota y de nadie más.
  if (tipo === 'voto' && campos.persona_id && campos.persona_id !== actor.id) {
    throw new Rechazo('un voto es de quien lo pone');
  }
  if (tipo === 'voto' && anterior && anterior.persona_id !== actor.id) {
    throw new Rechazo('un voto es de quien lo pone');
  }

  // Y lo visto es de cada uno: no hay caso en que a alguien le interese escribir
  // en el registro de lectura de otra persona.
  if (tipo === 'visto' && (campos.persona_id || anterior?.persona_id) !== actor.id) {
    throw new Rechazo('lo visto es de quien mira');
  }

  // De los tres orígenes solo el manual admite edición completa; en los otros
  // dos son editables el emoji, la asociación de regalos y los avisos (§4.2).
  // Y `extra`, desde la 0021: es donde un vuelo importado guarda la vuelta
  // puesta a mano cuando la de verdad no se puede trazar, que es un dato de
  // esta aplicación y no del feed —el importador no lo toca—.
  if (tipo === 'evento' && anterior && anterior.origen !== 'manual') {
    const permitidos = new Set(['emoji', 'lleva_regalos', 'extra']);
    const intrusos = Object.keys(campos).filter((c) => !permitidos.has(c));
    if (intrusos.length) {
      throw new Rechazo(
        `un evento ${anterior.origen} solo admite cambios de emoji y de regalos; ` +
        `llegaron: ${intrusos.join(', ')}`,
      );
    }
  }

  // Una mejora es un cuaderno, no un adjunto. Sin tope, un pegado largo —un
  // correo entero, un volcado— entra en la instantánea de los cuatro y se
  // descarga en cada sincronización, para siempre. El dispositivo ya corta por
  // el mismo número; esto es lo que hace que siga siendo verdad cuando el que
  // escribe no es esta aplicación.
  if (tipo === 'mejora' && typeof campos.texto === 'string' && campos.texto.length > TOPE_DE_MEJORA) {
    throw new Rechazo(`una mejora son ${TOPE_DE_MEJORA} caracteres como mucho`);
  }

  // Un regalo entregado no admite modificación de destinatario ni de ocasión (§4).
  if (tipo === 'regalo' && anterior && anterior.estado === 'entregado') {
    const congelados = ['destinatario_principal_id', 'ocasion_id'];
    const intrusos = congelados.filter((c) => c in campos);
    if (intrusos.length) {
      throw new Rechazo(`un regalo entregado no cambia de ${intrusos.join(' ni de ')}`);
    }
  }
}

async function registrarConflicto(db, tipo, id, campo, descartado, conservado, actorId) {
  await db
    .prepare(
      `INSERT INTO conflicto (id, entidad, entidad_id, campo, valor_descartado,
                              valor_conservado, autor_descartado)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
    )
    .bind(crypto.randomUUID(), tipo, id, campo, String(descartado ?? ''), String(conservado ?? ''), actorId)
    .run();
}

async function guardarRelaciones(db, tipo, id, campos) {
  if (tipo === 'evento' && Array.isArray(campos.participantes)) {
    await db.prepare('DELETE FROM participante_evento WHERE evento_id = ?').bind(id).run();
    for (const p of campos.participantes) {
      await db
        .prepare('INSERT INTO participante_evento (evento_id, persona_id, rol) VALUES (?, ?, ?)')
        .bind(id, p.persona_id, p.rol || 'asistente')
        .run();
    }
  }

  if (tipo === 'idea' && Array.isArray(campos.orientaciones)) {
    await db.prepare('DELETE FROM orientacion_idea WHERE idea_id = ?').bind(id).run();
    for (const o of campos.orientaciones) {
      await db
        .prepare('INSERT INTO orientacion_idea (idea_id, persona_id, etiqueta_id) VALUES (?, ?, ?)')
        .bind(id, o.persona_id || null, o.etiqueta_id || null)
        .run();
    }
  }

  if (tipo === 'ocasion' && Array.isArray(campos.participantes)) {
    await db.prepare('DELETE FROM participante_ocasion WHERE ocasion_id = ?').bind(id).run();
    for (const persona of campos.participantes) {
      await db
        .prepare('INSERT INTO participante_ocasion (ocasion_id, persona_id) VALUES (?, ?)')
        .bind(id, persona)
        .run();
    }
  }

  if (tipo === 'regalo' && Array.isArray(campos.codestinatarios)) {
    await db.prepare('DELETE FROM codestinatario_regalo WHERE regalo_id = ?').bind(id).run();
    for (const persona of campos.codestinatarios) {
      if (persona === campos.destinatario_principal_id) continue;
      await db
        .prepare('INSERT INTO codestinatario_regalo (regalo_id, persona_id) VALUES (?, ?)')
        .bind(id, persona)
        .run();
    }
  }
}

/**
 * Aplica un cambio con criterio de última escritura por campo.
 *
 * Devuelve `{ aplicado, motivo }`. Un cambio rechazado no interrumpe el resto
 * del lote: la cola del dispositivo debe poder vaciarse aunque una de sus
 * entradas haya quedado obsoleta.
 */
export async function aplicarCambio(db, actor, cambio) {
  const { tipo, id, campos = {}, actualizado_en: marca } = cambio;

  // El cuadro de Lío no es una fila con identificador sino una casilla de
  // `configuracion`, así que viaja por la cola como un tipo propio y se escribe
  // entero de una vez: catorce casillas son un solo dato.
  if (tipo === 'lio_cuadro') {
    try {
      comprobarPermiso(tipo, actor, null, campos);
    } catch (error) {
      if (error instanceof Rechazo) return { aplicado: false, motivo: error.message };
      throw error;
    }
    await guardarCuadro(db, actor, campos.cuadro);
    return { aplicado: true };
  }

  // Lo ajustado de un plugin es una casilla de `configuracion`, como el cuadro
  // de Lío: viaja por la cola con su identificador de plugin y se escribe de
  // una vez, porque los mandos de una hoja son un solo dato.
  if (tipo === 'plugin') {
    try {
      comprobarPermiso(tipo, actor, null, campos);
      await guardarPlugin(db, actor, id, campos);
    } catch (error) {
      if (error instanceof Rechazo) return { aplicado: false, motivo: error.message };
      return { aplicado: false, motivo: String(error.message || error) };
    }
    return { aplicado: true };
  }

  // Cómo se cocina en casa y qué dieta: tres casillas de `configuracion`, que
  // viajan juntas como un tipo propio, igual que lo ajustado de un plugin.
  if (tipo === 'cenas_casa') {
    try {
      comprobarPermiso(tipo, actor, null, campos);
    } catch (error) {
      if (error instanceof Rechazo) return { aplicado: false, motivo: error.message };
      throw error;
    }
    await guardarCocina(db, actor, campos);
    return { aplicado: true };
  }

  if (tipo === 'presupuesto') {
    comprobarPermiso(tipo, actor, null, campos);
    await db
      .prepare(
        `INSERT INTO presupuesto_persona (ocasion_id, persona_id, importe, actualizado_en)
         VALUES (?, ?, ?, ?)
         ON CONFLICT(ocasion_id, persona_id) DO UPDATE SET importe = excluded.importe,
                                                           actualizado_en = excluded.actualizado_en`,
      )
      .bind(campos.ocasion_id, campos.persona_id, Number(campos.importe) || 0, marca || new Date().toISOString())
      .run();
    return { aplicado: true };
  }

  const columnas = CAMPOS[tipo];
  if (!columnas) return { aplicado: false, motivo: `tipo desconocido: ${tipo}` };

  const anterior = await db.prepare(`SELECT * FROM ${tipo} WHERE id = ?`).bind(id).first();

  // Un sitio se borra vacío, y esto se comprueba aquí y no solo en la pantalla
  // porque la pantalla decide con la instantánea que tenga: si otra persona ha
  // apuntado algo desde entonces, ese dispositivo cree que el sitio está vacío y
  // no lo está. Lo que se protege son cosas que escribieron cuatro personas.
  if (tipo === 'lugar' && anterior && 'activo' in campos && !campos.activo) {
    const dentro = await db
      .prepare('SELECT COUNT(*) AS cuantos FROM apunte WHERE lugar_id = ? AND activo = 1')
      .bind(id)
      .first();
    const cuantos = Number(dentro?.cuantos || 0);
    if (cuantos) {
      return {
        aplicado: false,
        motivo: `«${anterior.nombre}» todavía tiene ${cuantos} apunte${cuantos === 1 ? '' : 's'}`,
      };
    }
  }

  try {
    comprobarPermiso(tipo, actor, anterior, campos);
    if (tipo === 'plato' || tipo === 'compra') await comprobarSuComida(db, actor, anterior, campos);
    if (tipo === 'nota_celebracion') await comprobarSuCelebracion(db, campos);
    if (tipo === 'familia' || tipo === 'familia_miembro') await comprobarFamilia(db, tipo, anterior, campos);
  } catch (error) {
    if (error instanceof Rechazo) return { aplicado: false, motivo: error.message };
    throw error;
  }

  const ahora = marca || new Date().toISOString();
  const propuestos = Object.fromEntries(
    Object.entries(campos).filter(([clave]) => columnas.includes(clave)),
  );
  // `extra` llega como objeto y la base guarda texto.
  if ('extra' in propuestos && propuestos.extra !== null && typeof propuestos.extra === 'object') {
    propuestos.extra = JSON.stringify(propuestos.extra);
  }
  // Quién come un plato: tres cuentas, y nada más.
  if ('para_edades' in propuestos) {
    const { adultos, adolescentes, ninos } = propuestos.para_edades || {};
    propuestos.para_edades = [adultos, adolescentes, ninos].every((n) => Number.isInteger(n) && n >= 0 && n <= 200)
      ? JSON.stringify({ adultos, adolescentes, ninos }) : null;
  }
  // Y lo mismo las listas de la compra: para qué platos es, y los ingredientes.
  for (const campo of ['platos', 'ingredientes_datos', 'lo_traen']) {
    if (campo in propuestos) {
      propuestos[campo] = Array.isArray(propuestos[campo]) && propuestos[campo].length ? JSON.stringify(propuestos[campo]) : null;
    }
  }
  // Un teléfono sin actualizar escribe quién lo trae solo por su nombre: si lo
  // cambia, los elegidos de antes dejan de valer.
  if (tipo === 'plato' && anterior && 'lo_trae' in propuestos && !('lo_traen' in propuestos)
    && String(propuestos.lo_trae ?? '') !== String(anterior.lo_trae ?? '')) {
    propuestos.lo_traen = null;
  }
  // Los ingredientes con cantidades salen del texto: si el texto cambia y no
  // llegan con él, dejan de valer y se vuelven a pedir en el siguiente repaso
  // (`specs/compra-y-comidas-con-invitados.md` §10).
  if (tipo === 'receta' && anterior && 'ingredientes' in propuestos && !('ingredientes_datos' in propuestos)
    && String(propuestos.ingredientes ?? '') !== String(anterior.ingredientes ?? '')) {
    propuestos.ingredientes_datos = null;
  }
  // Quien marca un artículo es quien lo ha comprado.
  if (tipo === 'compra' && 'comprado_en' in propuestos) {
    propuestos.comprado_en = propuestos.comprado_en || null;
    propuestos.comprado_por_id = propuestos.comprado_en ? actor.id : null;
  }
  // Y `ven`, como lista de identificadores; vacía o ausente es la regla de antes.
  if ('ven' in propuestos) propuestos.ven = venDe(propuestos)?.length ? JSON.stringify(venDe(propuestos)) : null;

  if (anterior && anterior.actualizado_en > ahora) {
    // El servidor tiene una versión más reciente. Se descarta la que llega,
    // salvo en los campos de coordinación, donde queda constancia.
    for (const campo of CAMPOS_DE_COORDINACION[tipo] || []) {
      if (campo in propuestos && String(propuestos[campo] ?? '') !== String(anterior[campo] ?? '')) {
        await registrarConflicto(db, tipo, id, campo, propuestos[campo], anterior[campo], actor.id);
      }
    }
    await guardarRelaciones(db, tipo, id, campos);
    return { aplicado: false, motivo: 'el servidor tiene una versión más reciente' };
  }

  const claves = Object.keys(propuestos);

  // ¿Esto cambia algo de verdad?
  //
  // Lo pregunta quien empuja los avisos: reenviar la cola entera tras una
  // sincronización a medias es corriente, y sin distinguir una escritura nueva
  // de la repetición de una que ya estaba, el mismo aviso sonaría dos veces en
  // el teléfono de otro. Se compara en texto porque de la base vuelven enteros
  // donde el dispositivo mandó booleanos.
  const novedad = !anterior
    || claves.some((c) => String(propuestos[c] ?? '') !== String(anterior[c] ?? ''));

  if (anterior) {
    if (claves.length) {
      const asignaciones = claves.map((c) => `${c} = ?`).join(', ');
      await db
        .prepare(`UPDATE ${tipo} SET ${asignaciones}, actualizado_en = ? WHERE id = ?`)
        .bind(...claves.map((c) => propuestos[c]), ahora, id)
        .run();
    }

    // Quitarle la cuenta a alguien desde su ficha es la misma operación que la
    // baja voluntaria, y tiene que dejar el mismo estado: sin aparatos con
    // token de avisos, sin preferencias y sin accesos a categorías. Sin esto,
    // la expulsión cortaba la sesión pero dejaba el canal de push vivo.
    if (tipo === 'persona' && bool(anterior.tiene_cuenta)
      && 'tiene_cuenta' in propuestos && !propuestos.tiene_cuenta) {
      await db.batch(restosDeCuenta(db, id));
    }
  } else {
    const conId = ['id', ...claves];
    const valores = [id, ...claves.map((c) => propuestos[c])];
    await db
      .prepare(
        `INSERT INTO ${tipo} (${conId.join(', ')}, creado_en, actualizado_en)
         VALUES (${conId.map(() => '?').join(', ')}, ?, ?)`,
      )
      .bind(...valores, ahora, ahora)
      .run();
  }

  await guardarRelaciones(db, tipo, id, campos);

  // Quién ve una idea lo ven también sus regalos: si no, el regalo le
  // enseñaría a alguien lo que la idea le esconde
  // (specs/propuesta-regalos-para-mi-y-para-otros.html, pegas).
  if (tipo === 'idea' && anterior && 'ven' in propuestos
    && String(propuestos.ven ?? '') !== String(anterior.ven ?? '')) {
    await db
      .prepare('UPDATE regalo SET ven = ?, actualizado_en = ? WHERE idea_id = ? AND activo = 1')
      .bind(propuestos.ven, ahora, id)
      .run();
  }
  return { aplicado: true, novedad };
}
