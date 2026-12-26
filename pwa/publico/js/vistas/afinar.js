/**
 * La conversación con la que se afina una receta: una barra al pie de ella, con lo hablado justo encima (`specs/propuesta-afinar-la-receta.html`,
 * A1 · D1). Aquí está solo lo que se ve; qué se pide y qué se aplica lo decide
 * quien la pone (`abrirReceta`).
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

  // Al cambiar de alto —se abre el teclado, crece el cuadro— sigue a la vista lo último.
  globalThis.ResizeObserver && new ResizeObserver(() => { hilo.scrollTop = hilo.scrollHeight; }).observe(hilo);

  capa.desplazador.after(nodo);
  poner('cerrada');
  actualizar();

  return {
    nodo,
    actualizar,
    abrir,
    vaciarCuadro: () => { cuadro.value = ''; medir(); actualizar(); },
    devolver: (texto) => { if (!cuadro.value.trim()) { cuadro.value = texto; medir(); } actualizar(); },
    ocupar: (si) => { ocupada = si; nodo.dataset.ocupada = si ? 'si' : 'no'; actualizar(); },
    mio: (texto) => anadir(el('p', { class: 'afinar-mio', texto })),
    /** Lo que contesta la IA. `alDeshacer` lleva su icono, y `opciones` son
     *  respuestas de un toque a lo que pregunta. */
    suyo: (texto, { alDeshacer = null, opciones = [] } = {}) => {
      const burbuja = el('div', { class: 'afinar-suyo' }, [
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
    /** Mientras contesta: tres puntos que se mueven y, si tarda, los segundos que
     *  lleva. Quien la pide la quita. */
    pensando: () => {
      const cuanto = el('span', { class: 'afinar-segundos', 'aria-hidden': 'true' });
      const burbuja = el('div', { class: 'afinar-suyo afinar-pensando' }, [
        'Pensando', el('span', { class: 'afinar-puntos', 'aria-hidden': 'true' }, [el('i'), el('i'), el('i')]), cuanto,
      ]);
      const inicio = Date.now();
      const reloj = setInterval(() => {
        if (!burbuja.isConnected) { clearInterval(reloj); return; }
        const van = Math.round((Date.now() - inicio) / 1000);
        if (van >= 5) cuanto.textContent = `${van} s`;
      }, 1000);
      return anadir(burbuja);
    },
    /** La línea de lo deshecho, con su vuelta atrás. */
    deshecho: (texto, alRehacer) => anadir(el('div', { class: 'afinar-deshecho' }, [
      el('span', { texto }), botonIcono('rehacer', { etiqueta: 'Rehacer lo deshecho', onclick: () => { toque(); alRehacer(); } }),
    ])),
    reponer: (nodos) => { nodos.forEach(anadir); },
  };
}
