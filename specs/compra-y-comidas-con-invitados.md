# La compra y las comidas con invitados

**Estado:** aprobada y construida en la 1.102.0.
**Fecha:** 23 de diciembre de 2026
**Decidido en:** `propuesta-compra-cenas-con-amigos.html` (A1 · B1 · C1+C4) y en la conversación posterior.
**Origen:** la compra de Xmas OPS. Se traen sus reglas y su forma de uso, no su código. Xmas OPS no se toca.

## 1. Qué se construye

Una cesta fija en la cabecera, con dos listas: **General**, para la compra corriente, y la de cada **comida con invitados** que esté en la agenda. La compra de una comida sale de su menú y del número de comensales.

La pestaña Cenas no cambia: lo de diario no genera compra.

## 2. Lo decidido

| Cuestión | Decisión |
|---|---|
| Dónde vive | El menú y la compra, en el evento. La cesta, siempre en la cabecera. |
| Al abrir la cesta | Un conmutador separa General de las comidas con invitados. |
| De qué sale la lista | De los platos y el número de comensales. Los ingredientes se repasan antes de añadirlos. |
| Lo comprado en General | Se queda tachado hasta tocar «Quitar lo comprado». |
| El número de la cesta | General más las comidas de los próximos siete días. |
| Lo no comprado de una comida pasada | Sale de la cesta y se conserva en el evento. |
| Los platos | Se guardan en el recetario, marcados «para invitados». |
| En qué eventos | En un tipo nuevo, que vale para comidas y cenas. |
| Añadidos | Platos que trae otro, y compartir la lista. |
| Entrega | Todo en una sola. |

## 3. La cesta

**En la cabecera**, entre el sobre y Ajustes, que conserva la esquina. Está siempre, también vacía, pero solo para quien vive en casa. El número suma lo pendiente de General y de las comidas de hoy y de los siete días siguientes; si es cero, no se escribe.

**General** se agrupa por sección. Arriba está la fila de escribir, como en Sitios: se escribe, se pulsa Intro y se sigue. Tocar un artículo abre su hoja, con cantidad, unidad, sección y nota.

- Si se escribe algo que ya está pendiente, no se duplica: se señala la línea que hay.
- Si ya estaba comprado, vuelve a quedar pendiente.
- «Quitar lo comprado» aparece al pie cuando hay algo tachado.

**Con invitados** enseña las comidas de hoy en adelante que tengan compra, por fecha, cada una con su nombre y su día. Se ven todas, aunque el número solo cuente las próximas. Dentro se elige «Por plato» o «Por sección», y el teléfono recuerda la última vista.

En las dos listas, la casilla es redonda, lo comprado baja al final de su grupo y **se puede marcar y añadir sin cobertura**. Un artículo que sirve para varios platos sale bajo cada uno, y marcarlo lo marca en todos.

Las secciones son fijas: Frutas y verduras, Carne, Pescado, Lácteos y huevos, Panadería, Despensa, Congelados, Bebidas y Otros.

## 4. La comida con invitados

**Un tipo de evento nuevo, «Comida o cena»** (🍽️). Se crea desde el «+», con su propia entrada «Comida o cena con invitados», o desde «Con invitados» en la cesta; al crearla se abre su hoja (2.0.0). Su hoja añade un bloque:

