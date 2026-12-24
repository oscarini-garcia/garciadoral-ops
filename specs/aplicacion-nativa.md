# Una aplicación más nativa

**Versión de la aplicación:** 2.1.0
**Decidido:** 23 de diciembre de 2026, sobre `specs/propuesta-aplicacion-mas-nativa.html`: A1 · B1 · C1 · D1 · E1 · F1, con Ajustes a la izquierda de la cabecera.

---

## 1. Qué se corrige

La aplicación había crecido pantalla a pantalla, y cada una resolvía a su manera lo mismo: volver, añadir, guardar y separar una lista. Casi todo se abría en una hoja que subía desde abajo y sustituía a la anterior, los formularios medían dos y tres pantallas, y la semana pedía desplazarse para ver el domingo.

No cambian las pestañas, los datos ni quién ve qué. Cambia cómo se llega, cómo se rellena y cómo se ve.

---

## 2. Navegar

**Lo que se mira es una pantalla y lo que se rellena es una hoja.** Un evento, una idea, una persona, un sitio, la compra o un apartado de Ajustes entran por la derecha, encima de la pestaña, y se apilan. Crear, editar, elegir y confirmar suben desde abajo.

- Se vuelve con «‹ Volver» o arrastrando desde el borde izquierdo; la pantalla sigue al dedo y se queda si se suelta antes de un tercio.
- La barra de pestañas se ve siempre. Tocarla vacía la pila.
- La cabecera mide lo mismo en todas partes: a la izquierda la inicial de quien mira o «Volver»; a la derecha, los verbos. El título grande está en el contenido y pasa a la barra, pequeño, al desplazar.
- La inicial abre Ajustes, y su número dice cuánto espera respuesta o está sin leer. Sustituye al sobre y al botón de Ajustes; la lista está en Ajustes › Pendiente.
- Al guardar se repinta la pestaña y la pantalla de arriba. Si lo que enseñaba ya no existe, esa pantalla se cierra.

Vive en `pwa/publico/js/pantallas.js`.

---

## 3. Las hojas

Toda hoja de edición tiene la misma barra: «Cancelar» a la izquierda, el título en medio y «Crear» o «Guardar» a la derecha. Confirmar un borrado también es una hoja, con el verbo en rojo dentro.

El verbo no está debajo del formulario, de modo que nunca hay que bajar para guardar.

---

## 4. Los formularios

Un campo es una fila: el nombre a la izquierda y el valor a la derecha. Las filas seguidas forman un grupo.

- Una elección larga —de quién es, qué tipo, quién lo ve— enseña lo elegido y «›». Se abre dentro de la misma hoja y se vuelve con «‹ Volver»; si solo admite una respuesta, vuelve sola.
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
