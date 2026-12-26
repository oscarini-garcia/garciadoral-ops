/**
 * Las reglas de la compra: secciones, unidades, sumas y qué falta por comprar.
 *
 * Es un módulo sin dependencias y **con dos copias idénticas** —esta en
 * `pwa/publico/js/` y en `api/src/`—, porque las mismas reglas deciden lo que
 * enseña el teléfono sin red y lo que contesta Claude desde el Worker
 * (`specs/compra-y-comidas-con-invitados.md` §3, §5 y §9). Se edita la de la
 * aplicación y se copia; `pwa/test/compra.test.js` falla si dejan de ser
 * iguales.
 *
 * Son las de la compra de Xmas OPS, traídas a los datos de esta casa: dos
 * ingredientes se suman si coinciden en nombre y en clase de unidad, y lo
 * escrito a mano o ya comprado no lo toca ningún repaso.
 */

export const SECCIONES = [
  { id: 'frutas', nombre: 'Frutas y verduras' },
  { id: 'carne', nombre: 'Carne' },
  { id: 'pescado', nombre: 'Pescado' },
  { id: 'lacteos', nombre: 'Lácteos y huevos' },
  { id: 'panaderia', nombre: 'Panadería' },
  { id: 'despensa', nombre: 'Despensa' },
  { id: 'congelados', nombre: 'Congelados' },
  { id: 'bebidas', nombre: 'Bebidas' },
  { id: 'otros', nombre: 'Otros' },
];

/** `uno` y `varios` es como se escribe detrás de la cantidad; `ud` no se escribe. */
export const UNIDADES = [
  { id: 'ud', nombre: 'unidades', uno: '', varios: '' },
  { id: 'g', nombre: 'gramos', uno: 'g', varios: 'g' },
  { id: 'kg', nombre: 'kilos', uno: 'kg', varios: 'kg' },
  { id: 'ml', nombre: 'mililitros', uno: 'ml', varios: 'ml' },
  { id: 'l', nombre: 'litros', uno: 'l', varios: 'l' },
  { id: 'paquete', nombre: 'paquetes', uno: 'paquete', varios: 'paquetes' },
  { id: 'bolsa', nombre: 'bolsas', uno: 'bolsa', varios: 'bolsas' },
  { id: 'lata', nombre: 'latas', uno: 'lata', varios: 'latas' },
  { id: 'bote', nombre: 'botes', uno: 'bote', varios: 'botes' },
  { id: 'botella', nombre: 'botellas', uno: 'botella', varios: 'botellas' },
  { id: 'manojo', nombre: 'manojos', uno: 'manojo', varios: 'manojos' },
  { id: 'diente', nombre: 'dientes', uno: 'diente', varios: 'dientes' },
  { id: 'cda', nombre: 'cucharadas', uno: 'cda', varios: 'cdas' },
  { id: 'cdta', nombre: 'cucharaditas', uno: 'cdta', varios: 'cdtas' },
  { id: 'pizca', nombre: 'pizcas', uno: 'pizca', varios: 'pizcas' },
];

export const PARTES = [
  { id: 'aperitivo', nombre: 'Aperitivo' },
  { id: 'entrante', nombre: 'Entrante' },
  { id: 'principal', nombre: 'Principal' },
  { id: 'guarnicion', nombre: 'Guarnición' },
  { id: 'postre', nombre: 'Postre' },
  { id: 'bebida', nombre: 'Bebida' },
];

/** El tipo de evento de una comida con invitados. */
export const TIPO_COMIDA = 'comida';
/** Hasta cuántos días vista cuenta una comida en el número de la cesta. */
export const DIAS_DE_LA_CESTA = 7;
export const TOPE_DE_NOMBRE = 120;
export const TOPE_DE_NOTA = 200;
/** Lo que puede ocupar cuánto hay de un plato («9 a 10 litros») y su nota. */
export const TOPE_DE_CUANTO = 60;
export const TOPE_DE_NOTA_DE_PLATO = 500;
const TOPE_DE_CANTIDAD = 100000;

const activa = (fila) => Boolean(fila) && fila.activo !== false && fila.activo !== 0;
export const estaComprado = (articulo) => Boolean(articulo?.comprado_en);

// ---------------------------------------------------------------- Nombres --

const llano = (texto) => String(texto ?? '')
  .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  .toLowerCase().replace(/[^a-z0-9%]+/g, ' ').trim();

/** Una palabra sin su plural: «tomates» y «tomate», «limones» y «limón»,
 *  «nueces» y «nuez» acaban en lo mismo. No es una palabra: es una clave. */
const raiz = (palabra) => (palabra.length < 4
  ? palabra
  : palabra.replace(/s$/, '').replace(/e$/, '').replace(/z$/, 'c'));

/** La clave de un nombre: sin tildes, sin mayúsculas y sin plurales. */
export const claveDeNombre = (nombre) => llano(nombre).split(' ').map(raiz).join(' ');

// ------------------------------------------------------------- Cantidades --

