/**
 * Pedirle algo a la IA y esperarlo aunque se cambie de aplicación.
 *
 * iOS corta la conexión en cuanto la aplicación queda detrás. El Worker termina
 * lo encargado y lo guarda (`api/src/encargos.js`), así que aquí basta con
 * volver a pedirlo con el mismo identificador al volver a la pantalla.
 */

const ENTRE_PREGUNTAS = 2000;
const TOPE_DE_FALLOS = 5;
/** Con la pantalla delante, a los tres minutos ya no va a llegar. */
const TOPE_DE_PREGUNTAS = 90;

/**
 * `pedir(id)` hace la petición. Un error con `estado` o `sesionCaducada` es una
 * respuesta del servidor y termina; cualquier otro es la red, y se reintenta.
 */
export function esperarEncargo(pedir, { documento = document, id = crypto.randomUUID(), pausa = ENTRE_PREGUNTAS, hayRed = () => navigator.onLine } = {}) {
  return new Promise((resolver, rechazar) => {
    let ultimo = 0;
    let fallos = 0;
    let preguntas = 0;
    let reloj = null;
    let acabado = false;
    let seFue = documento.visibilityState === 'hidden';

    const acabar = (como, valor) => {
      if (acabado) return;
      acabado = true;
      clearTimeout(reloj);
      documento.removeEventListener('visibilitychange', alCambiar);
      como(valor);
    };
    const luego = () => { clearTimeout(reloj); reloj = setTimeout(intentar, pausa); };
    const intentar = async () => {
      const este = ++ultimo;
      let respuesta;
      try {
        respuesta = await pedir(id);
      } catch (error) {
        if (error?.estado || error?.sesionCaducada) { acabar(rechazar, error); return; }
        // Una conexión cortada mientras no se miraba: ya se pregunta al volver.
        if (acabado || este !== ultimo || documento.visibilityState === 'hidden') return;
        fallos += 1;
        if ((!seFue && !hayRed()) || fallos > TOPE_DE_FALLOS) acabar(rechazar, error);
        else luego();
        return;
      }
      if (!respuesta?.en_marcha) { acabar(resolver, respuesta); return; }
      if (acabado || este !== ultimo) return;
      preguntas += 1;
      fallos = 0;
      if (preguntas > TOPE_DE_PREGUNTAS) acabar(rechazar, new Error('la IA no ha contestado; prueba otra vez'));
      else luego();
    };
    // Al volver se pregunta siempre, aunque la petición de antes siga abierta:
    // iOS puede haberla cortado sin decirlo. La primera que conteste vale.
    function alCambiar() {
      if (documento.visibilityState === 'hidden') { seFue = true; return; }
      fallos = 0;
      clearTimeout(reloj);
      intentar();
    }
    documento.addEventListener('visibilitychange', alCambiar);
    intentar();
  });
}