- **Comensales:** un número, sin medias raciones. Desde la 2.18.5 no tienen fila propia: se leen en «Quién viene» y se cambian dentro, o en el formulario del evento.
- **Por edades** (2.19.0, y persona a persona desde la 2.20.0): en «Edades» se marca quién es niño (hasta 11 años) o adolescente (de 12 a 17); el resto son adultos. Queda en su ficha (`persona.edad`) y vale para todas las comidas. La fecha de nacimiento propone y lo marcado manda; quien la tiene enseña sus años (`propuesta-quien-viene-aspecto.html`, B2 · C3, 2.21.0). Lo cambia quien administra. Para la compra, un niño son 0,7 raciones de adulto y un adolescente 1,1, por la energía diaria que da la EFSA a cada edad (2013, actividad moderada: unas 1.550 kcal a los 6 años, 2.100 a los 12, 2.600 a los 17 y 2.300 un adulto). La regla es `racionesDeLaComida`.
- **Quién viene** (2.7.0; `propuesta-quien-viene.html`, A1 · B1 · C2, 2.20.0): cada familia enseña sus nombres y un toque pone o quita a cada uno; tocar la familia pone o quita a todos. Es una sola lista, con la familia a la izquierda (A2, 2.21.0). Quien está en varias sale una sola vez. Lo elegido son los participantes del evento. Quien viene sin estar en Gente es acompañante de una familia (`extra.acompanantes`, por grupo) y cuenta como adulto. Si la comida nació con una cifra, los que falten salen en «Sin decir quién», y poner nombre a alguien gasta uno.
- **Menú:** los platos, por orden y parte (aperitivo, entrante, principal, guarnición, postre, bebida). Al escribir se ofrecen los del recetario.
- **Cantidad y nota** en cada plato (2.7.0): un texto libre, «2 kg» o «9 a 10 litros», que se lee en el menú. Desde la 2.17.0 manda sobre los comensales al hacer la compra, si se puede comparar con la receta (§5). La receta del plato, si la tiene, se abre desde su hoja.
- **La receta desde el plato** (2.10.0; `specs/propuesta-receta-en-un-plato.html`, A1 · B1 · C2). La fila «Receta» está siempre: sin receta dice «Añadir» y abre el formulario con el nombre del plato y sus comensales. Se escribe a mano, se pide a la IA o se elige del recetario, y queda enlazada; «Cambiar de receta» pone otra o ninguna. La IA rellena los campos y no guarda nada. Se afina hablando (§6). Tampoco aquí se envía la dieta de casa.
- **«Página para invitados»** (2.18.0): un enlace para cada invitado, con el que ve la comida sin la aplicación (`specs/pagina-para-invitados.md`).
- **«Lo trae…»:** se elige entre la gente (2.8.0; `specs/propuesta-pantallas-y-quien-lo-trae.html`, C4 · D1): una persona, varias, una familia entera o la casa donde se come, que va siempre la primera. Arriba están los tres últimos elegidos en ese teléfono; debajo, el buscador y todos por familias. Quien está en varias sale una sola vez (2.14.1), en la que encabeza o, si no encabeza ninguna, en la primera; una familia cuya gente sale toda en otras se sigue pudiendo elegir entera. El plato sigue en el menú; si quien lo trae no es de casa, de origen no entra en la compra (§5).
- **«Compra · 12 por comprar»**, que abre la lista de esa comida, y **«Hacer la compra»** encima del menú (§5).

Si el evento cambia de tipo, el bloque se mantiene mientras tenga platos o artículos. Si cambia de fecha, la compra va con él. Si se borra, su compra desaparece de la cesta.

## 5. Hacer la compra

Decidido en `propuesta-compra-desde-la-comida.html` (A1 · B1 · C1 · D2) y construido en la 2.17.0.

**«Hacer la compra»** está en «Con invitados» de la cesta, en la comida, encima del menú, y en su lista. En la comida es un botón pequeño: lo que se viene a mirar es el menú. Con la compra ya hecha se llama «Actualizar la compra», y avisa si desde entonces han cambiado los platos que entran, sus recetas escritas, sus cantidades o los comensales y, además, con eso falta, sobra o cambia algo de la lista (2.21.1). La marca de con qué se hizo va en `extra.compra_de` del evento (`huellaDeCompra`).

