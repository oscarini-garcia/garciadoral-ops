/**
 * Las pantallas que entran por la derecha, una encima de otra, y el menú del
 * «+».
 *
 * Es cómo se navega desde la 2.1 (specs/aplicacion-nativa.md §2): **lo que se
 * mira es una pantalla y lo que se rellena es una hoja**. Antes todo era una
 * hoja y cada una sustituía a la anterior, de modo que abrir la compra desde una
 * cena perdía la cena y volver era un botón distinto en cada sitio.
 *
 * Las pantallas se apilan sobre la pestaña y por encima de nada más: la barra de
 * abajo se sigue viendo, y tocarla vacía la pila. Se vuelve con «‹» o arrastrando
 * desde el borde izquierdo, y lo de debajo se repinta antes de asomar, así que
 * nunca se ve lo de antes de guardar.
 */
import { agruparCampos, cerrarDeslizada, cerrarHoja, el, hayHojaAbierta, icono, vaciar } from './ui.js';

const DURACION = 320;
const capas = [];
/** La pantalla que se está repintando: quien abra ahora, escribe en ella. */
let repintando = null;
let alCambiar = () => {};

const pila = () => document.getElementById('pila');
const raiz = () => document.getElementById('raiz');
const sinMovimiento = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Quién se entera de que la pila ha cambiado, para la cabecera de la raíz. */
export const alCambiarLaPila = (aviso) => { alCambiar = aviso; };

export const hayPantallaAbierta = () => capas.length > 0;
const cima = () => capas[capas.length - 1] || null;

/**
 * Abre una pantalla, con la misma forma que `abrirHoja`: un título, quien la
 * llena y sus verbos, que aquí van en la barra.
 *
 * - `clave` dice qué es. Abrir la que ya está en la pila la reescribe en su
 *   sitio y quita lo que tenga encima, que es lo que hace que volver a abrir un
 *   detalle después de tocar algo no lo apile dos veces.
 * - `otraVez` la vuelve a abrir desde cero. Es cómo se repinta: si al
 *   intentarlo resulta que lo que enseñaba ya no existe, la pantalla se va.
 * - `viva` es para la que se escribe sobre la marcha y sabe conservar lo que se
 *   está tecleando: esa se repinta también con cada cambio de los datos.
 */
export function abrirPantalla(titulo, construir, acciones = [], { clave = titulo, otraVez = null, viva = false, subcabecera = null } = {}) {
  let capa = repintando;
  let entra = false;
  let encima = [];

  if (!capa) {
    if (hayHojaAbierta()) cerrarHoja();
    const donde = capas.findIndex((c) => c.clave === clave);
    if (donde >= 0) {
      encima = capas.splice(donde + 1);
      capa = capas[donde];
    } else {
      capa = { nodo: el('section', { class: 'capa', role: 'region' }) };
      capa.anterior = capas.length ? cima().titulo : null;
      entra = true;
    }
  }
  repintando = null;
  const arriba = capa.desplazador?.scrollTop || 0;
  Object.assign(capa, { clave, titulo, otraVez, viva, hecha: true });

  const cuerpo = el('div', { class: 'hoja-seccion capa-cuerpo' });
  const desplazador = el('div', { class: 'desplazador' }, [
    el('h1', { class: 'titulo-pantalla', texto: titulo }),
    subcabecera ? el('div', { class: 'subcabecera' }, [subcabecera]) : null,
    cuerpo,
  ]);
  const barra = el('div', { class: 'barra' }, [
    el('div', { class: 'barra-lado' }, [
      el('button', { class: 'barra-verbo barra-volver', type: 'button', onclick: () => volver(), 'aria-label': 'Volver' }, [icono('izquierda'), 'Volver']),
    ]),
    el('p', { class: 'barra-titulo', 'aria-hidden': 'true', texto: titulo }),
    el('div', { class: 'barra-lado barra-derecha' }, [].concat(acciones).filter(Boolean)),
  ]);

  capa.nodo.setAttribute('aria-label', titulo);
  capa.nodo.classList.remove('con-aparte');
  vaciar(capa.nodo).append(barra, desplazador, bordeDeVolver());
  capa.cuerpo = cuerpo;
  capa.desplazador = desplazador;
  encogerTitulo(desplazador, barra);

  construir(cuerpo, capa);
  agruparCampos(cuerpo);

  if (entra) entrar(capa);
  else desplazador.scrollTop = arriba;
  // Estaba debajo de otras, así que estaba escondida: se vuelve a ella.
  if (encima.length) {
    const sale = encima.pop();
    encima.forEach((c) => c.nodo.remove());
    alCambiar();
    salir(sale, capa.nodo);
  }
  return cuerpo;
}

