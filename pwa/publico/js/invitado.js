/**
 * La página que abre un invitado: un evento en solo lectura, sin cuenta y sin la aplicación.
 *
 * `specs/pagina-para-invitados.md` §2. Portada, y a un toque el menú, lo
 * que trae él, quién viene y cada receta. La credencial va detrás de `#`, que es lo único que no
 * viaja al pedir la página, y se manda en la cabecera. Se vuelve a pedir cada
 * vez que se mira: quien la dejó abierta tiene que ver lo de ahora.
 */
import { el, vaciar } from './ui.js';
import { formatearFechaLarga, formatearHora, parsearMomento } from './semana.js';
import { PARTES } from './compra-reglas.js';
import { lineasDe } from './receta-cantidades.js';
import { partirEmoji } from './modelo.js';

const raiz = document.getElementById('pagina');
let pagina = null;
let fallo = null;
let api = null;

const donde = () => history.state || { en: 'portada' };
const ir = (en, plato = null) => { history.pushState({ en, plato }, ''); pintar(true); };
const boton = (texto, onclick, clase = 'principal') => el('button', { class: clase, type: 'button', onclick }, [texto]);

export function cuandoEs({ inicio, fin, jornada_completa: entero }) {
  const de = parsearMomento(inicio);
  const a = fin ? parsearMomento(fin) : null;
  if (a && String(fin).slice(0, 10) !== String(inicio).slice(0, 10)) return [`Del ${formatearFechaLarga(de)}`, `al ${formatearFechaLarga(a)}`];
  const dia = formatearFechaLarga(de);
  return [dia[0].toUpperCase() + dia.slice(1), entero ? null : formatearHora(de)];
}

const loSuyo = () => pagina.menu.map((p, i) => ({ ...p, i })).filter((p) => p.tuyo);
const queTrae = () => (pagina.para.length !== 1 ? 'Qué traéis' : 'Qué traes');

function portada() {
  const cara = partirEmoji(pagina.titulo);
  const varios = pagina.para.length !== 1;
  const nombres = pagina.quien.find((q) => q.tuyo)?.nombres;
  document.title = cara.resto;
  return [
    el('div', { class: 'portada' }, [
      el('span', { class: 'emoji', 'aria-hidden': 'true', texto: cara.emoji || pagina.emoji || '' }),
      el('p', { class: 'hola', texto: `${nombres ? `${nombres}, ` : ''}${varios ? 'os' : 'te'} esperamos`.replace(/^./, (l) => l.toUpperCase()) }),
      el('h1', { tabindex: '-1', texto: cara.resto }),
      ...cuandoEs(pagina).filter(Boolean).map((t) => el('p', { class: 'cuando', texto: t })),
      pagina.ubicacion ? el('p', { class: 'sitio', texto: pagina.ubicacion }) : null,
    ]),
    el('div', { class: 'botones' }, [
      pagina.menu.length ? boton('Ver el menú', () => ir('menu')) : null,
      loSuyo().length ? boton(queTrae(), () => ir('traes'), 'suave') : null,
      pagina.quien.length ? boton('Quién viene', () => ir('quien'), pagina.menu.length ? 'segundo' : 'principal') : null,
    ]),
  ];
}

const volver = () => boton('‹ Volver', () => history.back(), 'volver');
const titulo = (texto) => el('h2', { tabindex: '-1', texto });

/** Los platos en una lista; el que tiene receta, la abre. `pieDe` es la segunda línea. */
const listaDePlatos = (platos, pieDe, senalar) => el('ul', { class: 'lista' }, platos.map((p) => {
  const pie = pieDe(p);
  const dentro = [
    el('span', {}, [p.nombre, pie ? el('small', { texto: pie }) : null]),
    p.receta ? el('i', { texto: 'Receta ›' }) : null,
  ];
  const tuyo = { 'data-tuyo': senalar && p.tuyo ? 'si' : null };
  return el('li', {}, [p.receta
    ? el('button', { class: 'fila', type: 'button', ...tuyo, onclick: () => ir('receta', p.i) }, dentro)
    : el('div', { class: 'fila', ...tuyo }, dentro)]);
}));