1. **Qué compráis.** Arriba, «Quién viene» con los comensales. Los platos con casilla, primero los que vienen marcados: los que no trae nadie y los que trae alguien de casa, solo o con otros. Lo que trae otra gente o pone la casa donde se come viene sin marcar. Se cambia con un toque y se recuerda; si cambia quién lo trae, vuelve la regla. Cada plato marcado dice cuántos adultos, niños y adolescentes lo comen (D3, 2.21.0): son los de la comida hasta que se corrige tocando la cifra. Lo corregido va en `plato.para_edades`, con sus raciones en `plato.para`, y manda sobre la cantidad del menú; vale mientras `para` no se cambie por otro lado.
2. **Para cuántos**, en cada plato y corregible. Sin corregir, manda la cantidad del menú si se puede comparar con la receta: «4 kg» de gambas con una receta de 1 kg para 8 son 32. «2 piernas», «3 de unos 2,5 kg» (7,5 kg o 3 piezas, según cómo lo cuente la receta) y «12 raciones» también se entienden. Se compara antes con lo escrito en la receta. Si no se puede comparar, son los comensales en raciones de adulto (§4).
3. Se reúnen los ingredientes. Si la receta ya los tiene con cantidades, se usan esos; si no, los propone la IA, que necesita conexión. Sigue aunque se cambie de aplicación, y salir a medias no obliga a pedirlo otra vez mientras no se cierre. De una receta ya escrita, la IA copia las cantidades tal como están (`tal_cual`) y las ajusta el teléfono, así que una escrita para ocho sigue siendo para ocho.
4. Se ajustan y se suman los que coinciden en nombre y clase de unidad: 200 g y 0,3 kg son 500 g. Lo que no se puede sumar, como 2 limones y 50 ml de limón, queda en dos líneas.
5. **El repaso** los enseña con casilla, por plato o por sección (2.19.0), con el mismo conmutador de la lista; por plato, lo que sirve a varios sale una vez, en su propio grupo. Vienen marcados, salvo lo que suele haber en casa (sal, aceite, pimienta). Se desmarca lo que sobra y se corrigen las cantidades. «Añadir» los lleva a la lista.

**Cada comida tiene su lista**: dos comidas de la misma semana no se suman (D2).

**Al actualizar** se proponen solo las diferencias. Nunca toca lo escrito o corregido a mano ni lo ya comprado: si hacen falta 2 kg y hay 1,5 comprados, propone los 500 g que faltan.

**La dieta de casa no se envía a la IA** en este encargo, porque es de la familia y no de los invitados. Sí se envía con qué se cocina.

## 6. El recetario

Un plato entra en el recetario cuando se aceptan sus ingredientes; «Jamón» sin más se queda en la comida. Nace marcado **«para invitados»**, y entonces:

- no sale en «De las de siempre» ni en lo que la IA lee para proponer las cenas de diario;
- sí se ofrece al escribir el menú de otra comida con invitados;
- la marca se cambia desde la receta.

«Para cuántos» (2.10.0) son las raciones de los ingredientes escritos; vacío son los de casa. Al editar, los ingredientes, los pasos y la nota se ven enteros: el cuadro crece con el texto y solo se desplaza el formulario (2.11.0).

**Afinar una receta hablando** (2.15.0; `specs/propuesta-afinar-la-receta.html`, A1 · B3 · C2 · D1 · E1; sustituye al campo y los botones de la 2.11.0), en el formulario de cualquier receta:

- **la barra** está al pie, con lo hablado justo encima: cerrada, a media altura o entera. Sin receta dice «Cómo la quieres» y ofrece «Escribirla con IA»; ya escrita, «Qué cambiarías», con atajos. También está en la receta que solo se lee, y abre el formulario ya hablando;
- **la IA recuerda** lo pedido antes, contesta en una frase qué ha cambiado y, si algo se entiende de dos maneras, pregunta con respuestas de un toque. Si solo se le pregunta algo, contesta sin tocar la receta. Mientras, se lee «Pensando» con tres puntos que se mueven y, desde los cinco segundos, los que lleva (2.16.1). Una respuesta cortada se descarta entera;
- un cambio corrige a la vez ingredientes, pasos, minutos, cómo se cocina, para cuántos, cuándo se hace, etiquetas y, si deja de ser verdad, el nombre y la nota. Al escribirla o completarla, lo que ya estaba puesto se respeta;
- **se aplica en el acto** y sale en otro color (abajo). Cada respuesta lleva un icono que vuelve a como estaba antes de ella, y se lleva lo pedido después; lo deshecho se puede rehacer hasta la siguiente petición;
- **«Para cuántos»** lleva − y +, y ajusta en proporción los ingredientes y la cantidad del menú, sin IA ni conexión (`pwa/publico/js/receta-cantidades.js`). Los pasos solo los corrige la IA: si nombran cantidades para otros, se dice y se ofrece «Poner los pasos al día». Un solo ingrediente se cambia hablando o escribiéndolo;
- **«Cuándo se hace»** es una frase para toda la receta, y se copia a la nota del plato;
- **«En el menú»**, arriba, solo si se abrió desde un plato: su cantidad y su nota, que cambian a la vez que la receta, se corrigen con el lápiz y se guardan con ella. En los demás platos con la misma receta no cambia nada. La compra tampoco cambia sola: si ya estaba hecha, el plato ofrece «Actualizar la compra».
- **sigue aunque se cambie de aplicación** (2.16.0): el teléfono pone un identificador al encargo, el Worker lo termina y lo guarda un día (tabla `encargo`, `api/src/encargos.js`), y al volver se recoge con el mismo (`pwa/publico/js/encargo.js`). Si se quedó a medias, se retoma. Cerrar la aplicación del todo sí pierde lo hablado.

