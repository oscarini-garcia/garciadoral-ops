/**
 * La receta como texto que se corrige tocándolo (`specs/propuesta-receta-en-texto.html`,
 * A1 · B1 · C1): se lee sin recuadros, y al tocar una línea se escribe ahí mismo.
 *
 * Las dos piezas se usan igual: `value` lo lee y lo pone, `senalar(antes)` pinta
 * lo que es distinto y dice si lo hay, `quitarSenal()` lo deja como texto, y
 * `alEscribir` avisa de lo que se corrige a mano.
 */
import { crecerConTexto, el, vaciar } from '../ui.js';
import { lineasDe } from '../receta-cantidades.js';
import { cambiosDeLineas, partesDe } from '../receta-cambios.js';

const nodosDe = (partes) => partes.map(({ texto, que }) => (que === 'igual' ? texto
  : el(que === 'nuevo' ? 'ins' : 'del', { texto })));

/** A qué letra corresponde el punto tocado, contando solo lo que no está tachado. */
function letraEn(nodo, evento) {
  if (!evento?.clientX || nodo.querySelector('del')) return null;
  const donde = document.caretPositionFromPoint?.(evento.clientX, evento.clientY);
  const rango = donde ? null : document.caretRangeFromPoint?.(evento.clientX, evento.clientY);
  const [contenedor, letra] = donde ? [donde.offsetNode, donde.offset] : [rango?.startContainer, rango?.startOffset];
  if (!contenedor || !nodo.contains(contenedor)) return null;
  const hasta = document.createRange();
  hasta.setStart(nodo, 0);
  hasta.setEnd(contenedor, letra);
  return hasta.toString().length;
}

/** Una línea que se lee y, al tocarla, se escribe en su sitio. */
function linea({ clase = '', etiqueta, alTocar }) {
  const nodo = el('div', {
    class: `rt-linea ${clase}`, role: 'button', tabindex: '0', 'aria-label': etiqueta,
    onclick: (evento) => alTocar(letraEn(nodo, evento)),
    onkeydown: (evento) => {
      if (evento.key !== 'Enter' && evento.key !== ' ') return;
      evento.preventDefault();
      alTocar(null);
    },
  });
  return nodo;
}

/**
 * Cambia `nodo` por un cuadro del mismo aspecto mientras se escribe. Todo se va
 * guardando al teclear, no al salir: en el iPhone tocar «Volver» no siempre
 * quita antes el foco.
 */
function escribirEn(nodo, { valor, etiqueta, tope, teclado, marcador, letra = null, saltos = false, alCambiar, alSeguir, alBorrar, alAcabar }) {
  const cuadro = el('textarea', {
    class: `rt-escribe ${nodo.className.replace('rt-linea', '')}`, rows: '1', maxlength: tope, inputmode: teclado,
    placeholder: marcador, 'aria-label': etiqueta, enterkeyhint: saltos ? 'enter' : alSeguir ? 'next' : 'done',
  });
  cuadro.value = valor;
  let fuera = false;
  const acabar = () => {
    if (fuera) return;
    fuera = true;
    cuadro.replaceWith(nodo);
    alAcabar?.(cuadro.value);
  };
  cuadro.addEventListener('input', () => alCambiar(cuadro.value));
  cuadro.addEventListener('blur', acabar);
  cuadro.addEventListener('keydown', (evento) => {
    if (evento.isComposing) return;
    if (evento.key === 'Escape') {
      evento.stopPropagation();
      cuadro.value = valor;
      alCambiar(valor);
      acabar();
      nodo.focus({ preventScroll: true });
    } else if (evento.key === 'Enter' && !saltos) {
      evento.preventDefault();
      const seguir = alSeguir && cuadro.value.trim();
      acabar();
      if (seguir) alSeguir();
    } else if (evento.key === 'Backspace' && !cuadro.value && alBorrar) {
      evento.preventDefault();
      acabar();
      alBorrar();
    }
  });
  const medir = crecerConTexto(cuadro);
  nodo.replaceWith(cuadro);
  medir();
  cuadro.focus({ preventScroll: true });
  const donde = letra ?? cuadro.value.length;
  cuadro.setSelectionRange(donde, donde);
  const caja = cuadro.closest('.desplazador')?.getBoundingClientRect();
  if (caja && cuadro.getBoundingClientRect().bottom > caja.bottom) cuadro.scrollIntoView({ block: 'center' });
}

