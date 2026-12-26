/**
 * El sitio que deja el teclado (`specs/aplicacion-nativa.md` §3).
 *
 * iOS no encoge la página al abrirlo: la sube entera para enseñar el campo, y se
 * iban la cabecera por arriba y la barra de pestañas encima de las teclas. Aquí
 * la aplicación se ciñe a lo que se ve, y la raíz lleva `data-teclado`, que es lo
 * que esconde la barra de pestañas.
 */

/** Menos que esto no es un teclado: son las barras de Safari o su fila de atajos. */
const LO_MENOS = 150;

/** Dónde poner la aplicación con lo que se ve, o `null` si no hay teclado. */
export function sitioConTeclado({ alto, visible, desde, escala = 1 }) {
  if (Math.abs(escala - 1) > 0.01 || alto - visible < LO_MENOS) return null;
  return { top: Math.max(0, Math.round(desde)), alto: Math.round(visible) };
}

/** Deja a la vista el campo en el que se escribe, sin mover nada si ya lo está. */
function ensenarCampo() {
  const campo = document.activeElement;
  const caja = campo?.closest('.desplazador');
  if (!caja) return;
  const [suya, vista] = [campo.getBoundingClientRect(), caja.getBoundingClientRect()];
  const falta = suya.bottom + 12 - vista.bottom;
  if (falta > 0) caja.scrollTop += Math.min(falta, suya.top - vista.top);
}

export function atenderTeclado(aplicacion) {
  const visible = globalThis.visualViewport;
  if (!visible) return;
  const raiz = document.documentElement;
  const cenir = () => {
    const sitio = sitioConTeclado({
      alto: raiz.clientHeight, visible: visible.height, desde: visible.pageTop, escala: visible.scale,
    });
    const estaba = raiz.dataset.teclado === 'si';
    raiz.dataset.teclado = sitio ? 'si' : 'no';
    aplicacion.style.top = sitio ? `${sitio.top}px` : '';
    aplicacion.style.height = sitio ? `${sitio.alto}px` : '';
    if (sitio && !estaba) ensenarCampo();
  };
  visible.addEventListener('resize', cenir);
  visible.addEventListener('scroll', cenir);
}