const traes = () => [volver(), titulo(queTrae()), listaDePlatos(loSuyo(), (p) => p.cantidad, false)];

function menu() {
  const deParte = (parte) => pagina.menu.map((p, i) => ({ ...p, i })).filter((p) => p.parte === parte.id);
  return [volver(), titulo('El menú'), ...PARTES.map((parte) => [parte, deParte(parte)]).filter(([, platos]) => platos.length)
    .flatMap(([parte, platos]) => [
      el('h3', { texto: parte.nombre }),
      listaDePlatos(platos, (p) => [p.cantidad, p.trae || 'Lo pone la casa'].filter(Boolean).join(' · '), true),
    ])];
}

function quien() {
  const pie = (q) => (q.casa ? 'En casa' : q.familia);
  return [volver(), titulo('Quién viene'),
    el('ul', { class: 'lista' }, pagina.quien.map((q) => el('li', {}, [
      el('div', { class: 'fila', 'data-tuyo': q.tuyo ? 'si' : null }, [
        el('span', {}, [q.nombres, pie(q) ? el('small', { texto: pie(q) }) : null]),
      ]),
    ]))),
    pagina.comensales ? el('p', { class: 'nota', texto: `Somos ${pagina.comensales}.` }) : null];
}

function receta(plato) {
  const { raciones, ingredientes, pasos } = plato.receta;
  const lista = (nombre, texto, tipo) => {
    const lineas = lineasDe(texto);
    return lineas.length ? [el('h3', { texto: nombre }), el(tipo, { class: 'texto' }, lineas.map((l) => el('li', { texto: l })))] : [];
  };
  return [volver(), titulo(plato.nombre), raciones ? el('p', { class: 'nota', texto: `Para ${raciones}` }) : null,
    ...lista('Ingredientes', ingredientes, 'ul'), ...lista('Pasos', pasos, 'ol')];
}

const cerrada = (texto, detalle, otraVez = null) => [
  el('div', { class: 'portada' }, [el('h1', { tabindex: '-1', texto }), el('p', { class: 'sitio', texto: detalle })]),
  otraVez ? el('div', { class: 'botones' }, [boton('Volver a intentarlo', otraVez)]) : null,
];

function contenido() {
  if (fallo === 'quitado') return cerrada('Este enlace ya no vale', 'Pide otro a quien te lo envió.');
  if (!pagina) return cerrada('No se ha podido abrir', 'Comprueba la conexión.', cargar);
  if (pagina.estado === 'pasado') return cerrada('Esto ya pasó', 'El enlace ya no enseña nada.');
  const { en, plato } = donde();
  if (en === 'menu' && pagina.menu.length) return menu();
  if (en === 'traes' && loSuyo().length) return traes();
  if (en === 'quien') return quien();
  if (en === 'receta' && pagina.menu[plato]?.receta) return receta(pagina.menu[plato]);
  return portada();
}

function pintar(deCero = false) {
  vaciar(raiz).append(...contenido().filter(Boolean));
  if (!deCero) return;
  scrollTo(0, 0);
  raiz.querySelector('h1, h2')?.focus({ preventScroll: true });
}

async function cargar() {
  try {
    api ??= (await (await fetch('/config.json')).json()).api;
    const vista = new URLSearchParams(location.search).get('vista') === 'casa' ? '?vista=casa' : '';
    const respuesta = await fetch(`${api}/api/invitado${vista}`, { headers: { Authorization: `Bearer ${location.hash.slice(1)}` } });
    if (respuesta.status === 401) fallo = 'quitado';
    else if (!respuesta.ok) throw new Error(String(respuesta.status));
    else { pagina = await respuesta.json(); fallo = null; }
  } catch {
    // Con algo ya en pantalla, un fallo de red no lo borra.
    if (pagina) return;
  }
  pintar();
}

addEventListener('popstate', () => pintar(true));
addEventListener('hashchange', () => { pagina = null; cargar(); });
document.addEventListener('visibilitychange', () => { if (!document.hidden) cargar(); });
cargar();
