/**
 * La conversación con la que se afina una receta: una barra al pie de su
 * formulario, con lo hablado justo encima (`specs/propuesta-afinar-la-receta.html`,
 * A1 · D1). Aquí está solo lo que se ve; qué se pide y qué se aplica lo decide
 * quien la pone (`abrirFormularioReceta`).
 */
import { botonIcono, crecerConTexto, el, icono, vaciar } from '../ui.js';
import { toque } from '../native.js';

const ALTURAS = ['cerrada', 'media', 'entera'];

/**
 * - `alPedir(texto, dicho)`: lo que se pide y cómo se enseña.
 * - `estado()`: `{ marcador, atajos, siempre }`, los atajos como `{ texto, pide }`,
 *   y con `siempre` se ven aunque no se haya hablado todavía.
 */
export function conversacion(capa, { alPedir, estado }) {
  const hilo = el('div', { class: 'afinar-hilo', role: 'log', 'aria-label': 'Lo hablado sobre la receta' });
  const atajos = el('div', { class: 'afinar-atajos' });
  const cuadro = el('textarea', {
    rows: '1', maxlength: '300', autocomplete: 'off', enterkeyhint: 'send', 'aria-label': 'Qué cambiarías',
  });
  const enviar = botonIcono('arriba', { etiqueta: 'Pedírselo a la IA', onclick: () => mandar() });
  const asa = el('button', { class: 'afinar-asa', type: 'button' });
  const nodo = el('div', { class: 'afinar', 'data-altura': 'cerrada' }, [
    asa, hilo, atajos, el('div', { class: 'afinar-escribir' }, [cuadro, enviar]),
  ]);
  const medir = crecerConTexto(cuadro);
  let ocupada = false;

  const poner = (altura) => {
    nodo.dataset.altura = altura;
    asa.setAttribute('aria-label', altura === 'entera' ? 'Bajar la conversación' : 'Subir la conversación');
    hilo.scrollTop = hilo.scrollHeight;
  };
  const abrir = () => { if (nodo.dataset.altura === 'cerrada') poner('media'); };

  // El asa se toca o se arrastra: arriba enseña más, abajo menos.
  let desde = null;
  const cambiar = (paso) => {
    const donde = ALTURAS.indexOf(nodo.dataset.altura) + paso;
    poner(ALTURAS[Math.max(0, Math.min(ALTURAS.length - 1, donde))]);
    if (nodo.dataset.altura === 'cerrada') cuadro.blur();
  };
  asa.addEventListener('pointerdown', (e) => { desde = e.clientY; asa.setPointerCapture?.(e.pointerId); });
  asa.addEventListener('pointercancel', () => { desde = null; });
  asa.addEventListener('click', (e) => {
    const cuanto = desde === null ? 0 : e.clientY - desde;
    desde = null;
    toque();
    if (Math.abs(cuanto) > 14) cambiar(cuanto < 0 ? 1 : -1);
    else if (nodo.dataset.altura === 'entera') poner('media');
    else cambiar(1);
  });

  const actualizar = () => {
    const { marcador, atajos: cuales, siempre } = estado();
    cuadro.placeholder = marcador;
    cuadro.setAttribute('aria-label', marcador);
    nodo.dataset.siempre = siempre ? 'si' : 'no';
    nodo.dataset.hablada = hilo.childElementCount ? 'si' : 'no';
    enviar.disabled = ocupada || !cuadro.value.trim();
    vaciar(atajos).append(...cuales.map((a) => el('button', {
      class: 'boton-mini', type: 'button', disabled: ocupada, onclick: () => { toque(); abrir(); alPedir(a.pide ?? a.texto, a.texto); },
    }, [a.destello ? icono('destello') : null, a.texto])));
  };
  const mandar = () => {
    const texto = cuadro.value.trim();
    if (!texto || ocupada) return;
    toque();
    abrir();
    // El teclado se recoge: lo que toca ahora es ver cambiar la receta.
    if (matchMedia('(pointer: coarse)').matches) cuadro.blur();
    alPedir(texto, texto);
  };
  cuadro.addEventListener('input', actualizar);
  cuadro.addEventListener('focus', abrir);
  cuadro.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); mandar(); }
  });

  const anadir = (burbuja) => {
    hilo.append(burbuja);
    actualizar();
    hilo.scrollTop = hilo.scrollHeight;
    return burbuja;
  };

  // Con el teclado abierto la pantalla visible es más corta que la capa, y la
  // barra quedaría debajo: la capa se ciñe a lo que se ve.
  const visible = globalThis.visualViewport;
  const cenir = () => {
    if (!capa.nodo.isConnected || !nodo.isConnected) {
      if (colocada) { visible.removeEventListener('resize', cenir); visible.removeEventListener('scroll', cenir); }
      capa.nodo.style.top = '';
      capa.nodo.style.bottom = '';
      return;
    }
    colocada = true;
    const caja = capa.nodo.parentElement.getBoundingClientRect();
    const falta = caja.bottom - (visible.offsetTop + visible.height);
    const teclado = visible.scale === 1 && falta > 60;
    capa.nodo.style.top = teclado ? `${Math.max(0, visible.offsetTop - caja.top)}px` : '';
    capa.nodo.style.bottom = teclado ? `${falta}px` : '';
    nodo.dataset.teclado = teclado ? 'si' : 'no';
    hilo.scrollTop = hilo.scrollHeight;
  };
  let colocada = false;
  visible?.addEventListener('resize', cenir);
  visible?.addEventListener('scroll', cenir);

  capa.desplazador.after(nodo);
  poner('cerrada');
  actualizar();

  return {
    nodo,
    actualizar,
    abrir,
    enfocar: () => cuadro.focus({ preventScroll: true }),
    vaciarCuadro: () => { cuadro.value = ''; medir(); actualizar(); },
    devolver: (texto) => { if (!cuadro.value.trim()) { cuadro.value = texto; medir(); } actualizar(); },
    ocupar: (si) => { ocupada = si; nodo.dataset.ocupada = si ? 'si' : 'no'; actualizar(); },
    mio: (texto) => anadir(el('p', { class: 'afinar-mio', texto })),
    /** Lo que contesta la IA. `alDeshacer` lleva su icono, y `opciones` son
     *  respuestas de un toque a lo que pregunta. */
    suyo: (texto, { alDeshacer = null, opciones = [], pensando = false } = {}) => {
      const burbuja = el('div', { class: 'afinar-suyo', 'data-pensando': pensando ? 'si' : 'no' }, [
        el('p', { texto }),
        alDeshacer ? botonIcono('deshacer', { etiqueta: 'Deshacer este cambio', onclick: () => { toque(); alDeshacer(); } }) : null,
      ]);
      if (opciones.length) {
        burbuja.append(el('div', { class: 'afinar-opciones' }, opciones.map((o) => el('button', {
          class: 'boton-mini', type: 'button', onclick: () => { if (!ocupada) { toque(); alPedir(o, o); } },
        }, [o]))));
      }
      return anadir(burbuja);
    },
    /** La línea de lo deshecho, con su vuelta atrás. */
    deshecho: (texto, alRehacer) => anadir(el('div', { class: 'afinar-deshecho' }, [
      el('span', { texto }), botonIcono('rehacer', { etiqueta: 'Rehacer lo deshecho', onclick: () => { toque(); alRehacer(); } }),
    ])),
    reponer: (nodos) => { nodos.forEach(anadir); },
  };
}

/** La misma barra donde la receta solo se lee: abre el formulario ya hablando. */
export const barraParaAfinar = (capa, alTocar) => capa.desplazador.after(el('div', { class: 'afinar', 'data-altura': 'cerrada' }, [
  el('div', { class: 'afinar-escribir' }, [
    el('button', { class: 'afinar-abrir', type: 'button', onclick: () => { toque(); alTocar(); } }, [icono('destello'), 'Qué cambiarías']),
  ]),
]));
