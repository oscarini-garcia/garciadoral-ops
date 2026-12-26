/**
 * Con qué modelo de Claude se hace cada encargo, y cómo se está siempre en el
 * último de cada familia.
 *
 * Nadie elige modelo: cada encargo dice de qué familia es su trabajo —Haiku para
 * lo mecánico, Sonnet para lo que se escribe o se propone, Opus para lo que hay
 * que entender y devolver sin perder nada— y aquí se sabe cuál es el último de
 * cada una. **Una vez al mes se le pregunta a Anthropic** qué modelos ofrece a
 * la cuenta y se cambia solo, pero antes se le pide una línea al nuevo: si no
 * contesta se sigue con el que había y se vuelve a intentar al día siguiente.
 *
 * El resultado se guarda en `configuracion`, en `ia.modelos`. No lleva cron
 * propio —los de Cloudflare se cuentan por cuenta y no por Worker—: va con el
 * de la madrugada, que mira si ya se ha hecho este mes.
 */

const ANTHROPIC = 'https://api.anthropic.com/v1';
const VERSION_API = '2023-06-01';
const CLAVE_MODELOS = 'ia.modelos';

/** Los que valen mientras no se haya preguntado nunca. */
export const MODELOS_DE_RESERVA = {
  haiku: { id: 'claude-haiku-5-5', nombre: 'Claude Haiku 5.5' },
  sonnet: { id: 'claude-sonnet-5-6', nombre: 'Claude Sonnet 5.6' },
  opus: { id: 'claude-opus-5-6', nombre: 'Claude Opus 5.6' },
};

export const FAMILIAS = Object.keys(MODELOS_DE_RESERVA);

/** Para qué se usa cada familia, tal como se lee en Ajustes. */
export const PARA_QUE = {
  haiku: 'Contar un día y los emojis de los sitios.',
  sonnet: 'Regalos, felicitaciones, apuntes, cenas, cómo se hace un plato, ingredientes, santos, la frase del día y la voz de Lío.',
  opus: 'Escribir o cambiar una receta entera y repartir las notas de una celebración.',
};

/**
 * De qué familia es cada encargo y cuánto se le deja pensar. Opus se queda en
 * los dos que, si se pierden algo, se llevan lo que alguien había escrito.
 */
export const TAREAS = {
  contar: { familia: 'haiku', esfuerzo: 'low' },
  emoji: { familia: 'haiku', esfuerzo: 'low' },
  santo: { familia: 'sonnet', esfuerzo: 'low' },
  regalo: { familia: 'sonnet', esfuerzo: 'low' },
  felicitacion: { familia: 'sonnet', esfuerzo: 'low' },
  apunte: { familia: 'sonnet', esfuerzo: 'low' },
  chispa: { familia: 'sonnet', esfuerzo: 'low' },
  lio: { familia: 'sonnet', esfuerzo: 'low' },
  cena: { familia: 'sonnet', esfuerzo: 'low' },
  receta: { familia: 'sonnet', esfuerzo: 'low' },
  ingredientes: { familia: 'sonnet', esfuerzo: 'low' },
  borrador: { familia: 'opus', esfuerzo: 'medium' },
  notas: { familia: 'opus', esfuerzo: 'medium' },
};

// Los modelos de ahora piensan antes de contestar y lo pensado cuenta en
// `max_tokens`: sin este margen, un tope de cien se gasta antes de la primera
// palabra y la respuesta llega vacía. Lo que no se usa no se paga.
const MARGEN_PARA_PENSAR = { low: 2000, medium: 6000 };

// A quién se recurre si el de la familia falla: primero hacia arriba, que hace
// lo mismo y cuesta un poco más.
const RELEVO = {
  haiku: ['haiku', 'sonnet', 'opus'],
  sonnet: ['sonnet', 'opus', 'haiku'],
  opus: ['opus', 'sonnet', 'haiku'],
};

// ------------------------------------------------------------ Cuál es cuál --

/** `claude-sonnet-5-6` → familia y versión. Lo que no tenga esta forma —una
 *  vista previa, una variante rápida, otra familia— devuelve `null`. */