const EN_BASE = { g: ['masa', 1], kg: ['masa', 1000], ml: ['volumen', 1], l: ['volumen', 1000] };
const MAYOR = { masa: 'kg', volumen: 'l' };
const MENOR = { masa: 'g', volumen: 'ml' };

/** La clase de una cantidad: masa, volumen, su propia unidad o ninguna. */
export function claseDe(cantidad, unidad) {
  if (cantidad === null || cantidad === undefined) return 'ninguna';
  return EN_BASE[unidad]?.[0] || unidad || 'ud';
}

const enBase = (cantidad, unidad) => (EN_BASE[unidad] ? cantidad * EN_BASE[unidad][1] : cantidad);

const redondear = (n) => Number(n.toFixed(n >= 100 ? 0 : n >= 10 ? 1 : 2));

/** Una cantidad en su clase, escrita con la unidad que mejor se lee. Lo que se
 *  compra entero —un huevo, una lata— se redondea hacia arriba. */
function deLaClase(base, clase) {
  if (clase === 'ninguna') return { cantidad: null, unidad: null };
  if (!MAYOR[clase]) return { cantidad: Math.ceil(base - 0.02), unidad: clase };
  return base >= 1000
    ? { cantidad: redondear(base / 1000), unidad: MAYOR[clase] }
    : { cantidad: redondear(base), unidad: MENOR[clase] };
}

/** La clave con la que se suman dos ingredientes: el nombre y la clase. */
export const claveDe = ({ nombre, cantidad, unidad }) => `${claveDeNombre(nombre)}|${claseDe(cantidad ?? null, unidad)}`;

/** «500 g», «1,5 kg», «2 latas», «6»; vacío si no hay cantidad. */
export function textoDeCantidad(cantidad, unidad) {
  if (cantidad === null || cantidad === undefined || cantidad === '') return '';
  const cifra = String(cantidad).replace('.', ',');
  const como = UNIDADES.find((u) => u.id === unidad);
  const palabra = como ? (Number(cantidad) === 1 ? como.uno : como.varios) : '';
  return palabra ? `${cifra} ${palabra}` : cifra;
}

const SINONIMOS = {
  unidad: 'ud', unidades: 'ud', uds: 'ud', u: 'ud', gr: 'g', grs: 'g', gramo: 'g', gramos: 'g',
  kilo: 'kg', kilos: 'kg', kgs: 'kg', litro: 'l', litros: 'l', mililitro: 'ml', mililitros: 'ml',
  cucharada: 'cda', cucharadas: 'cda', cdas: 'cda', cucharadita: 'cdta', cucharaditas: 'cdta', cdtas: 'cdta',
  brik: 'paquete', briks: 'paquete', tarro: 'bote', tarros: 'bote',
};

/** La unidad que se quiso decir, o `null` si no es ninguna de las que hay. */
export function unidadDe(texto) {
  const dicha = llano(texto);
  if (!dicha) return null;
  if (SINONIMOS[dicha]) return SINONIMOS[dicha];
  return UNIDADES.find((u) => u.id === dicha || u.varios === dicha)?.id || null;
}

/** Un número escrito a la española o a la inglesa: «1,5», «0.5», «1/2». */
export function numeroDe(texto) {
  if (typeof texto === 'number') return Number.isFinite(texto) ? texto : null;
  const limpio = String(texto ?? '').trim().replace(',', '.');
  const fraccion = /^(\d+)\s*\/\s*(\d+)$/.exec(limpio);
  if (fraccion) return Number(fraccion[2]) ? Number(fraccion[1]) / Number(fraccion[2]) : null;
  return /^\d+(\.\d+)?$/.test(limpio) ? Number(limpio) : null;
}

/**
 * Lo escrito de un tirón, con la cantidad delante si la lleva: «2 kg de
 * patatas», «500 g gambas», «6 huevos». Sin cantidad, todo es el nombre.
 */
export function partirArticulo(texto) {
  const entero = String(texto || '').replace(/\s+/g, ' ').trim();
  const partes = /^(\d+\/\d+|\d+(?:[.,]\d+)?)\s*(\S+)\s*(.*)$/.exec(entero);
  if (partes) {
    const cantidad = numeroDe(partes[1]);
    const unidad = partes[3] ? unidadDe(partes[2]) : null;
    if (cantidad > 0 && unidad) {
      const nombre = partes[3].replace(/^de\s+/i, '').trim();
      if (nombre) return { nombre, cantidad, unidad };
    }
    if (cantidad > 0 && /^\d\S*\s/.test(entero) && /^\p{L}/u.test(partes[2])) {
      return { nombre: `${partes[2]} ${partes[3]}`.trim(), cantidad, unidad: 'ud' };
    }
  }
  return { nombre: entero, cantidad: null, unidad: null };
}

// -------------------------------------------------------------- Secciones --

/** Por qué palabras se reconoce cada sección. Gana la que aparece antes en el
 *  nombre —«pan de ajo» es pan— y, a igualdad, la más larga: «tomate frito». */