/** Un dato suelto: el nombre, los minutos, la nota. `sufijo` se lee y no se escribe. */
export function dato({ valor = '', etiqueta, marcador, clase = '', sufijo = '', tope, teclado, saltos = false, alEscribir = () => {}, alDejar = () => {} }) {
  let value = String(valor ?? '');
  let partes = null;
  const nodo = linea({
    clase, etiqueta, alTocar: (letra) => escribirEn(nodo, {
      valor: value, etiqueta, tope, teclado, saltos, marcador, letra: letra === null ? null : Math.min(letra, value.length),
      alCambiar: (texto) => { value = texto; partes = null; caja.dataset.puesto = texto.trim(); alEscribir(); },
      alAcabar: () => { pintar(); alDejar(); },
    }),
  });
  const caja = el('div', { class: 'rt-dato' }, [nodo]);
  function pintar() {
    const hay = value.trim();
    caja.dataset.puesto = hay;
    nodo.dataset.vacia = hay || partes ? 'no' : 'si';
    vaciar(nodo).append(...(partes ? nodosDe(partes) : [hay || marcador]), ...(hay && sufijo ? [sufijo] : []));
    nodo.setAttribute('aria-label', hay ? `${etiqueta}: ${hay}${sufijo}` : `${etiqueta}, sin poner`);
  }
  pintar();
  return {
    nodo: caja,
    get value() { return value; },
    set value(nuevo) { value = String(nuevo ?? ''); partes = null; pintar(); },
    senalar(antes) {
      const distinto = antes.trim() !== value.trim();
      partes = distinto ? partesDe(antes.trim(), value.trim()) : null;
      pintar();
      return distinto;
    },
    quitarSenal() { partes = null; pintar(); },
    focus: () => nodo.click(),
  };
}

/** Los ingredientes o los pasos, una línea cada uno. Intro abre la siguiente, y
 *  vaciar una la quita. */
export function lineas({ valor = '', etiqueta, anadir, marcador, numeradas = false, tope = 600, alEscribir = () => {} }) {
  let filas = [];
  const lista = el(numeradas ? 'ol' : 'ul', { class: 'rt-lista' });
  const mas = el('button', { class: 'enlace-discreto rt-anadir', type: 'button', onclick: () => abrir(filas.length) }, [anadir]);
  const nodo = el('div', {}, [lista, mas]);
  const texto = () => lineasDe(filas.filter((f) => !f.quitada).map((f) => f.texto).join('\n')).join('\n');
  const apuntar = () => { nodo.dataset.puesto = texto(); };
  const poner = (nuevas) => { filas = nuevas; pintar(); };
  const deTexto = (t) => lineasDe(t).map((una) => ({ texto: una }));

  const filaDe = (fila) => {
    if (fila.quitada) return el('li', { class: 'rt-quitada' }, nodosDe(fila.partes));
    fila.nodo = linea({ etiqueta: `${etiqueta}: ${fila.texto}`, alTocar: (letra) => escribir(fila, letra) });
    fila.nodo.append(...(fila.partes ? nodosDe(fila.partes) : [fila.texto]));
    return el('li', {}, [fila.nodo]);
  };
  function pintar() {
    vaciar(lista).append(...filas.map(filaDe));
    apuntar();
  }
  function abrir(donde) {
    const fila = { texto: '' };
    filas.splice(donde, 0, fila);
    lista.insertBefore(filaDe(fila), lista.children[donde] || null);
    escribir(fila);
  }
  function escribir(fila, letra = null) {
    escribirEn(fila.nodo, {
      valor: fila.texto, etiqueta, marcador, tope: undefined, letra,
      alCambiar: (nuevo) => { fila.texto = nuevo; fila.partes = null; apuntar(); alEscribir(); },
      alSeguir: () => abrir(filas.indexOf(fila.ultima || fila) + 1),
      alBorrar: () => { const antes = filas.slice(0, fila.donde).reverse().find((f) => !f.quitada); if (antes) escribir(antes); },
      alAcabar: () => {
        const donde = filas.indexOf(fila);
        if (donde < 0) return;
        fila.donde = donde;
        // Pegar varias líneas en una las reparte; dejarla vacía la quita.
        const suyas = lineasDe(fila.texto).map((una) => una.slice(0, tope));
        const li = fila.nodo.parentElement;
        const nuevas = suyas.map((una) => (suyas.length === 1 ? Object.assign(fila, { texto: una }) : { texto: una }));
        fila.ultima = nuevas.at(-1);
        filas.splice(donde, 1, ...nuevas);
        li.replaceWith(...nuevas.map(filaDe));
        apuntar();
      },
    });
  }
  poner(deTexto(valor));
  return {
    nodo,
    get value() { return texto(); },
    set value(nuevo) { poner(deTexto(nuevo)); },
    senalar(antes) {
      const nuevas = cambiosDeLineas(antes, texto(), { reescritas: numeradas });
      poner(nuevas);
      return nuevas.some((f) => f.partes);
    },
    quitarSenal() { poner(deTexto(texto())); },
    focus: () => abrir(filas.length),
  };
}
