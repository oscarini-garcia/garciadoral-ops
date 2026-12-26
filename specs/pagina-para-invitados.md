# La página para invitados

**Estado:** aprobada y construida en la 2.18.0.
**Decidido en:** `propuesta-evento-en-un-enlace.html` (A3 · B1+B2+B3+B4 · C3 · D1 · E1), el 26 de diciembre de 2026.

## 1. Qué es

Un enlace a un evento para quien no tiene la aplicación. Se abre en cualquier móvil, sin cuenta y sin instalar nada, y **solo se puede mirar**.

La tienen los eventos escritos a mano que no se repiten: de una serie no se sabría qué día enseñar.

## 2. Qué ve el invitado

- **Portada**, como una invitación: su nombre, el título, el día, la hora y el sitio, y los botones de lo que sigue.
- **El menú**, a un toque: los platos por partes, cuánto de cada uno y quién lo trae, con lo suyo señalado.
- **Qué traes** (2.18.1), otro botón: sus platos y cuánto de cada uno. Solo está si trae algo.
- **La receta**, tocando el plato, si está escrita: para cuántos, ingredientes y pasos.
- **Quién viene**, a otro toque: nombres de pila, con el nombre de su familia debajo (2.18.1), y cuántos sois. Del nombre de la familia no sale lo que lleve entre paréntesis ni un «?».

**Nunca salen** regalos, comentarios, la compra, el cuaderno de celebraciones, los apellidos de cada uno ni las notas, tampoco las del evento, los platos y las recetas, ni cuándo se hace cada una. Lo que sale se escribe campo a campo en `paginaDe` (`api/src/invitados.js`); una columna nueva no sale por añadirla.

La página pide lo último cada vez que se vuelve a ella. La vista previa del mensaje dice solo «Una invitación».

## 3. Los enlaces

- **Uno por invitado.** Cada familia que viene comparte el suyo, y quien no está en ninguna tiene el propio. Los de casa no tienen. Sirve para señalar lo que trae.
- **Y uno para todos** (2.18.2), siempre el primero: el mismo para cualquiera, por ejemplo en un grupo de mensajes. No lleva nombre ni «Qué traes», y no se cierra porque alguien deje de venir.
- **Desde el evento**, en la fila «Página para invitados»; en una comida, debajo de «Compra». Dice «Activa» si hay algún enlace. Dentro se envía a cada uno, se mira cómo la ve, se sabe si la ha abierto y se quita, de uno en uno o todos.
- **Solo los de casa** que ven el evento pueden crearlos, enviarlos y quitarlos.
- **Hasta cuándo:** todo el día siguiente al último del evento. Después solo dice que ya pasó.
- **Se cierra antes** si se quita, si se borra el evento o si ese invitado deja de estar en «Quién viene».
- Quien reenvía su enlace, lo comparte: la página se abre con tenerlo.

## 4. Cómo está hecho

El enlace es `https://garciadoral-ops.galoopa.store/e/#<id>.<firma>`. Lo que va detrás de `#` no sale del navegador al pedir la página; se manda luego en la cabecera a `GET /api/invitado`. La tabla `enlace_evento` (migración `0044`) guarda el identificador y no la firma, que es un HMAC con `SESION_SECRETO`: una copia de la base no abre ninguna página, y rotar esa clave los cierra todos.

`GET`, `POST` y `DELETE /api/evento/enlaces` los administran. No van por la cola ni en la instantánea, que solo lleva cuántos tiene cada evento (`enlaces_evento`).

## 5. Fuera de esta entrega

Que el invitado conteste —si viene o qué trae—, que lo decidido en C3 deja preparado porque cada enlace dice de quién es; las notas del evento y de los platos (B5); los eventos que se repiten; y crear enlaces desde Claude.