const PALABRAS = {
  frutas: 'fruta verdura tomate lechuga cebolla cebolleta cebollino chalota ajo patata boniato zanahoria pimiento calabacin calabaza '
    + 'berenjena pepino brocoli coliflor col repollo espinaca acelga rucula canonigo escarola endibia puerro apio hinojo nabo remolacha '
    + 'seta champinon boletus aguacate limon lima naranja mandarina pomelo manzana pera platano uva fresa freson frambuesa arandano mora '
    + 'cereza melocoton nectarina albaricoque ciruela melon sandia pina mango papaya kiwi higo granada datil perejil cilantro albahaca '
    + 'menta hierbabuena romero tomillo eneldo jengibre esparrago alcachofa judia+verde guisante haba ensalada brote rabano maiz+dulce',
  carne: 'carne ternera cerdo pollo pavo cordero cochinillo conejo pato buey vaca solomillo entrecot chuleta chuleton costilla filete '
    + 'hamburguesa salchicha chorizo morcilla butifarra jamon lomo salchichon fuet cecina bacon beicon panceta mortadela sobrasada '
    + 'albondiga muslo pechuga secreto presa pluma lagarto embutido foie redondo carrillera',
  pescado: 'pescado merluza bacalao salmon atun bonito lubina dorada lenguado rape sardina boqueron trucha rodaballo besugo gamba '
    + 'langostino cigala marisco mejillon almeja berberecho navaja ostra vieira pulpo calamar sepia chipiron cangrejo bogavante langosta '
    + 'nécora buey+de+mar anguila gula surimi carabinero',
  lacteos: 'leche yogur queso mantequilla nata huevo requeson mozzarella burrata parmesano mascarpone cuajada kefir feta ricotta '
    + 'manchego brie roquefort margarina natilla flan',
  panaderia: 'pan barra baguette hogaza bollo croissant cruasan tostada bizcocho tarta pastel magdalena masa+madre picos pico regana '
    + 'colines colin chapata mollete empanada rosco roscon coca hojaldre',
  despensa: 'arroz pasta espagueti macarron fideo lasana harina azucar sal aceite vinagre pimienta especia pimenton comino curry canela '
    + 'azafran oregano laurel nuez+moscada garbanzo lenteja alubia judia judion conserva tomate+frito tomate+triturado tomate+seco '
    + 'atun+en+lata aceituna encurtido pepinillo alcaparra anchoa mostaza mayonesa ketchup salsa soja caldo miel mermelada chocolate '
    + 'cacao galleta cereal avena almendra nuez avellana pistacho pinon cacahuete anacardo pasa fruto+seco patata+frita snack levadura '
    + 'gelatina pan+rallado pan+de+molde leche+de+coco leche+condensada cuscus quinoa membrillo turron vainilla cafe te infusion '
    + 'pimiento+del+piquillo maiz datil',
  congelados: 'congelado helado hielo sorbete',
  bebidas: 'agua vino cerveza cava champan refresco cola coca+cola tonica zumo ginebra ron vodka whisky vermut vermu licor sidra '
    + 'mosto gaseosa limonada kombucha bebida',
  otros: 'servilleta papel detergente jabon lavavajillas bolsa+de+basura estropajo lejia suavizante vela mantel cerilla carbon '
    + 'aluminio film plato+de+papel vaso champu pilas pila',
};

const FRASES = Object.entries(PALABRAS).flatMap(([seccion, palabras]) => palabras.split(' ')
  .map((frase) => ({ seccion, claves: frase.split('+').map((p) => raiz(llano(p))) })));

/** La sección en la que se busca algo, o «Otros» si no se reconoce. */
export function seccionDe(nombre) {
  const claves = claveDeNombre(nombre).split(' ');
  if (claves.includes('congelado') || claves.includes('congelada')) return 'congelados';
  let mejor = null;
  for (const { seccion, claves: frase } of FRASES) {
    for (let i = 0; i + frase.length <= claves.length; i += 1) {
      if (!frase.every((palabra, j) => claves[i + j] === palabra)) continue;
      if (!mejor || i < mejor.donde || (i === mejor.donde && frase.length > mejor.largo)) {
        mejor = { seccion, donde: i, largo: frase.length };
      }
      break;
    }
  }
  return mejor?.seccion || 'otros';
}

/** Lo que casi siempre hay en casa: en el repaso viene sin marcar. */
const BASICOS = new Set(['sal', 'aceit', 'pimienta', 'vinagr', 'azucar', 'agua'].map(raiz));
export const esBasico = (nombre) => BASICOS.has(claveDeNombre(nombre).split(' ')[0]);

// ----------------------------------------------------------- Ingredientes --

/** Un ingrediente con la forma en que se guarda, venga de la IA, de la base o
 *  de una mano. `null` si no tiene nombre. */