function entrar(capa) {
  cerrarDeslizada();
  const debajo = cima()?.nodo || raiz();
  capas.push(capa);
  pila().append(capa.nodo);
  alCambiar();
  if (sinMovimiento()) { esconder(debajo); return; }
  mover(capa.nodo, 100);
  forzar(capa.nodo);
  animar(capa.nodo, 0);
  animar(debajo, -28);
  // Solo se esconde si nadie ha vuelto mientras entraba.
  setTimeout(() => { if (capas.includes(capa)) esconder(debajo); }, DURACION);
}

/** Quita la de arriba y enseña la de debajo, ya repintada. */
export function volver({ desde = 0 } = {}) {
  const capa = capas.pop();
  if (!capa) return;
  repintarLaCima();
  alCambiar();
  salir(capa, cima()?.nodo || raiz(), desde);
}

/** Una pantalla que se va por la derecha y descubre la de debajo. */
function salir(capa, debajo, desde = 0) {
  mostrar(debajo);
  if (sinMovimiento()) { capa.nodo.remove(); mover(debajo, 0); return; }
  if (!desde) { mover(debajo, -28); forzar(debajo); }
  animar(debajo, 0);
  animar(capa.nodo, 100);
  capa.nodo.inert = true;
  setTimeout(() => capa.nodo.remove(), DURACION);
}

/** Cierra lo que haya encima: la hoja si hay una abierta, y si no la pantalla. */
export function cerrar() {
  if (hayHojaAbierta()) cerrarHoja();
  else volver();
}

/** Deja solo la pestaña, sin animar: es lo que hace cambiar de sección. */
export function vaciarPila() {
  if (hayHojaAbierta()) cerrarHoja();
  while (capas.length) capas.pop().nodo.remove();
  mostrar(raiz());
  mover(raiz(), 0);
  alCambiar();
}

/**
 * Repinta la pantalla de arriba. Con `soloVivas`, solo la que sabe conservar lo
 * que se está escribiendo: es la vuelta que da cada sincronización, y quien esté
 * a media frase en un comentario no puede perderla porque otro haya marcado algo.
 */
export function repintarLaCima({ soloVivas = false } = {}) {
  let capa = cima();
  while (capa) {
    if (soloVivas && !capa.viva) return;
    if (!capa.otraVez) return;
    capa.hecha = false;
    repintando = capa;
    try { capa.otraVez(); } finally { repintando = null; }
    if (capa.hecha) return;
    // Lo que enseñaba ya no existe: se va sin animación y se mira la siguiente.
    capas.splice(capas.indexOf(capa), 1);
    capa.nodo.remove();
    mostrar(cima()?.nodo || raiz());
    mover(cima()?.nodo || raiz(), 0);
    alCambiar();
    capa = cima();
  }
}

/** El título grande se va con la lista y aparece pequeño en la barra. */
export function encogerTitulo(desplazador, barra) {
  const mirar = () => {
    const titulo = desplazador.querySelector('.titulo-pantalla');
    const limite = titulo ? titulo.offsetHeight - 6 : 0;
    barra.dataset.encogida = desplazador.scrollTop > Math.max(limite, 4) ? 'si' : 'no';
  };
  desplazador.addEventListener('scroll', mirar, { passive: true });
  mirar();
}

// ------------------------------------------------------------- Movimiento --

