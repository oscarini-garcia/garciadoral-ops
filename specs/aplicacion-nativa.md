# Una aplicación más nativa

**Versión de la aplicación:** 2.1.0
**Decidido:** 23 de diciembre de 2026, sobre `specs/propuesta-aplicacion-mas-nativa.html`: A1 · B1 · C1 · D1 · E1 · F1, con Ajustes a la izquierda de la cabecera.
**Corregido:** 25 de diciembre de 2026 (2.8.0), sobre `specs/propuesta-pantallas-y-quien-lo-trae.html`: A1 · B1. Lo que se rellena también es una pantalla.

---

## 1. Qué se corrige

La aplicación había crecido pantalla a pantalla, y cada una resolvía a su manera lo mismo: volver, añadir, guardar y separar una lista. Casi todo se abría en una hoja que subía desde abajo y sustituía a la anterior, los formularios medían dos y tres pantallas, y la semana pedía desplazarse para ver el domingo.

No cambian las pestañas, los datos ni quién ve qué. Cambia cómo se llega, cómo se rellena y cómo se ve.

---

## 2. Navegar

**Lo que se mira y lo que se rellena entra por la derecha; de abajo solo sale una pregunta de sí o no.** Un evento, una idea, una persona, la compra o un apartado de Ajustes, y también crearlos, editarlos o elegir algo en ellos, van encima de la pestaña y se apilan. Lo que se abre al tocarlo lleva «›».

- Se vuelve con «‹ Volver» o arrastrando desde el borde izquierdo; la pantalla sigue al dedo y se queda si se suelta antes de un tercio.
- La barra de pestañas se ve siempre. Tocarla vacía la pila; si hay un formulario con cambios, pregunta antes.
- La cabecera mide lo mismo en todas partes: a la izquierda el nombre de quien mira, o su apodo, o «Volver»; a la derecha, los verbos. El título grande está en el contenido y pasa a la barra, pequeño, al desplazar.
- El nombre abre Ajustes, y su número dice cuánto espera respuesta o está sin leer. Sustituye al sobre y al botón de Ajustes; la lista está en Ajustes › Pendiente.
- Al guardar se repinta la pestaña y la pantalla de arriba. Si lo que enseñaba ya no existe, esa pantalla se cierra.

Vive en `pwa/publico/js/pantallas.js`.

---

## 3. Los formularios y las preguntas

Todo formulario tiene la misma barra: «‹ Volver» a la izquierda, el título en medio y, al crear, «Crear» o «Añadir» a la derecha. Borrar va al pie.

- **Lo que se corrige no lleva «Guardar» (2.9.0)**: se guarda al salir, sea con «‹», arrastrando, con Escape o tocando otra pestaña. Si no se puede —falta el nombre, no hay red—, dice por qué y se queda; salir otra vez sin tocar nada pregunta si se descarta. Vale también para la hoja de un regalo y para «Cómo se cocina en casa». Lo que confirma algo —la clave de la IA, «Guardar 8 notas»— conserva su botón.
- **Al crear, volver con algo escrito pregunta** si se descarta. Sin cambios, sale sin más.
- No se repinta con lo que llega de los demás: lo escrito a medias se queda.
- Los que guardan en cada toque, o conservan aparte lo escrito, no preguntan.

Una pregunta de sí o no —borrar, quitar, descartar— es una hoja que sube desde abajo, con «Cancelar» a la izquierda y la respuesta dentro. Al cancelarla, lo que hubiera debajo sigue como estaba.

En el código son `abrirFormulario` (`pantallas.js`) y `abrirHoja` (`ui.js`). Queda una hoja que no es una pregunta: con quién se entra en la demostración, porque todavía no hay pantalla encima de la que abrirla.

---

**Con el teclado abierto**, la aplicación ocupa solo lo que se ve: la cabecera sigue arriba, el campo queda a la vista y la barra de pestañas se esconde hasta que se cierra (`pwa/publico/js/teclado.js`).

## 4. Los formularios

Un campo es una fila: el nombre a la izquierda y el valor a la derecha. Las filas seguidas forman un grupo.

- Una elección larga —de quién es, qué tipo, quién lo ve— enseña lo elegido y «›». Se abre dentro del mismo formulario y se vuelve con «‹ Volver»; si solo admite una respuesta, vuelve sola.
- La fecha y la hora despliegan su calendario o su reloj bajo la fila.
- Un texto largo ocupa el ancho entero, con su nombre encima.
- «Más opciones» desaparece: en filas, el formulario entero cabe.
- La pista de un campo solo se escribe si sin ella se rellenaría mal.

---

## 5. Añadir

El «+» está arriba a la derecha en todas las pestañas y abre un menú corto con lo que esa pestaña crea; si solo crea una cosa, la abre directamente. No hay botón flotante ni filas «+ Añadir» al principio de las listas.

Quedan dos excepciones, y las dos son escribir seguido: la compra y los apuntes de un sitio conservan su fila de escribir.

---

## 6. La semana

La semana cabe entera en la pantalla. Cada día enseña dos cosas y «+N» para el resto, con los turnos de Lío en la misma fila. Tocar el día lo abre; deslizar a los lados cambia de semana. Un día con una sola cosa la escribe en dos líneas si hace falta.

---

## 7. El aspecto

Listas agrupadas de esquinas redondeadas, con una raya entre filas y «›» en lo que se abre, sobre el papel, el verde y la serifa de siempre.

- Seis tamaños de letra: 30, 22, 17, 15, 13 y 11.
- Radios de 8, 12 y 20, además de la píldora y el círculo.
- Una casilla que enciende o apaga algo es un interruptor.
- Un aviso sustituye al anterior, y abrir una hoja lo retira.

---

## 8. Los gestos

Uno solo sobre una fila: deslizarla hacia la izquierda enseña «Editar» y «Borrar». Lo mismo se puede hacer desde la pantalla de esa cosa, así que ningún verbo depende de conocer el gesto. No hay pulsación larga, ni arrastre para cerrar una hoja, ni deslizamiento entre los apartados de una pestaña.

En la agenda deslizar cambia de día, de semana o de mes, y por eso los eventos no llevan verbos al deslizar.

---

## 9. Comprobaciones

Medido en la demostración a 390 × 760 puntos, contenido frente a hueco visible:

| Pantalla | Antes | Ahora |
| --- | --- | --- |
| Semana | desplazaba | cabe |
| Evento nuevo | desplazaba | cabe |
| Recurrente nueva | 1089 | 726 de 652 |
| Ajustes | nueve apartados plegables | nueve filas |
| Inteligencia artificial | siete encargos seguidos | siete filas |