export function limpiarIngrediente({ nombre, cantidad = null, unidad = null, seccion = null } = {}) {
  const texto = String(nombre ?? '').replace(/\s+/g, ' ').trim().slice(0, TOPE_DE_NOMBRE);
  if (!texto) return null;
  const numero = numeroDe(cantidad);
  const hay = numero !== null && numero > 0 && numero <= TOPE_DE_CANTIDAD;
  const conocida = unidadDe(unidad);
  return {
    // Una unidad que no está en la lista no se pierde: «2 lonchas de jamón».
    nombre: hay && unidad && !conocida ? `${String(unidad).trim()} de ${texto}`.slice(0, TOPE_DE_NOMBRE) : texto,
    cantidad: hay ? numero : null,
    unidad: hay ? conocida || 'ud' : null,
    seccion: SECCIONES.some((s) => s.id === seccion) ? seccion : seccionDe(texto),
  };
}

/** Los ingredientes con cantidades de un plato: los de su receta o, si no llegó
 *  a serlo, los suyos. `null` si todavía no se saben. */
export function ingredientesDelPlato(plato, recetas) {
  const receta = plato.receta_id ? (recetas || []).find((r) => r.id === plato.receta_id) : null;
  for (const fuente of [receta, plato]) {
    const lista = fuente?.ingredientes_datos;
    if (Array.isArray(lista) && lista.length) {
      return { raciones: Number(fuente.raciones) || null, ingredientes: lista.map(limpiarIngrediente).filter(Boolean) };
    }
  }
  return null;
}

/**
 * Lo que hace falta para una comida: los ingredientes de todos los platos,
 * ajustados a los comensales y sumados por nombre y clase de unidad.
 * `platos` son `{ id, raciones, ingredientes }`, y `para` si no es para todos.
 */
export function necesidades(platos, comensales) {
  const lineas = new Map();
  for (const plato of platos) {
    const para = plato.para || comensales;
    const factor = plato.raciones > 0 && para > 0 ? para / plato.raciones : 1;
    for (const ingrediente of plato.ingredientes) {
      const clave = claveDe(ingrediente);
      const linea = lineas.get(clave) || {
        clave, nombre: ingrediente.nombre, seccion: ingrediente.seccion,
        clase: claseDe(ingrediente.cantidad, ingrediente.unidad), base: 0, platos: [],
      };
      if (ingrediente.cantidad !== null) linea.base += enBase(ingrediente.cantidad * factor, ingrediente.unidad);
      if (!linea.platos.includes(plato.id)) linea.platos.push(plato.id);
      lineas.set(clave, linea);
    }
  }
  return [...lineas.values()].map((linea) => ({ ...linea, ...deLaClase(linea.base, linea.clase) }));
}

/**
 * Qué cambia en la lista de una comida para que cubra lo que hace falta.
 *
 * Nunca toca lo escrito a mano ni lo ya comprado: lo primero se da por bueno
 * tal como está, y lo segundo se descuenta —hacen falta 2 kg, hay 1,5
 * comprados, se proponen 500 g—. `sinDatos` son los platos cuyos ingredientes no
 * se saben: lo que ya se propuso para ellos no se da por sobrante.
 */
export function repasar(hacen, articulos, sinDatos = []) {
  const vivos = articulos.filter(activa);
  const anadir = [];
  const cambiar = [];
  const cubiertas = new Set();

  for (const linea of hacen) {
    const iguales = vivos.filter((a) => claveDeNombre(a.nombre) === claveDeNombre(linea.nombre));
    const comprados = iguales.filter(estaComprado);
    const pendiente = iguales.find((a) => !estaComprado(a) && a.origen === 'propuesta' && claveDe(a) === linea.clave);

    if (iguales.some((a) => !estaComprado(a) && a.origen !== 'propuesta')) {
      if (pendiente) cubiertas.add(pendiente.id);
      continue;
    }
    const comparable = (a) => claseDe(a.cantidad, a.unidad) === linea.clase;
    // Comprado sin cantidad, o a mano en otra unidad —«1 bolsa»—: no hay con qué
    // comparar, y quien lo compró sabía para qué era.
    if (comprados.some((a) => a.cantidad === null || a.cantidad === undefined || (!comparable(a) && a.origen !== 'propuesta'))) continue;
    if (linea.clase === 'ninguna') {
      if (comprados.some(comparable)) continue;
      if (pendiente) cubiertas.add(pendiente.id);
      else anadir.push(linea);
      continue;
    }

    const hay = comprados.filter(comparable).reduce((suma, a) => suma + enBase(a.cantidad, a.unidad), 0);
    const falta = linea.base - hay;
    // Un redondeo no es una diferencia que haya que volver a comprar.
    if (falta <= linea.base * 0.02) continue;
    const como = deLaClase(falta, linea.clase);
    if (!pendiente) anadir.push({ ...linea, ...como });
    else {
      cubiertas.add(pendiente.id);
      if (enBase(pendiente.cantidad, pendiente.unidad) !== enBase(como.cantidad, como.unidad)) {
        cambiar.push({ articulo: pendiente, ...como, platos: linea.platos });
      }
    }
  }

  const sobran = vivos.filter((a) => !estaComprado(a) && a.origen === 'propuesta' && !cubiertas.has(a.id)
    && !platosDe(a).some((id) => sinDatos.includes(id)));
  return { anadir, cambiar, sobran };
}