**La receta es un texto** (2.16.0; `specs/propuesta-receta-en-texto.html`, A1 · B1 · C1 · D1), y no un formulario con recuadros. Leerla, corregirla y afinarla son la misma pantalla:

- **tocar una línea** la escribe ahí mismo (`pwa/publico/js/vistas/receta-texto.js`). Intro abre la siguiente, vaciarla la quita y pegar varias las reparte. Vale también para el nombre, los minutos, cuándo se hace, la nota, lo que dice el menú y los demás datos;
- **lo que cambia una petición** va en otro color, solo las palabras distintas, y lo quitado, tachado (`pwa/publico/js/receta-cambios.js`). Un paso reescrito entero sale entero en color, sin el de antes;
- **el color dura** hasta la petición siguiente, hasta corregir esa línea a mano o hasta cambiar para cuántos es;
- una que ya existe se guarda al salir; una nueva lleva «Crear».

Una receta de diario usada en una comida con invitados sigue siendo de diario.

## 7. Compartir

Desde General o desde una comida, «Compartir» envía **lo que falta** como texto, por secciones, con la hoja del sistema. Es una copia: lo que compre esa persona lo marca alguien de casa.

## 8. Quién lo ve

Los de casa, y todos pueden añadir, marcar y quitar. La compra de una comida hereda además la visibilidad de su evento: si está en una categoría reservada, quien no ve el evento no recibe ni su menú ni su compra. Se aplica en el Worker, antes de transmitir y al recibir cambios.

## 9. Desde Claude

Claude tiene que poder llevar la lista entera, no solo apuntar en ella: consultarla, añadir, corregir, marcar y quitar, y preparar la compra de una comida.

| Herramienta | Qué hace |
|---|---|
| `ver_compra` (nueva) | General, una comida o todo; por sección o por plato; solo lo pendiente o también lo comprado. Cada línea lleva su referencia, `[compra:…]`. |
| `apuntar_compra` (nueva) | Añade **varios artículos de una vez**, a General o a una comida, con cantidad, unidad, sección, nota y platos. |
| `editar_compra` (nueva) | Cambia cualquier dato de un artículo, también a qué lista pertenece. |
| `marcar_compra` (nueva) | Marca o desmarca **varios de una vez**. |
| `quitar_comprado` (nueva) | Vacía lo comprado de General. Pide confirmación. |
| `ver_menu` (nueva) | Los comensales y los platos de una comida, con quién trae cada uno, sus ingredientes y lo que falta por comprar. |
| `apuntar_plato`, `editar_plato` (nuevas) | Añade o cambia un plato: parte, orden, receta, «lo trae…», cantidad, nota, si se compra (`lo_compramos`) y para cuántos (`para`). `lo_trae` es una lista de nombres de Gente, de familias o «la casa»; un nombre dudoso o que no está se rechaza. |
| `ver_recetas`, `apuntar_receta` (2.7.0) | Consulta el recetario y escribe una receta entera, con cantidades, pasos, cuándo se hace y nota. Si el nombre ya existe, solo la sustituye con `reemplazar`. |
| `apuntar_evento`, `editar_evento` | Aceptan el tipo «Comida o cena» y los comensales. |
| `borrar`, `ver_detalle` | Aceptan `[compra:…]` y `[plato:…]`. |

**Cómo se comportan:**