export function leerId(id) {
  const partes = /^claude-(haiku|sonnet|opus)-(\d{1,2})(?:-(\d{1,2}))?(?:-(\d{8}))?$/.exec(String(id || ''));
  if (!partes) return null;
  return { familia: partes[1], mayor: Number(partes[2]), menor: Number(partes[3] || 0), fechado: Boolean(partes[4]) };
}

/** El último de cada familia en una lista de modelos. A igual versión, el
 *  identificador sin fecha. Una familia sin ninguno no sale. */
export function ultimosDeCada(modelos = []) {
  const ultimos = {};
  for (const { id, nombre } of modelos) {
    const este = leerId(id);
    if (!este) continue;
    const otro = ultimos[este.familia] && leerId(ultimos[este.familia].id);
    const gana = !otro
      || este.mayor > otro.mayor
      || (este.mayor === otro.mayor && este.menor > otro.menor)
      || (este.mayor === otro.mayor && este.menor === otro.menor && otro.fechado && !este.fechado);
    if (gana) ultimos[este.familia] = { id, nombre: nombre || id };
  }
  return ultimos;
}

/** Lo guardado en `ia.modelos`, completo aunque falte o no se pueda leer. */
export function interpretarModelos(valor) {
  let guardado = {};
  try {
    guardado = JSON.parse(valor || '{}') || {};
  } catch {
    // Ilegible es como no tenerlo: se sigue con la reserva hasta la próxima.
  }
  const familias = {};
  for (const familia of FAMILIAS) {
    const suyo = guardado.familias?.[familia];
    familias[familia] = leerId(suyo?.id)?.familia === familia ? suyo : MODELOS_DE_RESERVA[familia];
  }
  return { familias, revisado: guardado.revisado || null, pendientes: guardado.pendientes || [] };
}

/** Los modelos que se prueban para un encargo, por orden. */
export function cadenaDeModelos(tarea, modelos = interpretarModelos()) {
  const { familia } = TAREAS[tarea] || TAREAS.contar;
  return RELEVO[familia].map((f) => modelos.familias[f].id);
}

// ----------------------------------------------------------------- Llamada --

const cabeceras = (clave) => ({ 'x-api-key': clave, 'anthropic-version': VERSION_API });

/** Los anteriores a la 4.6 rechazan `effort` con un 400. */
function admiteEsfuerzo(id) {
  const version = leerId(id);
  return Boolean(version) && (version.mayor > 4 || (version.mayor === 4 && version.menor >= 6));
}

/** Una petición a un modelo. Nunca lanza: lo que falle vuelve contado. */
export async function intentar({ clave, modelo, instruccion, contenido, tope, esfuerzo = 'low', buscar = fetch }) {
  const arranque = Date.now();
  const cuerpo = {
    model: modelo,
    max_tokens: tope + MARGEN_PARA_PENSAR[esfuerzo],
    system: instruccion,
    messages: [{ role: 'user', content: contenido }],
  };
  // Sin parámetros de muestreo ni `thinking`: los modelos nuevos rechazan
  // `temperature`, `budget_tokens` y apagar el razonamiento con un 400. Cuánto
  // piensan se dice solo con el esfuerzo.
  if (admiteEsfuerzo(modelo)) cuerpo.output_config = { effort: esfuerzo };

  let respuesta;
  try {
    respuesta = await buscar(`${ANTHROPIC}/messages`, {
      method: 'POST',
      headers: { ...cabeceras(clave), 'content-type': 'application/json' },
      body: JSON.stringify(cuerpo),
    });
  } catch (error) {
    return { modelo, ms: null, estado: null, tipo: 'red', mensaje: String(error.message || error) };
  }

  const ms = Date.now() - arranque;
  const datos = await respuesta.json().catch(() => ({}));

  if (!respuesta.ok) {
    return {
      modelo,
      ms,
      estado: respuesta.status,
      tipo: datos?.error?.type || 'error',
      mensaje: datos?.error?.message || `la API respondió ${respuesta.status}`,
    };
  }

  // Un rechazo por política llega con 200 y sin texto útil: cuenta como intento
  // fallido y se prueba con el siguiente modelo.
  if (datos.stop_reason === 'refusal') {
    return { modelo, ms, estado: 200, tipo: 'refusal', mensaje: 'el modelo declinó redactarlo' };
  }

  const texto = (datos.content || [])
    .filter((bloque) => bloque.type === 'text')
    .map((bloque) => bloque.text)
    .join('')
    .trim();

  if (!texto) {
    return { modelo, ms, estado: 200, tipo: 'vacio', mensaje: 'la respuesta no traía texto' };
  }

  return { modelo, ms, estado: 200, texto, uso: datos.usage || null, cortado: datos.stop_reason === 'max_tokens' };
}