// ------------------------------------------------ Qué se compra y para cuántos --

/** ¿Entra este plato en la compra? Lo elegido al hacerla manda; sin elegir, lo
 *  que no trae nadie y lo que trae alguien de casa. */
export function seCompra(datos, plato) {
  if (plato.se_compra !== null && plato.se_compra !== undefined) return Boolean(plato.se_compra);
  const ids = losQueTraen(plato);
  if (!ids.length) return !plato.lo_trae;
  const deCasa = (id) => (datos.personas || []).some((p) => p.id === id && p.circulo === 'familia');
  return ids.some((id) => {
    if (!id.startsWith('familia:')) return deCasa(id);
    const suyos = (datos.familia_miembros || []).filter((m) => activa(m) && deFamilia(m.familia_id) === id);
    return suyos.length > 0 && suyos.every((m) => deCasa(m.persona_id));
  });
}

const NUMERO = '(\\d+(?:[.,]\\d+)?)';
const POR_PIEZAS = new RegExp(`^${NUMERO}(?:\\s+(\\p{L}+))?\\s+de\\s+(?:un[oa]s\\s+)?${NUMERO}\\s*(\\p{L}+)\\s*(.*)$`, 'u');
const DE_UNA_VEZ = new RegExp(`^${NUMERO}\\s*(\\p{L}+)?\\s*(.*)$`, 'u');

/** Lo que dice el menú, por partes: «5 kg de patata, 2 fuentes». «3 de unos
 *  2,5 kg» son 7,5 kg y también 3 piezas, según cómo lo cuente la receta.
 *  `personas` si lo que cuenta son raciones. */
function medidasDelMenu(texto) {
  return String(texto || '').replace(/\([^)]*\)/g, ' ').split(/,\s+|\s+y\s+/).flatMap((parte) => {
    const limpia = parte.replace(/\s+/g, ' ').trim();
    const piezas = POR_PIEZAS.exec(limpia);
    if (piezas && EN_BASE[unidadDe(piezas[4])]) {
      const [, cuantas, palabra, , , nombre] = piezas;
      return [
        { cantidad: numeroDe(cuantas) * numeroDe(piezas[3]), unidad: unidadDe(piezas[4]), nombre },
        // «2 cajas de 2 kg» son cajas: solo casa si la receta también las cuenta.
        { cantidad: numeroDe(cuantas), unidad: 'ud', nombre: /^(piezas?|unidades)$/i.test(palabra || '') ? nombre : `${palabra || ''} ${nombre}` },
      ];
    }
    const una = DE_UNA_VEZ.exec(limpia);
    if (!una) return null;
    const cantidad = numeroDe(una[1]);
    if (/^(raciones|racion|ración|personas|comensales)$/i.test(una[2] || '')) return { personas: cantidad };
    const unidad = unidadDe(una[2]);
    return unidad ? { cantidad, unidad, nombre: una[3] } : { cantidad, unidad: 'ud', nombre: `${una[2] || ''} ${una[3]}` };
  }).filter((m) => m && (m.personas > 0 || m.cantidad > 0));
}

const palabrasDe = (texto) => claveDeNombre(texto).split(' ').filter((p) => p.length > 2 && p !== 'para');

/** Para cuántos sale una receta con la cantidad que dice el menú, o `null` si no
 *  hay con qué compararla: «4 kg» de gambas, si la receta lleva 1 kg para 8, son 32. */
function segunElMenu(plato, { raciones, ingredientes }) {
  const suNombre = palabrasDe(plato.nombre);
  for (const medida of medidasDelMenu(plato.cantidad)) {
    if (medida.personas) return medida.personas;
    const nombre = palabrasDe(String(medida.nombre).replace(/^\s*de\s+/i, ''));
    const clase = claseDe(medida.cantidad, medida.unidad);
    const [igual] = ingredientes.filter((i) => {
      if (!(i.cantidad > 0) || claseDe(i.cantidad, i.unidad) !== clase) return false;
      const suyas = palabrasDe(i.nombre);
      if (nombre.length) return nombre.every((p) => suyas.includes(p));
      // «6», sin decir de qué, solo vale si el ingrediente es el plato mismo.
      return EN_BASE[medida.unidad] ? suNombre.some((p) => suyas.includes(p)) : suyas[0] === suNombre[0];
    }).sort((a, b) => enBase(b.cantidad, b.unidad) - enBase(a.cantidad, a.unidad));
    if (igual) return raciones * (enBase(medida.cantidad, medida.unidad) / enBase(igual.cantidad, igual.unidad));
  }
  return null;
}

/** Una línea escrita de una receta: «2 piernas de cordero» o, como las apunta
 *  Claude, «Piernas de cordero, 2 (deshuesadas)». */