function mover(nodo, porcentaje) {
  nodo.style.transition = 'none';
  nodo.style.transform = porcentaje ? `translateX(${porcentaje}%)` : '';
}
const forzar = (nodo) => nodo.getBoundingClientRect();
function animar(nodo, porcentaje) {
  nodo.style.transition = `transform ${DURACION}ms cubic-bezier(.32,.72,0,1)`;
  nodo.style.transform = porcentaje ? `translateX(${porcentaje}%)` : 'translateX(0)';
}
function esconder(nodo) { nodo.style.visibility = 'hidden'; nodo.inert = true; }
function mostrar(nodo) { nodo.style.visibility = ''; nodo.inert = false; }

/**
 * La franja del borde izquierdo que se arrastra para volver.
 *
 * Es un elemento y no un escuchador en toda la pantalla porque tiene que
 * quedarse el dedo desde el primer punto (`touch-action: none`): si no, el
 * navegador se lo lleva para desplazar y el gesto se corta a la mitad.
 */
function bordeDeVolver() {
  const borde = el('div', { class: 'borde-volver', 'aria-hidden': 'true' });
  let inicio = null;
  let antes = null;
  borde.addEventListener('pointerdown', (evento) => {
    if (!evento.isPrimary || !cima()) return;
    inicio = evento.clientX;
    antes = { x: evento.clientX, t: evento.timeStamp, v: 0 };
    borde.setPointerCapture(evento.pointerId);
    mostrar(capas[capas.length - 2]?.nodo || raiz());
  });
  borde.addEventListener('pointermove', (evento) => {
    if (inicio === null) return;
    const ancho = pila().offsetWidth || 1;
    const parte = Math.min(100, Math.max(0, ((evento.clientX - inicio) / ancho) * 100));
    const paso = evento.timeStamp - antes.t;
    if (paso > 0) antes = { x: evento.clientX, t: evento.timeStamp, v: (evento.clientX - antes.x) / paso };
    mover(cima().nodo, parte || 0.001);
    mover(capas[capas.length - 2]?.nodo || raiz(), -28 + parte * 0.28);
  });
  const soltar = (evento) => {
    if (inicio === null) return;
    const recorrido = evento.clientX - inicio;
    const debajo = capas[capas.length - 2]?.nodo || raiz();
    inicio = null;
    if (evento.type === 'pointerup' && (recorrido > pila().offsetWidth * 0.35 || (recorrido > 30 && antes.v > 0.4))) {
      volver({ desde: recorrido });
      return;
    }
    const capa = cima();
    animar(capa.nodo, 0);
    animar(debajo, -28);
    setTimeout(() => { if (cima() === capa) esconder(debajo); }, DURACION);
  };
  borde.addEventListener('pointerup', soltar);
  borde.addEventListener('pointercancel', soltar);
  return borde;
}

// --------------------------------------------------------------- El menú --

/**
 * El menú corto del «+», colgado de su botón. Con una sola cosa que ofrecer no
 * hay menú: se hace.
 */
export function abrirMenu(ancla, opciones) {
  const utiles = opciones.filter(Boolean);
  if (!utiles.length) return;
  if (utiles.length === 1) { utiles[0].accion(); return; }

  const cerrarMenu = () => {
    document.removeEventListener('keydown', alEscapar);
    fondo.remove();
    ancla?.focus?.({ preventScroll: true });
  };
  const alEscapar = (evento) => { if (evento.key === 'Escape') cerrarMenu(); };
  const menu = el('div', { class: 'menu', role: 'menu' }, utiles.map((opcion) => el('button', {
    class: 'menu-opcion', type: 'button', role: 'menuitem',
    onclick: (evento) => { evento.stopPropagation(); cerrarMenu(); opcion.accion(); },
  }, [
    el('span', { texto: opcion.texto }),
    opcion.emoji ? el('span', { class: 'menu-emoji', 'aria-hidden': 'true', texto: opcion.emoji }) : null,
  ])));
  const fondo = el('div', { class: 'menu-fondo', onclick: cerrarMenu }, [menu]);

  const caja = ancla?.getBoundingClientRect?.();
  if (caja) {
    menu.style.top = `${caja.bottom + 6}px`;
    menu.style.right = `${Math.max(10, window.innerWidth - caja.right)}px`;
  }
  document.body.append(fondo);
  document.addEventListener('keydown', alEscapar);
  menu.querySelector('button').focus({ preventScroll: true });
}
