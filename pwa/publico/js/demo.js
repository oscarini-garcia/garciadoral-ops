/**
 * Modo demostración.
 *
 * Carga un registro de ejemplo y compone la instantánea de un observador que se
 * elige a mano, de modo que se puede ver la misma semana con los ojos de una
 * madre y con los de una hija sin desplegar nada.
 *
 * **Esto no es el modelo de seguridad.** Aquí el recorte ocurre en el navegador
 * porque no hay servidor con el que hablar; en la aplicación real el filtrado se
 * produce antes de transmitir y el dispositivo nunca llega a recibir lo que su
 * titular no puede ver. La copia de la función de visibilidad que sigue existe
 * solo para que la demostración sea fiel a lo que se verá; la implementación que
 * cuenta vive en `api/src/visibilidad.js` y en `scripts/agenda/visibilidad.py`.
 */

const REGISTRO = '/demo/registro-demo.json';

function destinatarios(registro, elemento, clase) {
  if (clase === 'regalo') {
    return new Set([elemento.destinatario_principal_id, ...(elemento.codestinatarios || [])]);
  }
  if (clase === 'idea') {
    const conCuenta = new Set(registro.personas.filter((p) => p.tiene_cuenta).map((p) => p.id));
    return new Set((elemento.orientaciones || []).map((o) => o.persona_id).filter((id) => id && conCuenta.has(id)));
  }
  return new Set();
}

/**
 * ¿Lo ha dejado fuera quien lo apuntó?
 *
 * Una idea o un regalo lleva la lista de los de casa que lo ven (`ven`,
 * `specs/propuesta-regalos-para-mi-y-para-otros.html`, C1 · D1); quien lo
 * apunta lo ve siempre. Lo que uno pide para sí no lleva lista. Sin lista, la
 * regla de antes: lo que escribe un administrador no lo ve quien no lo es,
 * salvo `para_todos` (`specs/propuesta-formularios-fechas-regalos.html`, C1).
 */
function quedaFuera(registro, elemento, clase, observador) {
  if (clase !== 'idea' && clase !== 'regalo') return false;
  if (clase === 'idea' && elemento.tipo === 'deseo') return false;
  if (elemento.autor_id === observador.id) return false;
  if (Array.isArray(elemento.ven)) return !elemento.ven.includes(observador.id);
  if (elemento.para_todos === true || elemento.para_todos === 1) return false;
  if (observador.rol === 'administrador') return false;
  const autor = registro.personas.find((p) => p.id === elemento.autor_id);
  return autor?.rol === 'administrador';
}

function visible(registro, elemento, clase, observador) {
  if (!observador?.tiene_cuenta) return false;
  if (clase === 'idea' && elemento.tipo === 'deseo' && elemento.autor_id === observador.id) return true;

  const categoria = elemento.categoria_id
    ? registro.categorias.find((c) => c.id === elemento.categoria_id)
    : null;
  if (categoria) {
    if (categoria.regla === 'privada' && observador.rol !== 'administrador') return false;
    if (categoria.regla === 'restringida'
      && !(registro.acceso_categoria || []).some((a) => a.categoria_id === categoria.id && a.persona_id === observador.id)) {
      return false;
    }
  }

  if (quedaFuera(registro, elemento, clase, observador)) return false;

  return !destinatarios(registro, elemento, clase).has(observador.id);
}

export async function cargarRegistroDemo() {
  const respuesta = await fetch(REGISTRO);
  if (!respuesta.ok) throw new Error('no se pudo cargar el registro de demostración');
  return respuesta.json();
}

/** Lío y Sitios son de la casa, también aquí: mirando con los ojos de la abuela
 *  no aparecen, igual que no aparecerían de verdad. */
const deLaCasaDe = (persona) => persona.circulo === 'familia' && persona.tiene_cuenta;