function partirLinea(linea) {
  const limpia = linea.replace(/^\s*[-•*]\s*/, '').replace(/\([^)]*\)/g, ' ').trim();
  const directa = partirArticulo(limpia);
  const [, nombre, cuanto] = /^(\D.*?)[,:]\s+(\d.*)$/.exec(limpia) || [];
  return directa.cantidad || !nombre ? directa : partirArticulo(`${cuanto} ${nombre}`);
}

/** Para cuántos es una receta: lo que dice ella y, si no lo dice, los de casa. */
export const racionesDe = (datos, receta) => Number(receta?.raciones)
  || (datos.personas || []).filter((p) => p.circulo === 'familia').length || null;

/**
 * Para cuántos se compra un plato: lo corregido a mano, lo que sale de la
 * cantidad del menú o los comensales. Puede no ser entero, para que la compra
 * dé la cantidad exacta del menú; en pantalla se redondea.
 *
 * Se compara antes con lo escrito en la receta que con sus ingredientes ya
 * calculados. `sabidos` son estos si vienen de otro sitio, como la IA.
 * `raciones` son los comensales en raciones de adulto (`racionesDeLaComida`).
 */
export function paraDelPlato(plato, datos, comensales, sabidos = ingredientesDelPlato(plato, datos.recetas), raciones = comensales) {
  if (Number(plato.para) > 0) return Number(plato.para);
  const receta = plato.receta_id ? (datos.recetas || []).find((r) => r.id === plato.receta_id) : null;
  const escrita = {
    raciones: racionesDe(datos, receta) || comensales,
    ingredientes: String(receta?.ingredientes || '').split('\n').map(partirLinea),
  };
  return segunElMenu(plato, escrita)
    || (sabidos && segunElMenu(plato, { ...sabidos, raciones: sabidos.raciones || comensales }))
    // Una cantidad del menú que solo ha leído la IA ya manda: no se reduce.
    || (plato.cantidad && !receta?.ingredientes ? comensales : raciones);
}

/** Lo del repaso por plato, cada línea una sola vez: lo que sirve a varios va
 *  aparte, porque su cantidad es la suma. */
export function repasoPorPlato(lineas, menu) {
  const ids = new Set(menu.map((p) => p.id));
  const suyos = (l) => (l.platos || []).filter((id) => ids.has(id));
  const grupos = menu.map((p) => ({ nombre: p.nombre, lineas: lineas.filter((l) => suyos(l).length === 1 && suyos(l)[0] === p.id) }));
  grupos.push({ nombre: 'Para varios platos', lineas: lineas.filter((l) => suyos(l).length > 1) });
  grupos.push({ nombre: 'Para toda la comida', lineas: lineas.filter((l) => !suyos(l).length) });
  return grupos.filter((g) => g.lineas.length);
}

// -------------------------------------------------------------- La lista --

export const platosDe = (articulo) => (Array.isArray(articulo.platos) ? articulo.platos : []);

/** Los artículos de una lista: la General (`null`) o la de una comida. */
export const articulosDe = (datos, eventoId = null) =>
  (datos.compras || []).filter((a) => activa(a) && (a.evento_id || null) === (eventoId || null));

/** Los platos de una comida, por parte y, dentro de ella, por orden. */
export const menuDe = (datos, eventoId) => {
  const parte = (p) => PARTES.findIndex((x) => x.id === p.parte);
  return (datos.platos || []).filter((p) => activa(p) && p.evento_id === eventoId)
    .sort((a, b) => parte(a) - parte(b) || (a.orden || 0) - (b.orden || 0)
      || String(a.creado_en || '').localeCompare(String(b.creado_en || '')));
};

// ------------------------------------------------------- Quién trae un plato --

/** Quien trae un plato es una persona (su identificador), una familia entera
 *  (`familia:<id>`) o la casa donde se come. */
export const LA_CASA = 'casa';
export const deFamilia = (id) => `familia:${id}`;
export const losQueTraen = (plato) => (Array.isArray(plato?.lo_traen) ? plato.lo_traen : []);

/** Cómo se llama cada uno en el menú, o `null` si alguno ya no está en Gente.
 *  Solo el nombre, y con apellidos si hay otra persona que se llame igual. */
export function nombresDeQuienTrae(datos, ids) {
  const personas = (datos.personas || []).filter((p) => p.activa !== false && p.activa !== 0);
  const nombres = ids.map((id) => {
    if (id === LA_CASA) return 'La casa';
    const familia = (datos.familias || []).find((f) => activa(f) && deFamilia(f.id) === id);
    if (familia) return `Los ${String(familia.nombre).replace(/^(la familia|familia|los) /i, '')}`;
    const persona = personas.find((p) => p.id === id);
    if (!persona) return null;
    if (persona.apodo) return persona.apodo;
    const repetido = personas.some((p) => p !== persona && llano(p.nombre) === llano(persona.nombre));
    return repetido ? [persona.nombre, persona.apellidos].filter(Boolean).join(' ') : persona.nombre;
  });
  return nombres.includes(null) ? null : nombres;
}