/** Lo mínimo para saber que un modelo contesta a lo que aquí se le manda. */
export const probarModelo = (clave, modelo, buscar = fetch) => intentar({
  clave, modelo, instruccion: 'Responde solo con la palabra «bien».', contenido: '¿Contestas?', tope: 50, buscar,
});

// ---------------------------------------------------------------- Revisión --

async function preguntarModelos(clave, buscar) {
  const respuesta = await buscar(`${ANTHROPIC}/models?limit=100`, { headers: cabeceras(clave) });
  if (!respuesta.ok) throw new Error(`Anthropic respondió ${respuesta.status} al pedirle los modelos`);
  const { data } = await respuesta.json();
  return (data || []).map((m) => ({ id: m.id, nombre: m.display_name }));
}

async function leerFila(db, clave) {
  return (await db.prepare('SELECT valor FROM configuracion WHERE clave = ?').bind(clave).first())?.valor || '';
}

/**
 * Pregunta por los modelos y deja puestos los últimos que contesten.
 *
 * Si uno nuevo no contesta queda en `pendientes` y **el mes no se da por
 * revisado**, de modo que el cron vuelve a probarlo al día siguiente.
 */
export async function revisarModelos(db, { ahora = new Date().toISOString(), buscar = fetch } = {}) {
  const clave = await leerFila(db, 'ia.clave');
  const antes = interpretarModelos(await leerFila(db, CLAVE_MODELOS));
  if (!clave) return antes;

  const ultimos = ultimosDeCada(await preguntarModelos(clave, buscar));
  if (!Object.keys(ultimos).length) throw new Error('la lista de Anthropic no trae ningún modelo conocido');

  const familias = { ...antes.familias };
  const pendientes = [];
  await Promise.all(FAMILIAS.map(async (familia) => {
    const nuevo = ultimos[familia];
    if (!nuevo || nuevo.id === familias[familia].id) return;
    const prueba = await probarModelo(clave, nuevo.id, buscar);
    if (prueba.texto) familias[familia] = nuevo;
    else pendientes.push({ ...nuevo, motivo: prueba.mensaje });
  }));

  const despues = { familias, revisado: pendientes.length ? antes.revisado : ahora, pendientes };
  await db
    .prepare(
      `INSERT INTO configuracion (clave, valor, actualizado_en) VALUES (?, ?, datetime('now'))
       ON CONFLICT(clave) DO UPDATE SET valor = excluded.valor, actualizado_en = excluded.actualizado_en`,
    )
    .bind(CLAVE_MODELOS, JSON.stringify(despues))
    .run();
  return despues;
}

/** Lo que llama el cron cada madrugada: solo hace algo una vez por mes. */
export async function revisarSiToca(db, { ahora = new Date().toISOString(), buscar = fetch } = {}) {
  const { revisado } = interpretarModelos(await leerFila(db, CLAVE_MODELOS));
  if (revisado && revisado.slice(0, 7) === ahora.slice(0, 7)) return false;
  await revisarModelos(db, { ahora, buscar });
  return true;
}

/** Lo que enseña Ajustes. */
export const modelosPublicos = ({ familias, revisado, pendientes }) => ({
  modelos: FAMILIAS.map((familia) => ({ ...familias[familia], para: PARA_QUE[familia] })),
  modelos_revisados: revisado,
  modelos_pendientes: pendientes,
});
