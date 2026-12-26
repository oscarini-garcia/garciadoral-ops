# El cuaderno de celebraciones

**Estado:** aprobada y construida en la 2.2.0; pestaña propia y «¿Cómo fue?» en la 2.12.0.
**Fecha:** 25 de diciembre de 2026
**Decidido en:** `propuesta-celebraciones.html` (A2 · B1 · C1 · D1, con el texto original de B3).

## 1. Qué se construye

Un cuaderno donde apuntar, año a año, cómo fue cada celebración —la comida, los regalos, la organización— para mejorar la siguiente. Vale para cualquier celebración, no solo para las de Navidad, y admite años anteriores sin menú guardado.

## 2. Quién lo ve

**Quien administra y vive en casa, y nadie más.** Las dos condiciones están en una sola función, `llevaCelebraciones` (`api/src/lio.js`), y se aplican en los cuatro caminos:

| Camino | Qué recibe quien no lo tiene |
|---|---|
| La instantánea | Las claves `celebraciones` y `notas_celebracion` no viajan, ni vacías. |
| La cola de cambios | Un rechazo que no dice de qué se trata. |
| `POST /api/celebracion/repartir` | 403. |
| Claude | Las herramientas no salen en la lista ni en las instrucciones, y una referencia contesta como si no existiera. |

La aplicación enseña la pestaña solo si la instantánea trae el cuaderno. La tarjeta de Novedades de esta versión lleva `soloCuaderno` y tampoco se enseña a los demás. Nada de lo escrito entra en los avisos, en los otros encargos de IA ni en el plan de los domingos.

Lo escrito lo leen las dos personas que administran. No es sitio para apuntar una sorpresa para la otra.

## 3. Los datos

Migración `0035`, corriente.

- **`celebracion`**: una celebración en un año. `nombre`, `anio` y `texto`, que es lo escrito tal cual.
- **`nota_celebracion`**: una cosa que se dijo. `verbo` (`repetir`, `cambiar`, `quitar`, `organizar`), `tema` (`comida`, `regalos`, `otro`), `titulo`, `detalle` y quién la escribió.

Los años se juntan **por el nombre**, sin mayúsculas, artículos ni año: «Reyes 2026» y «Los Reyes» son la misma. Si dos teléfonos sin conexión crean la misma, se lee como una. Quitar una celebración deja de enviar sus notas.

Topes: 80 caracteres el nombre, 120 el título, 500 el detalle y 8000 el texto de un año.

## 4. Las pantallas

Desde la 2.12.0 es una pestaña, entre Sitios y Cenas, solo para quien lleva el cuaderno. Decidido en `propuesta-celebraciones-en-el-menu.html` (A1 · B1 · C1 · D1 · E1 · F3).

**El listado** junta las comidas con invitados y las fichas del cuaderno.

- **Por venir**: las comidas de hoy en adelante, la más próxima primero, con su día y sus platos. Tocar una abre la comida.
- **Un grupo por año** con las que ya pasaron, la última arriba. Una comida baja a su año al acabar su día. Tocar una abre sus notas o, si nadie ha contado nada, «¿Cómo fue?».
- Cada grupo termina en su fila de añadir, y el «+» ofrece las dos. **Una que viene** es una comida con invitados nueva; **una que ya pasó** es solo un nombre y un año.

**Una comida y su ficha se juntan por el nombre y el año**, quitando «cena», «comida» y similares cuando lo que queda es una celebración conocida: «Cena de Nochebuena» es Nochebuena. Dos comidas con el mismo nombre en un año no comparten notas: la segunda lleva su día, «Cena con amigos 3/10».

**Una celebración** lleva los años en el conmutador, su menú si lo hubo y sus notas en cuatro grupos: Repetir, Cambiar, Quitar y Organizar. Tocar una nota la abre, y ahí se lee quién la escribió. Al final está el texto, «Como lo escribisteis», que se puede corregir y volver a repartir.

**En la comida**, una vez pasada, la primera fila es «¿Cómo fue?», o «Cómo fue» con sus notas si ya se contó. Su texto de notas no se ve en la pantalla: está en el formulario.

## 5. ¿Cómo fue?

Una sola pantalla, con tres maneras de contarlo que se guardan a la vez.

1. **El menú, plato a plato.** Repetir, cambiar o quitar con un toque; al elegir uno aparece su comentario, que es opcional. Lo que no se toca no se apunta. Si el plato ya tenía nota, se corrige esa.
2. **Comentarios**, que no son de ningún plato: una nota con su verbo y su tema.
3. **Un texto** escrito, pegado o dictado. «Repartir en notas» lo manda a la IA y lo que propone entra en Comentarios, o en su plato si se llama igual. Necesita conexión. La instrucción es fija y no tiene hueco en Ajustes.

Sin menú guardado, que es lo de hace años, el texto va delante y no hay platos.

Nada se guarda hasta tocar «Guardar N notas». El texto se conserva siempre tal cual, repartido o no; sin repartir funciona sin conexión y se puede repartir después. Lo que quede a medias espera mientras la aplicación siga abierta.

**Lo que no se entiende se pregunta** (2.3.0). Si una frase se puede leer de dos maneras que llevarían a hacer cosas distintas, la IA no la adivina: la nota llega con una pregunta y dos o tres respuestas, y va la primera. La respuesta elegida pasa a ser el detalle de la nota; también se puede escribir a mano o dejar la nota como está. Contestar no es obligatorio y no gasta otra petición. La pregunta no se guarda.

Lo que ya estaba apuntado con el mismo verbo y el mismo título no se vuelve a proponer.

## 6. El año siguiente

- **Al añadir o abrir un plato** de una comida con invitados sale lo que se dijo de él. Basta con que un nombre contenga las palabras del otro: «Pastas saladas» encuentra «Pastas de hojaldre saladas».
- **En el menú**, la línea del plato lleva solo lo que hay que cambiar o quitar.
- **«Otros años»** aparece en una comida cuyo título nombra una celebración del cuaderno: «Cena de Nochebuena». Lo que se dijo de una comida ya pasada no sale en ella como de otros años.
- **En una ocasión de regalos** salen, encima de las listas, las notas de regalos de esa celebración.

Las reglas son un solo módulo en dos copias idénticas, `pwa/publico/js/celebraciones-reglas.js` y `api/src/celebraciones-reglas.js`. Se edita la primera y se copia.

## 7. Desde Claude

Tres herramientas, solo con el enlace de quien administra la casa: `ver_celebraciones`, `apuntar_celebracion` —que crea la celebración si no estaba, guarda lo dictado y sus notas, y no repite lo que ya hay— y `editar_nota_celebracion`. Se quita con `borrar`; una celebración con contenido pide confirmación.

## 8. Lo que queda fuera

- Empezar un menú a partir del anterior, la tabla por platos y la lista de repaso previa: se vieron en la propuesta y no se eligieron.
- El traslado desde Xmas OPS de las comidas, las recetas, la compra y las familias con sus invitados. Va aparte, después del 1 de enero de 2027, con su propia ronda de diseño. La Operación Legado y la web de los invitados se quedan allí.