/** «Lo trae Marta», «Lo traen Marta y los Gil», «Lo pone la casa»; `null` si se
 *  hace en casa. Si alguien ya no está en Gente se lee el nombre que se guardó. */
export function quienLoTrae(datos, plato) {
  const ids = losQueTraen(plato);
  const nombres = ids.length ? nombresDeQuienTrae(datos, ids) : null;
  if (!nombres) return plato.lo_trae ? `${ids.length > 1 ? 'Lo traen' : 'Lo trae'} ${plato.lo_trae}` : null;
  if (ids.length === 1 && ids[0] === LA_CASA) return 'Lo pone la casa';
  const seguido = nombres.map((n, i) => (ids[i] === LA_CASA || ids[i].startsWith('familia:') ? n.replace(/^L/, 'l') : n));
  const varios = ids.length > 1 || ids[0].startsWith('familia:');
  return `${varios ? 'Lo traen' : 'Lo trae'} ${[seguido.slice(0, -1).join(', '), seguido[seguido.length - 1]].filter(Boolean).join(' y ')}`;
}

export const comensalesDe = (evento) => {
  const n = Number(evento?.extra?.comensales);
  return Number.isInteger(n) && n > 0 ? n : null;
};

/**
 * Cuánto cuenta cada edad, en raciones de adulto. Sale de la energía diaria que
 * da la EFSA (2013, actividad moderada): unas 1.550 kcal a los 6 años, 2.100 a
 * los 12, 2.600 a los 17 y 2.300 un adulto. Es una orientación, no una regla.
 */
export const RACION_DE_NINO = 0.7;
export const RACION_DE_ADOLESCENTE = 1.1;

export const EDADES = [
  { id: 'nino', nombre: 'Niño', corto: 'Niño' },
  { id: 'adolescente', nombre: 'Adolescente', corto: 'Adol.' },
  { id: 'adulto', nombre: 'Adulto', corto: 'Adulto' },
];

/** Los años que tiene alguien un día, o `null` si no consta su fecha. */
export function aniosEn(persona, dia) {
  const [nacio, fecha] = [persona?.fecha_nacimiento, dia].map((x) => /^(\d{4})-(\d{2}-\d{2})/.exec(String(x || '')));
  if (!nacio || !fecha) return null;
  const anios = fecha[1] - nacio[1] - (fecha[2] < nacio[2] ? 1 : 0);
  return anios < 0 ? null : anios;
}

/** Lo que dice la fecha: `nino` hasta los 11 años, `adolescente` de 12 a 17 y
 *  `null` si es mayor o no consta. */
export function edadPorFecha(persona, dia) {
  const anios = aniosEn(persona, dia);
  if (anios === null || anios > 17) return null;
  return anios < 12 ? 'nino' : 'adolescente';
}

/** Lo mismo, pero manda lo marcado en su ficha (`persona.edad`): la fecha solo
 *  propone, y hay niños que comen como un adolescente. */
export function edadEn(persona, dia) {
  if (['nino', 'adolescente'].includes(persona?.edad)) return persona.edad;
  return persona?.edad === 'adulto' ? null : edadPorFecha(persona, dia);
}

/** Los comensales por edades. Quien viene sin nombre cuenta como adulto. */
export function repartoPorEdad(personas, dia, total) {
  const edades = personas.map((p) => edadEn(p, dia));
  const ninos = Math.min(total, edades.filter((e) => e === 'nino').length);
  const adolescentes = Math.min(total - ninos, edades.filter((e) => e === 'adolescente').length);
  return { ninos, adolescentes, adultos: total - ninos - adolescentes };
}

export function edadesDe(datos, evento) {
  const ids = new Set((evento?.participantes || []).map((p) => p.persona_id));
  return repartoPorEdad((datos.personas || []).filter((p) => ids.has(p.id)), evento?.inicio, comensalesDe(evento) || 0);
}

/** Los acompañantes sin nombre de cada familia: `{ idDeGrupo: cuántos }`. */
export const acompanantesDe = (evento) => Object.fromEntries(Object.entries(evento?.extra?.acompanantes || {})
  .filter(([, n]) => Number.isInteger(n) && n > 0));

/** Un reparto por edades, en raciones de adulto. */
export const enRaciones = ({ ninos, adolescentes, adultos }) =>
  Number((adultos + ninos * RACION_DE_NINO + adolescentes * RACION_DE_ADOLESCENTE).toFixed(1));

/** Los comensales en raciones de adulto, que es lo que se compra cuando el menú
 *  no dice cuánto. */
export const racionesDeLaComida = (datos, evento) => (comensalesDe(evento) ? enRaciones(edadesDe(datos, evento)) : null);

/** Quién come un plato, si se ha dicho en él, o `null`. Deja de valer si `para`
 *  se ha cambiado después sin él. */
export function edadesDelPlato(plato) {
  const dicho = plato.para_edades;
  if (!dicho || !['ninos', 'adolescentes', 'adultos'].every((k) => Number.isInteger(dicho[k]) && dicho[k] >= 0)) return null;
  return paraDeEdades(dicho) === Number(plato.para) ? dicho : null;
}