export function componerDemo(registro, observadorId) {
  const observador = registro.personas.find((p) => p.id === observadorId);
  if (!observador) throw new Error(`observador desconocido: ${observadorId}`);

  const comida = comidaDeDemostracion();
  const eventos = [...registro.eventos, comida.evento, comida.pasada].filter((e) => visible(registro, e, 'evento', observador));
  const ideas = registro.ideas.filter((i) => visible(registro, i, 'idea', observador));
  const regalos = registro.regalos.filter((r) => visible(registro, r, 'regalo', observador));

  const apuntes = deLaCasaDe(observador) ? registro.apuntes || [] : [];
  const ids = {
    evento: new Set(eventos.map((e) => e.id)),
    idea: new Set(ideas.map((i) => i.id)),
    regalo: new Set(regalos.map((r) => r.id)),
    apunte: new Set(apuntes.map((a) => a.id)),
  };
  const esAdministrador = observador.rol === 'administrador';
  const deLaCasa = deLaCasaDe(observador);

  return {
    ...registro,
    generado_en: new Date().toISOString(),
    yo: {
      id: observador.id, nombre: observador.nombre, rol: observador.rol, es_administrador: esAdministrador,
      circulo: observador.circulo || 'extendida',
    },
    categorias: registro.categorias.filter((categoria) => {
      if (categoria.regla === 'publica') return true;
      if (categoria.regla === 'privada') return esAdministrador;
      return (registro.acceso_categoria || []).some((a) => a.categoria_id === categoria.id && a.persona_id === observador.id);
    }),
    eventos,
    ideas,
    regalos,
    ocasiones: registro.ocasiones.map((o) => ({ ...o, presupuestos: esAdministrador ? o.presupuestos : [] })),
    comentarios: (registro.comentarios || []).filter((c) => ids[c.objeto_tipo]?.has(c.objeto_id)),
    lio_cuadro: deLaCasa ? registro.lio_cuadro : null,
    paseos: deLaCasa ? registro.paseos || [] : [],
    // Los plugins: las ausencias son de la casa, como Lío; lo que le pasa a un
    // día suelto viaja con su evento; y lo ajustado, de origen.
    ausencias: deLaCasa ? registro.ausencias || [] : [],
    dias_evento: (registro.dias_evento || []).filter((d) => eventos.some((e) => e.id === d.evento_id)),
    plugins: registro.plugins || {},
    calendarios_externos: (registro.calendarios_externos || []).map(({ url_feed, ...c }) => ({ ...c, tiene_enlace: Boolean(url_feed) })),
    tratos_paseo: deLaCasa ? registro.tratos_paseo || [] : [],
    // Sitios es de la casa igual que Lío: con los ojos de la abuela la pestaña
    // enseña que no hay nada, que es lo que enseñaría de verdad.
    lugares: deLaCasa ? registro.lugares || [] : [],
    apuntes,
    votos: deLaCasa ? registro.votos || [] : [],
    // Y nadie ha mirado nada: la demostración empieza siempre de cero, así que
    // lo que haya de comentarios sale como nuevo, que es lo que hay que enseñar.
    vistos: [],
    // Cenas es de la casa, y fuera de ella la instantánea no las trae.
    recetas: deLaCasa ? registro.recetas || [] : undefined,
    cenas: deLaCasa ? [...(registro.cenas || []), ...cenasDeLaSemana(registro.recetas || [])] : undefined,
    cenas_casa: deLaCasa ? registro.cenas_casa || {} : undefined,
    // El cuaderno, solo para quien administra la casa, como en el servidor.
    ...(deLaCasa && esAdministrador ? cuadernoDeDemostracion(observador.id) : { celebraciones: undefined, notas_celebracion: undefined }),
    platos: deLaCasa ? comida.platos : undefined,
    compras: deLaCasa ? comida.compras : undefined,
  };
}

/**
 * Una cena con invitados dentro de tres días, con su menú a medio repasar, y
 * cuatro cosas en General: lo que enseña la cesta. Se compone sobre el día de
 * hoy por lo mismo que las cenas de abajo.
 */
function comidaDeDemostracion() {
  const dia = new Date();
  dia.setDate(dia.getDate() + 3);
  const dos = (n) => String(n).padStart(2, '0');
  const inicio = `${dia.getFullYear()}-${dos(dia.getMonth() + 1)}-${dos(dia.getDate())}T21:00:00`;
  const plato = (id, nombre, parte, campos = {}) => ({ id, evento_id: 'ev-invitados', nombre, parte, orden: 0, activo: true, ...campos });
  const articulo = (id, nombre, seccion, campos = {}) => ({
    id, evento_id: null, nombre, seccion, cantidad: null, unidad: null, nota: null, platos: [], origen: 'mano',
    comprado_en: null, activo: true, ...campos,
  });
  const de = (platos, cantidad, unidad) => ({ evento_id: 'ev-invitados', platos, cantidad, unidad, origen: 'propuesta' });
  const antes = new Date();
  antes.setDate(antes.getDate() - 2);
  const pasada = `${antes.getFullYear()}-${dos(antes.getMonth() + 1)}-${dos(antes.getDate())}`;
  return {
    pasada: {
      id: 'ev-pasada', titulo: 'Comida con los primos', tipo_id: 'comida', inicio: pasada, jornada_completa: true,
      origen: 'manual', repeticion: 'ninguna', activo: true, participantes: [], extra: { comensales: 10 },
      notas: 'Diez, dos de ellos niños.',
    },
    evento: {
      id: 'ev-invitados', titulo: 'Cena con los del tercero', tipo_id: 'comida', inicio, jornada_completa: false,
      origen: 'manual', repeticion: 'ninguna', activo: true, participantes: [], extra: { comensales: 8 },
    },
    platos: [
      ...[['pl-sopa', 'Sopa de pescado', 'entrante'], ['pl-asado', 'Pollo asado', 'principal'], ['pl-flan', 'Flan', 'postre']]
        .map(([id, nombre, parte]) => plato(id, nombre, parte, { evento_id: 'ev-pasada' })),
      plato('pl-jamon', 'Jamón y queso', 'aperitivo'),
      plato('pl-ensalada', 'Ensalada de tomate', 'entrante'),
      plato('pl-cordero', 'Cordero al horno', 'principal', {
        raciones: 8, cantidad: '3 kg', nota: 'Al horno a las siete.',
        ingredientes_datos: [
          { nombre: 'Pierna de cordero', cantidad: 3, unidad: 'kg', seccion: 'carne' },
          { nombre: 'Patatas', cantidad: 2, unidad: 'kg', seccion: 'frutas' },
          { nombre: 'Romero', cantidad: 1, unidad: 'manojo', seccion: 'frutas' },
        ],
      }),
      plato('pl-tarta', 'Tarta de queso', 'postre', { lo_trae: 'la abuela', lo_traen: ['p-abuela'] }),
    ],
    compras: [
      articulo('co-cordero', 'Pierna de cordero', 'carne', de(['pl-cordero'], 3, 'kg')),
      articulo('co-patatas', 'Patatas', 'frutas', de(['pl-cordero'], 2, 'kg')),
      articulo('co-tomates', 'Tomates', 'frutas', { ...de(['pl-ensalada'], 6, 'ud'), nota: 'de los feos', origen: 'mano' }),
      articulo('co-vino', 'Vino tinto', 'bebidas', { ...de([], 3, 'botella'), comprado_en: inicio, origen: 'mano' }),
      articulo('co-leche', 'Leche', 'lacteos', { cantidad: 6, unidad: 'ud' }),
      articulo('co-papel', 'Papel de cocina', 'otros'),
      articulo('co-huevos', 'Huevos', 'lacteos', { cantidad: 12, unidad: 'ud' }),
      articulo('co-pan', 'Pan de molde', 'panaderia', { comprado_en: inicio }),
    ],
  };
}