- **Por referencia o por nombre.** «Ya he comprado la leche» funciona sin consultar antes. Si el nombre encaja con varias líneas, no se marca ninguna y Claude pregunta cuál.
- **Sin destino, a General.** Para una comida hay que nombrarla; si hay varias posibles, se pregunta.
- **Sin duplicados.** Rige la regla de la pantalla (§3). Añadir algo que ya está pendiente devuelve la línea que hay y no suma cantidades por su cuenta.
- **Artículo a artículo.** En una petición con varios, los válidos se guardan y la respuesta dice cuáles no y por qué.
- **La sección se deduce** si no se da, y la respuesta la dice.
- **La respuesta enseña cómo queda** cada línea y cuánto falta en esa lista.
- **El repaso también se puede hacer hablando.** Claude lee el menú con `ver_menu`, propone los ingredientes en la conversación y, solo cuando le dices que sí, los añade con `apuntar_compra`, enlazados a sus platos. Cuentan como escritos a mano, así que un repaso posterior en la aplicación no los toca.

Todo va con la cuenta de quien tiene el enlace y con las mismas reglas que la pantalla: Claude escribe por la misma vía que el teléfono.

## 10. Datos

Migración `0034`, `.unavez`.

| Tabla | Cambio |
|---|---|
| `tipo_evento` | Fila nueva `comida`, también en `datos/catalogos.json` y en la semilla. |
| `evento` | Sin columnas nuevas: los comensales van en `extra`. |
| `plato` (nueva) | `evento_id`, `nombre`, `parte`, `orden`, `receta_id`, `lo_traen` (migración `0040`) y `lo_trae`, `cantidad` y `nota` (migración `0039`), `raciones`, `ingredientes_datos`, `se_compra` y `para` (migración `0043`), `autor_id`, `activo` y fechas. |
| `compra` (nueva) | `evento_id` (vacío es General), `nombre`, `cantidad`, `unidad`, `seccion`, `nota`, `platos`, `origen` (`propuesta` o `mano`), `comprado_en`, `comprado_por_id`, `autor_id`, `activo` y fechas. |
| `receta` | `cuando` (migración `0041`), `para_invitados`, `raciones` e `ingredientes_datos` (nombre, cantidad, unidad y sección de cada uno). |

`lo_traen` es una lista de identificadores: una persona, `familia:<id>` o `casa`. `lo_trae` guarda además los nombres por escrito, que se leen si alguien deja de estar en Gente y sirven al teléfono sin actualizar; si uno de esos lo cambia, `lo_traen` se vacía.

Un plato solo guarda `raciones` e `ingredientes_datos` cuando no llega a ser receta: «Jamón» necesita sus 400 g y no entra en el recetario.

Los ingredientes escritos de una receta siguen siendo el texto que se lee. `ingredientes_datos` se deriva de él: si alguien corrige el texto, se vacía y se vuelve a pedir en el siguiente repaso. Por eso **no hay que convertir las recetas que ya existen**.

`plato` y `compra` viajan en la instantánea y por la cola de cambios de siempre. El encargo de IA es `POST /api/comida/ingredientes`, que propone y no guarda.

## 11. Cómo se comprueba

- Suma de cantidades, cambio de unidades y ajuste a los comensales.
- Un segundo repaso no toca lo manual ni lo comprado.
- El número de la cesta, con una comida a siete días, otra a ocho y otra pasada.
- Quien no es de casa, o no ve el evento, no recibe nada ni puede escribir.
- Un plato para invitados no llega a las propuestas de diario.
- Marcar sin red y sincronizar después.
- Cada herramienta de Claude contra una base real: varios artículos a la vez, un nombre ambiguo, un duplicado, una referencia ajena o inexistente, y una comida que esa cuenta no ve.
- Una conversación completa desde un cliente MCP: crear la comida, su menú y su compra, marcar y corregir.
- La cabecera con sobre, cesta y Ajustes en un teléfono estrecho.

Llega a los teléfonos por OTA, sin compilar una versión nueva de la app.

**Un detalle al desplegar:** si en Capas › Puntuales hay una selección de tipos hecha a mano, el tipo nuevo no se ofrecerá hasta marcarlo allí.

## 12. Fuera de esta entrega

Lista de invitados, reparto de quién compra cada cosa, copiar el menú de otra comida, precios, sugerencias de compra habitual y generar compra desde las cenas de diario.

## 13. Confirmado al aprobar

1. **El rótulo del conmutador** es «General | Con invitados».
2. **El nombre del tipo** es «Comida o cena».
3. **Los básicos** —sal, aceite y similares— vienen desmarcados en el repaso.