/** El `para` que se guarda con un reparto. */
export const paraDeEdades = (reparto) => Math.max(1, Math.round(enRaciones(reparto)));

/** «30 adultos, 8 niños y 4 adolescentes», o `null` si son todos adultos. */
export function textoDeEdades({ ninos, adolescentes, adultos }) {
  if (!ninos && !adolescentes) return null;
  const partes = [[adultos, 'adulto', 'adultos'], [ninos, 'niño', 'niños'], [adolescentes, 'adolescente', 'adolescentes']]
    .filter(([n]) => n).map(([n, uno, varios]) => `${n} ${n === 1 ? uno : varios}`);
  return [partes.slice(0, -1).join(', '), partes[partes.length - 1]].filter(Boolean).join(' y ');
}

/** ¿Lleva este evento el bloque de la comida? Por su tipo, o porque lo tuvo y
 *  todavía tiene platos o artículos. */
export const esComida = (datos, evento) => evento.tipo_id === TIPO_COMIDA
  || menuDe(datos, evento.id).length > 0 || articulosDe(datos, evento.id).length > 0;

const primerDia = (evento) => String(evento.inicio || '').slice(0, 10);
const ultimoDia = (evento) => (evento.fin ? String(evento.fin).slice(0, 10) : primerDia(evento));

const sumarDias = (dia, dias) => new Date(Date.parse(`${dia}T00:00:00Z`) + dias * 86400000).toISOString().slice(0, 10);

/** Las comidas de hoy en adelante que tienen compra, por fecha. */
export const comidasConCompra = (datos, hoy) => (datos.eventos || [])
  .filter((e) => activa(e) && ultimoDia(e) >= hoy && articulosDe(datos, e.id).length)
  .sort((a, b) => String(a.inicio).localeCompare(String(b.inicio)));

/** Lo que enseña «Con invitados»: las comidas que vienen, tengan compra o no. */
export const comidasDeLaCesta = (datos, hoy) => (datos.eventos || [])
  .filter((e) => activa(e) && ultimoDia(e) >= hoy && esComida(datos, e))
  .sort((a, b) => String(a.inicio).localeCompare(String(b.inicio)));

export const pendientes = (articulos) => articulos.filter((a) => !estaComprado(a));

/** El número de la cesta: General más las comidas de los próximos siete días. */
export function numeroDeLaCesta(datos, hoy) {
  const limite = sumarDias(hoy, DIAS_DE_LA_CESTA);
  return pendientes(articulosDe(datos)).length + comidasConCompra(datos, hoy)
    .filter((e) => primerDia(e) <= limite)
    .reduce((suma, e) => suma + pendientes(articulosDe(datos, e.id)).length, 0);
}

/** Lo que falta delante y lo comprado detrás; dentro, por nombre. */
const enOrden = (articulos) => [...articulos].sort((a, b) => Number(estaComprado(a)) - Number(estaComprado(b))
  || String(a.nombre).localeCompare(String(b.nombre), 'es'));

export const porSeccion = (articulos) => SECCIONES
  .map((s) => ({ ...s, articulos: enOrden(articulos.filter((a) => (SECCIONES.some((x) => x.id === a.seccion) ? a.seccion : 'otros') === s.id)) }))
  .filter((s) => s.articulos.length);

/** Por plato, en el orden del menú. Lo de varios platos sale bajo cada uno, y
 *  lo de ninguno —o de uno que ya no está— al final. */
export function porPlato(articulos, menu) {
  const grupos = menu.map((p) => ({ id: p.id, nombre: p.nombre, articulos: enOrden(articulos.filter((a) => platosDe(a).includes(p.id))) }));
  const sueltos = articulos.filter((a) => !platosDe(a).some((id) => menu.some((p) => p.id === id)));
  grupos.push({ id: null, nombre: 'Para toda la comida', articulos: enOrden(sueltos) });
  return grupos.filter((g) => g.articulos.length);
}

/** La línea de una lista que ya es ese artículo, lo pendiente antes que lo comprado. */
export function lineaIgual(articulos, nombre) {
  const clave = claveDeNombre(nombre);
  const iguales = articulos.filter((a) => activa(a) && claveDeNombre(a.nombre) === clave);
  return iguales.find((a) => !estaComprado(a)) || iguales[0] || null;
}

/** «Patatas, 2 kg (para asar)». */
export const textoDeArticulo = (a) => [a.nombre, textoDeCantidad(a.cantidad, a.unidad)].filter(Boolean).join(', ')
  + (a.nota ? ` (${a.nota})` : '');

/** Lo que falta de una lista, por secciones, para mandárselo a alguien. */
export const textoParaCompartir = (titulo, articulos) => [
  titulo,
  ...porSeccion(pendientes(articulos)).map((s) => [`${s.nombre}:`, ...s.articulos.map((a) => `- ${textoDeArticulo(a)}`)].join('\n')),
].join('\n\n');