/** Dos años de Nochebuena y unos Reyes, con el cordero de la cena de arriba. */
function cuadernoDeDemostracion(autorId) {
  const anio = new Date().getFullYear() - 1;
  const creado_en = `${anio}-12-26T10:00:00Z`;
  const de = (id, nombre, cuando, texto = null) => ({ id, nombre, anio: cuando, texto, autor_id: autorId, activo: true, creado_en });
  const nota = (id, celebracion_id, verbo, titulo, detalle = null, tema = 'comida') => ({
    id, celebracion_id, verbo, tema, titulo, detalle, autor_id: autorId, activo: true, creado_en,
  });
  return {
    celebraciones: [
      de('cb-nb1', 'Nochebuena', anio, 'Se comen todos los quesos\nEl cordero bien, pero pedir menos\nLas pastas saladas no triunfaron, quizá mejor gildas\nLiberar la barra para que haya sitio'),
      de('cb-nb0', 'Nochebuena', anio - 1), de('cb-reyes', 'Reyes', anio),
    ],
    notas_celebracion: [
      nota('nc-1', 'cb-nb1', 'repetir', 'Quesos', 'Se comen todos'),
      nota('nc-2', 'cb-nb1', 'cambiar', 'Cordero', 'Bien, pero pedir menos'),
      nota('nc-3', 'cb-nb1', 'quitar', 'Pastas saladas', 'No triunfaron. Quizá mejor gildas'),
      nota('nc-4', 'cb-nb1', 'organizar', 'Liberar la barra', 'Para que haya sitio', 'otro'),
      nota('nc-5', 'cb-nb0', 'repetir', 'Cordero al horno'),
      nota('nc-6', 'cb-reyes', 'cambiar', 'Comprar antes', 'El día 4 ya no quedaba casi nada', 'regalos'),
      nota('nc-7', 'cb-reyes', 'repetir', 'Un regalo grande entre todos', null, 'regalos'),
    ],
  };
}

/**
 * Las noches de la demostración, de lunes a hoy, rotando el recetario: con
 * fechas fijas en el registro, la semana que se abre saldría siempre vacía.
 * Lo de antes de hoy lleva un «repetir», que es lo que enseña el veredicto.
 */
function cenasDeLaSemana(recetas) {
  if (!recetas.length) return [];
  const hoy = new Date();
  const lunes = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate() - ((hoy.getDay() + 6) % 7));
  const dos = (n) => String(n).padStart(2, '0');
  const cenas = [];
  for (let i = 0; i <= (hoy.getDay() + 6) % 7; i += 1) {
    const dia = new Date(lunes.getFullYear(), lunes.getMonth(), lunes.getDate() + i);
    const fecha = `${dia.getFullYear()}-${dos(dia.getMonth() + 1)}-${dos(dia.getDate())}`;
    const receta = recetas[i % recetas.length];
    cenas.push({
      id: `cena:${fecha}`, fecha, receta_id: receta.id, activo: true,
      veredicto: i < (hoy.getDay() + 6) % 7 - 1 ? 'repetir' : null,
      ninas_texto: i === 1 ? 'Macarrones con tomate' : null,
    });
  }
  return cenas;
}
