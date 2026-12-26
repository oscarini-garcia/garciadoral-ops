# CLAUDE.md

Guía para trabajar en este repositorio.

## Orientarse sin leerse la aplicación

Al abrir una sesión, el hook `SessionStart` inyecta el mapa del repositorio
—módulos y qué hace cada uno, rutas de la API, workflows, correspondencia con
`specs/`, variables de entorno, pruebas— más el estado de la rama. Se genera en
ese momento con `herramientas/mapa.py`, así que describe el código de ese
instante y no puede desfasarse.

Con eso basta para saber **dónde mirar**; el detalle se lee bajo demanda. No
hace falta recorrer la aplicación entera al empezar.

- `docs/mapa.md` es ese mismo texto, versionado. **Es generado: no se edita a
  mano.** Se regenera con `python3 herramientas/mapa.py` y `pruebas.yml`
  comprueba que corresponde al código de su commit.
- Si un módulo nuevo no aparece bien descrito en el mapa, lo que falta es su
  docstring, no una entrada en el mapa: la primera frase del docstring es lo que
  se publica ahí. Lo mismo con la correspondencia con `specs/`, que se lee de las
  citas a `specs/…md §N` que el código lleva en sus comentarios.

## En curso

Lo único de todo esto que se escribe a mano, porque no se deduce del código.
Actualízalo al terminar un trabajo: qué queda abierto y qué decisión está
pendiente. El hook lo inyecta al final del mapa.

- **Aspecto de quién viene, y quién come cada plato (2.21.0).** Decidido como
  A2 · B2 · C3 · D3 en `specs/propuesta-quien-viene-aspecto.html`; manda
  `specs/compra-y-comidas-con-invitados.md` §4 y §5. **Lo marcado en
  `persona.edad` manda ahora sobre la fecha**, que solo propone: corrige lo que
  diga la 2.20.0. `plato.para_edades` (migración `0046`) solo vale mientras
  `plato.para` sean sus raciones (`edadesDelPlato`), para que Claude y los
  teléfonos sin actualizar puedan seguir escribiendo solo `para`. Queda: desde
  Claude no se dice quién come un plato por edades.
- **Quién viene, de un toque (2.20.0).** Decidido como A1 · B1 · C2 en
  `specs/propuesta-quien-viene.html`; manda
  `specs/compra-y-comidas-con-invitados.md` §4. Cada familia enseña sus nombres
  (`vistas/comensales.js`). La edad es de la persona: `persona.edad` (migración
  `0045`), y con fecha de nacimiento manda la fecha (`edadEn`); los contadores de
  la 2.19.0 se retiraron. Los acompañantes van en `extra.acompanantes`, por grupo.
  `racionesDeLaComida` (reglas de dos copias) pasa niños y adolescentes a raciones
  de adulto, 0,7 y 1,1; lo que dice el menú y lo corregido a mano siguen mandando.
  Queda: Claude lee las edades pero no las cambia, y marcar las de la familia
  extendida.
- **Un evento en un enlace (2.18.0).** Decidido como A3 · B1+B2+B3+B4 · C3 · D1 ·
  E1 en `specs/propuesta-evento-en-un-enlace.html`; manda
  `specs/pagina-para-invitados.md`. La página es `pwa/publico/e/` con
  `js/invitado.js` y `css/invitado.css`; los enlaces, `vistas/invitados.js` y
  `api/src/invitados.js` (tabla `enlace_evento`, migración `0044`). **Lo que ve un
  invitado se escribe campo a campo en `paginaDe`**: no se recorta la
  instantánea, y las notas no salen. Queda: abrirla desde un teléfono de fuera de
  casa, y decidir si el invitado podrá contestar.
- **Hacer la compra de una comida (2.17.0).** Decidido como A1 · B1 · C1 · D2 en
  `specs/propuesta-compra-desde-la-comida.html`; manda
  `specs/compra-y-comidas-con-invitados.md` §5. `verboDeCompra` y `hacerLaCompra`
  (`vistas/compra.js`) sustituyen a «Repasar los ingredientes». Qué platos entran
  lo dice `seCompra` y para cuántos `paraDelPlato`, las dos en las reglas de dos
  copias; lo elegido va en `plato.se_compra` y `plato.para` (migración `0043`).
  **«Lo trae…» ya no deja fuera lo que trae alguien de casa**, y la cantidad del
  menú sí entra en la cuenta: corrige lo que digan la 2.7.0 y la 1.102.0. Queda:
  probarlo en el teléfono con las comidas de verdad. Desde la 2.18.3 compara
  también piezas («2 piernas») y la IA copia las cantidades de una receta escrita
  (`tal_cual`): quien las ajusta es el teléfono.
- **Con el teclado abierto (2.16.1).** iOS no encoge la página, la sube: la
  cabecera se iba y la barra de pestañas quedaba sobre las teclas. `teclado.js`
  ciñe `.aplicacion` a lo que se ve y pone `data-teclado` en la raíz, que esconde
  la barra; vale para toda la aplicación y sustituye a `cenir` de `afinar.js`. La
  barra de flechas y visto la pone iOS: la quita `@capacitor/keyboard`
  (`resize: none`) y **solo llega con una build nueva desde el Mac**, la 4. Queda:
  archivarla, y confirmar las dos cosas en el teléfono.
- **Preguntar no es cambiar (2.16.1).** En la conversación de una receta, una
  pregunta vuelve como `RESPUESTA:` y viaja en `pregunta` sin opciones, así que
  no reescribe nada y tarda menos. La espera es `charla.pensando()`. Queda: ver
  con preguntas de verdad si la IA las distingue de un encargo.
- **La receta, en texto (2.16.0).** Decidido como A1 · B1 · C1 · D1 en
  `specs/propuesta-receta-en-texto.html`; manda
  `specs/compra-y-comidas-con-invitados.md` §6. `abrirReceta` (`vistas/cenas.js`)
  es la única pantalla de una receta: se retiraron el formulario con recuadros
  (`abrirFormularioReceta`), la pantalla de solo leer y `senalarLineas`. Las
  piezas son `dato` y `lineas` (`vistas/receta-texto.js`), y qué se pinta lo dice
  `receta-cambios.js`. El cuadro de escribir lleva `.rt-escribe` y no cuenta en
  `loPuesto`: lo escrito va en `data-puesto`. Lo que más abajo diga del formulario
  de una receta es de antes de esto. Queda: ver en el teléfono el teclado al
  tocar una línea y si al desplazar se tocan sin querer.
- **La IA no se corta al cambiar de aplicación (2.16.0).** iOS cierra la conexión
  al irse: `conEncargo` (`api/src/encargos.js`, tabla `encargo`, migración
  `0042`) termina lo pedido y lo guarda, y `esperarEncargo`
  (`pwa/publico/js/encargo.js`) lo recoge con el mismo identificador. Solo lo usa
  `/api/cena/receta`; otro encargo largo se envuelve igual. Cloudflare solo da
  unos 30 segundos después de irse el teléfono: lo que no quepa se retoma al
  volver. Queda: probarlo en el teléfono.
- **Afinar una receta, hablando (2.15.0).** Decidido como A1 · B3 · C2 · D1 · E1
  en `specs/propuesta-afinar-la-receta.html`; manda
  `specs/compra-y-comidas-con-invitados.md` §6. La barra es
  `vistas/afinar.js` y solo pinta; qué se pide y se aplica está en
  `abrirFormularioReceta`, que manda el borrador con `conversa: true` y lo lee
  `interpretarConversa`. Los teléfonos sin actualizar siguen con
  `INSTRUCCION_BORRADOR_POR_DEFECTO`. «Para cuántos» ajusta en el teléfono, siempre
  desde lo escrito y no desde lo ya redondeado (`base`). `plato` es ahora
  `{ id, nombre, dia, leer, alGuardar }` y lo pone `abrirPlato`. `receta.cuando`
  es la migración `0041`. Sustituye a los botones de la 2.11.0 y la 2.10.0. Queda:
  con recetas de verdad, si respeta lo que no cambia.
- **Celebraciones, en la barra (2.14.0).** Decidido como A1 · B1 · C1 · D1 · E1 ·
  F3 en `specs/propuesta-celebraciones-en-el-menu.html`; manda
  `specs/celebraciones.md` §4 y §5. La pestaña (`pintarCelebraciones`) junta las
  comidas con invitados y las fichas del cuaderno con `listadoDeCelebraciones`,
  por nombre y año y sin identificador que las una: **cambiar el título de una
  comida ya valorada la separa de sus notas**. «¿Cómo fue?» (`abrirComoFue`)
  sustituye a pegar y revisar; `cambiosDeComoFue` decide qué se escribe. Las notas
  de una comida solo se ven al editarla. Lo que más abajo diga del icono del
  cuaderno en la cabecera es de antes de esto. Queda: avisar en Día o en el
  teléfono de que falta contar una (E2 y E3 no se eligieron).
- **Los modelos de la IA, solos (2.13.0).** Todo en `api/src/modelos.js`: cada
  encargo tiene su familia y su esfuerzo en `TAREAS` —Haiku, Sonnet u Opus— y un
  encargo nuevo se añade ahí y se pasa como `tarea` a `redactar`. El último de
  cada familia se guarda en `ia.modelos` (`configuracion`) y lo revisa el cron de
  la madrugada una vez al mes (`revisarSiToca`), sin cron propio porque
  Cloudflare los cuenta por cuenta. Uno nuevo solo entra si contesta; si no, se
  reintenta cada día. El selector de Ajustes se retiró y `ia.modelo` ya no se
  lee. **Los modelos de ahora piensan y eso cuenta en `max_tokens`**: `intentar`
  suma `MARGEN_PARA_PENSAR` al tope de cada encargo. Queda: si una familia cambia
  la forma de su identificador (`leerId`), se seguiría con el anterior.
- **Sin conexión (2.12.0).** Qué funciona y qué no, en `specs/especificacion.md`
  §9. Los adjuntos esperan en `subidas` y sus bytes se conservan en `bytes`
  (IndexedDB, versión 2, `almacen.js`): `subirPendientes` los manda tras la cola
  y `guardarMiniaturas` baja las que falten y **borra lo que ya no se ve**. El
  identificador lo pone el teléfono y repetir `POST /api/adjunto` no duplica.
  Esto corrige el «subir no va por la cola, sin red no hay a dónde» de la
  1.101.0. `guardar` escribe la instantánea y la cola en una sola transacción.
  Una petición nueva al servidor falla sola con «No hay conexión»; si tiene
  alternativa local, se ofrece. Queda: probarlo en el teléfono en modo avión.
- **Refinar la receta con IA (2.11.0).** Decidido como A1 · B1 · C2 · D1 en
  `specs/propuesta-refinar-la-receta.html`; manda
  `specs/compra-y-comidas-con-invitados.md` §6. El encargo del formulario es
  `INSTRUCCION_BORRADOR_POR_DEFECTO` y devuelve la receta entera con `nombre`,
  `como`, `raciones` y `etiquetas`; el de Cenas (`receta_id`) sigue siendo el de
  antes. `senalarLineas` y `crecerConTexto` (`ui.js`) valen para cualquier cuadro
  de texto. Queda: ver con recetas de verdad si devuelve idénticas las líneas que
  no cambian, que es de lo que depende que se señale solo lo cambiado.
- **La receta desde el plato (2.10.0).** Decidido como A1 · B1 · C2 en
  `specs/propuesta-receta-en-un-plato.html`; manda
  `specs/compra-y-comidas-con-invitados.md` §4. `abrirFormularioReceta` con
  `{ plato, comensales, alElegir }` y `abrirElegirReceta` (`vistas/cenas.js`).
  Todos los formularios de receta piden ya a la IA con lo que hay en pantalla
  (`borrador` en `/api/cena/receta`, `componerMaterialDeBorrador`): lo
  que hace el botón está en la entrada de la 2.11.0. **`raciones` se ve y se corrige** («Para cuántos») y ya
  no se vacía al cambiar los ingredientes. Queda: un plato que aún no se ha
  añadido no ofrece la fila.
- **Lo que se corrige se guarda al salir (2.9.0).** `guardarAlVolver`
  (`pantallas.js`) esconde el verbo que se llame **exactamente «Guardar»** y lo
  toca al salir; «Crear» y «Añadir» se siguen viendo, así que un formulario nuevo
  elige con el nombre de su verbo. Una pantalla que no es formulario lo hace con
  `capa.alSalir = { cambiado, guardar }`. **Solo se guarda si `loPuesto` ve el
  cambio**: un control propio que no use `aria-pressed`, `aria-checked` ni un
  campo tiene que decirlo con `data-puesto`, o lo cambiado se pierde. Queda:
  cerrar la aplicación con un formulario abierto no lo guarda.
- **Lo que se rellena también entra por la derecha (2.8.0).** Decidido como
  A1 · B1 · C4 · D1 en `specs/propuesta-pantallas-y-quien-lo-trae.html`; manda
  `specs/aplicacion-nativa.md` §2 y §3. **`abrirFormulario`** (`pantallas.js`) para
  crear, editar y elegir, con `cerrarFormulario()` al guardar; **`abrirHoja` solo
  para preguntas de sí o no**, y se pone encima sin perder lo de debajo. Volver
  con cambios pregunta (`alSalirDe`), comparando lo puesto con lo que había al
  primer toque; `guardaSolo` lo evita. Lo que más abajo diga «hoja» de un
  formulario es de antes de esto. **«Lo trae» se elige entre la gente**
  (`vistas/quien-lo-trae.js`): `plato.lo_traen` (migración `0040`) lleva personas,
  `familia:<id>` o `casa`, y `lo_trae` los nombres por escrito. Desde la
  2.14.1 quien está en varias familias sale ahí una sola vez (`sinRepetirGente`),
  y desde la 2.15.2 también en «Quién viene». Queda: confirmar en el
  teléfono el teclado al abrir un formulario.
- **Cuánto hay de cada plato, y las recetas desde Claude (2.7.0).** `plato.cantidad`
  y `plato.nota` son texto libre (migración `0039`) y no entran en la cuenta de
  la compra. `apuntar_receta` escribe el texto y `ingredientes_datos` de la misma
  lista. **«Quién viene»** (`vistas/comensales.js`) elige por familias los
  participantes del evento y de ahí salen los comensales. **Xmas OPS se deja antes de lo previsto**: sus comidas ya están en
  producción, y sus once recetas también, enlazadas a sus platos salvo la del
  nigiri, que no está en ningún menú, pasadas por MCP
  y no por este repositorio. El recetario no tiene campo de fuente: va al final
  de la nota.
- **Gente, por familias (2.4.0).** Especificado en `specs/familias.md`, sobre el
  modelo de Xmas OPS. Conmutador «Personas · Familias»; cada familia es una fila
  y su pantalla (`vistas/familias.js`, reglas en `js/familias.js`). Tablas
  `familia` y `familia_miembro` (migración `0036`): una persona puede estar en
  varias, con una relación en cada una. **No tienen que ver con el círculo
  «familia»** ni con `rama`, que se retiró. Las escribe solo quien administra.
  **«Pegar una lista»** es cómo entran los amigos de Ballenita y la extendida de
  Xmas OPS sin pasar por este repositorio, que es público: los nombres no van
  aquí. La cola de cambios sube de 40 en 40 (`TOPE_DE_LOTE`); **desde la 2.4.1**
  `sincronizar()` devuelve la que ya esté en marcha y acaba cuando no queda nada,
  reintenta los fallos y corta la petición que no contesta en 45 segundos. Las
  dos listas ya están en producción. **Desde la 2.5.0 se puede quitar a alguien
  de Gente**, solo o con su familia (`porQueNoSeQuita`, `repartoAlQuitar`), salvo
  a quien tiene cuenta, es de casa o sale en algo apuntado. Queda: los
  cumpleaños, que ninguna trae.
- **Un sitio se archiva, y borrar pregunta (2.6.0).** `lugar.archivado`
  (migración `0038`): `lugaresDe` da los de la lista, `archivadosDe` los demás y
  `lugarPorId` cualquiera. En Sitios todo borrado pasa por `confirmarBorrado`; un
  sitio con apuntes sigue sin borrarse y ofrece archivar. Queda: desde Claude se
  ven los archivados, pero no se archiva.
- **El cuaderno de celebraciones (2.2.0, y 2.3.0 con las preguntas de la IA).** Decidido como A2 · B1 · C1 · D1,
  más el texto original, en `specs/propuesta-celebraciones.html` y especificado
  en `specs/celebraciones.md`. Qué repetir, cambiar, quitar y organizar de cada
  celebración, año a año, desde el icono de la cabecera junto a la cesta. **Solo
  existe para quien administra y vive en casa** (`llevaCelebraciones` en
  `api/src/lio.js`): a los demás no les llegan ni las claves en la instantánea,
  Claude no les ofrece las herramientas y la tarjeta de Novedades lleva
  `soloCuaderno`. Lo que se añada tiene que respetarlo en los cuatro caminos, y
  `api/test/celebraciones.test.js` lo sujeta. **Los años se juntan por el
  nombre**, no por un identificador. **Las reglas son un módulo en dos copias
  idénticas**, `celebraciones-reglas.js`, como las de la compra. **Vuelve al
  preparar**: en la hoja y la línea de un plato, en «Otros años» de la comida y
  encima de las listas de una ocasión (`vistas/celebraciones.js`). **Lo que la IA
  no entiende lo pregunta** en la revisión (`duda` en la nota propuesta, que no se
  guarda). Queda:
  cargar las notas de Nochebuena de los años anteriores. Lo de Xmas OPS se
  adelantó y está en la entrada de la 2.7.0; la Operación Legado y la web de los
  invitados se quedan allí.
- **Una aplicación más nativa (2.1.0).** Decidido como A1 · B1 · C1 · D1 · E1 ·
  F1 en `specs/propuesta-aplicacion-mas-nativa.html` y especificado en
  `specs/aplicacion-nativa.md`, que manda sobre `specs/ux.md` en navegación,
  hojas, formularios, «+» y listas. **Lo que se mira es una pantalla y lo que se
  rellena es una hoja**: `abrirPantalla(titulo, construir, acciones, { clave,
  otraVez, viva })` en `pwa/publico/js/pantallas.js` apila por la derecha, y
  `abrirHoja` se queda para crear, editar, elegir y confirmar. `ctx.refrescar()`
  repinta la pestaña y la pantalla de arriba con su `otraVez`; una que al
  repintarse no se vuelve a abrir —su objeto ya no está— se cierra sola. Con un
  borrador a medias, `ctx.refrescar({ pantallas: false })`. **Los verbos de una
  hoja se escriben como siempre**, en un `.acciones` al final, y `abrirHoja` los
  sube a la barra; `en-su-sitio` los deja donde están. **`campo()` hace filas**
  y aparta en una subpantalla de la hoja los controles `.opciones`; en contenido
  que llega más tarde hay que llamar a `agruparCampos`. **El «+»** es de la
  pestaña (`abrirMenu`), no hay `fab`, y los plugins lo llevan en su pantalla.
  **Ajustes se abre desde el nombre** (la inicial, hasta la 2.15.1), con lo que espera dentro, en
  «Pendiente»; «Avisos» pasó a llamarse «Notificaciones», y los siete encargos
  de IA son siete filas (`ENCARGOS`). El aspecto está al final de
  `estilos.css`. Todo lo que más abajo diga «hoja» de un detalle, botón
  flotante, sobre en la cabecera o apartados plegables de Ajustes es de antes de
  esto. Queda por confirmar en el teléfono: el arrastre desde el borde
  izquierdo frente al gesto propio de Safari en la web, y la semana en
  pantallas de menos de 700 puntos de alto.
- **Una comida con invitados se crea a la vista (2.0.0).** El tipo «Comida o
  cena» solo estaba dentro de «Más» y no se encontraba. Ahora es una fila del
  «+» (`abrirMenuDeNuevo`) y un botón en «Con invitados», los dos sobre
  `abrirFormularioEvento(ctx, { tipo })`; los comensales suben, y al crearla se
  abre su hoja. «Con invitados» enseña también las que no tienen compra
  (`comidasDeLaCesta`). El salto a la 2.0 es de numeración, pedido así.
- **La compra y las comidas con invitados (1.102.0).** Traída de Xmas OPS y
  especificada en `specs/compra-y-comidas-con-invitados.md`. **La cesta** está
  en la cabecera, entre el sobre y Ajustes, solo para quien vive en casa
  (`abrirCesta` en `pwa/publico/js/vistas/compra.js`): General y «Con invitados».
  **Una comida con invitados es un evento de tipo `comida`**, con los comensales
  en `extra` y su menú en la tabla `plato`; la compra, General o de una comida,
  en `compra` (migración `0034`, `.unavez`). **Las reglas son un solo módulo en
  dos copias idénticas**, `pwa/publico/js/compra-reglas.js` y
  `api/src/compra-reglas.js`: se edita la primera y se copia, y
  `pwa/test/compra.test.js` falla si se separan. **El repaso** propone los
  ingredientes (`POST /api/comida/ingredientes`, que no guarda ni envía la dieta
  de casa) y solo toca lo que él mismo propuso: lo escrito o corregido a mano
  (`origen: 'mano'`) y lo comprado se quedan. **Los platos repasados entran en el
  recetario con `para_invitados`** y no salen en las propuestas de diario;
  `ingredientes_datos` se vacía al cambiar el texto de los ingredientes. **Ocho
  herramientas de Claude** (`api/src/asistente-compra.js`, `SERVIDOR.version`
  1.3.0), que nombran los artículos por referencia o por su nombre y, si es
  ambiguo, no marcan nada. Una hoja abierta no la repinta `refrescar()`:
  `alCambiarLosDatos` se suscribe y repinta solo la lista. Queda: **si en Capas ›
  Puntuales hay una selección de tipos hecha a mano, hay que marcar «Comida o
  cena» allí**; una comida que se repite solo tiene una compra, la de su primer
  día; y lo que quedó fuera a propósito está en el §12.
- **Adjuntos en ideas y regalos (1.101.0).** Fotos —hechas con la cámara o
  elegidas del carrete— y PDF, en la hoja de una idea y de un regalo
  (`bloqueDeAdjuntos` en `pwa/publico/js/adjuntos.js`, antes de los
  comentarios). **Se guardan en D1 y no en R2**, en base64 en la tabla
  `adjunto` (migración `0033`, corriente), para no añadir un almacén a una casa
  de cuatro: la foto se reduce en el teléfono a 1600 puntos de lado en JPEG y
  lleva miniatura de 320 aparte; tope de 1,2 MB por adjunto (una fila de D1 no
  pasa de 2 MB) y de doce por objeto (`api/src/adjuntos.js`). **La instantánea
  lleva solo la ficha** (`FICHA`); los bytes se piden con `GET
  /api/adjunto?id=…[&miniatura=1]`, que comprueba la instantánea de quien
  pide, y se pintan como URL de objeto porque un `<img>` no manda la
  credencial (`urlDeAdjunto` en `sincronizacion.js`). Un adjunto hereda la
  visibilidad de su objeto, como un comentario (`adjuntosVisibles` en
  `filtrado.js`). **Subir no va por la cola** —los bytes no caben y sin red no
  hay a dónde subir—: `POST /api/adjunto` y la ficha entra ya en la
  instantánea; quitar sí va por la cola (`adjunto: ['activo']`), y solo lo
  hace quien lo subió o un administrador. **La cámara en el iPhone necesita
  `NSCameraUsageDescription` y `NSPhotoLibraryUsageDescription`**, que añade
  `pwa/scripts/patch-ios.mjs`, y pedirla sin ellas cierra la aplicación. Por eso
  en la app la cámara y el carrete van por `@capacitor/camera`
  (`fotoNativa`), y que el plugin esté (`hayCamaraNativa` en `native.js`) es
  lo que dice que la build es nueva y lleva los permisos: en una build
  anterior solo se ofrece PDF, con una línea que lo explica. Hace falta
  archivar una build nueva desde el Mac (`npx cap sync ios` instala el
  plugin); por OTA llega la pantalla, no el permiso. En Safari, los selectores
  de archivo de siempre, y funciona ya. **Y desde la 1.101.1 también al
  apuntarla** (`adjuntosDelFormulario`): en una idea nueva las fotos esperan en
  el formulario y `subirTras(id)` las sube tras «Crear», sincronizando antes y
  reintentando mientras el Worker aún no ve la idea; al editar, la fila de la
  hoja. Queda: si la base crece
  demasiado con fotos, pasar los bytes a R2 sin tocar la ficha; y la
  demostración guarda las fotos solo en memoria.
- **El ciclo de vida por escenas (build 3 de la 1.3).** Compilada con el SDK
  de iOS 27, la app se paraba al arrancar en `UIApplicationMain` con
  EXC_BREAKPOINT: el SDK ya no arranca una aplicación de UIKit sin escenas, y
  la plantilla de Capacitor 7 es solo de AppDelegate. `patch-ios.mjs` añade un
  `SceneDelegate` al final de `AppDelegate.swift` (así no hay otro fuente que
  registrar en el `.pbxproj`), que reenvía los enlaces a
  `ApplicationDelegateProxy`, y el `UIApplicationSceneManifest` en el
  Info.plist con el storyboard `Main`. Y el build pasa a **3**, porque el 2 ya
  se subió. Queda: comprobar en el teléfono que avisos, Apple y la cámara
  siguen funcionando con escenas; y Capacitor 8.5 trae esto de serie, así que
  al subir de Capacitor el parche sobra.
- **iOS 26 como mínimo, y también en el Mac.** El Xcode actual ya no compila
  con el iOS 14.0 que deja Capacitor 7 en el Podfile y en el proyecto: cada pod
  fallaba con «IPHONEOS_DEPLOYMENT_TARGET is set to 14.0». `patch-ios.mjs`
  fija el mínimo en **26.0** —exactamente, no solo «como poco»: si en Xcode se
  sube a 27, el parche lo devuelve— —decidido así porque en casa todos llevan iOS 26— en
  el Podfile, en el proyecto de la app y en cada pod (un `post_install` que lo
  fuerza), y vuelve a ejecutar `pod install` si el Podfile cambia, porque
  `cap sync` ya los instaló antes del parche. Y declara
  `SUPPORTS_MAC_DESIGNED_FOR_IPHONE_IPAD = YES`: la app de iPhone corre tal
  cual en un Mac con Apple Silicon, sin Mac Catalyst y sin dejar de ser solo de
  iPhone. Y fija la versión de la app en **1.3** (`VERSION_DE_LA_APP`,
  `MARKETING_VERSION`) y el build en **4** (`BUILD_DE_LA_APP`,
  `CURRENT_PROJECT_VERSION`), que hay que subir en el script antes de cada
  subida a TestFlight. **Y regenerar el proyecto (`cap add ios`) ya no pierde
  nada**: el entitlement de Sign in with Apple lo pone el parche —sin él, entrar
  daba «error 1000»— y `sync:ios` genera el icono con `assets:ios`. Queda:
  marcar la disponibilidad en Mac en App Store Connect, y que un
  teléfono sin iOS 26 ya no puede instalar builds nuevas.
- **Un vuelo del mismo día, una línea (1.100.1).** Visto en el teléfono: en
  «Día» cada vuelo salía dos veces seguidas, 🛫 a la salida y 🛬 a la llegada,
  y se leía como repetido. `partirVuelo` (`pwa/publico/js/semana.js`) solo
  parte ya el vuelo que cruza de día; el que despega y aterriza el mismo día
  es una instancia con `tramo: 'vuelo'`, ✈️ y «llega 07:58» detrás del
  paréntesis (`textoDeLinea`). Los avisos al despegar y al aterrizar no
  cambian: `avisosDeVuelo` (`app.js`) los saca de `momentosDeVuelo`, que
  vuelve a dar las dos partes con el mismo `tramo` de antes, así que el
  identificador de cada aviso es el mismo. Esto corrige el «cada vuelo sale
  dos veces» de la 1.87.0 de más abajo.
- **Regalos: para mí y para otros (1.100.0).** Decidido como A1 · B1 · C1 ·
  D1 · E1 en `specs/propuesta-regalos-para-mi-y-para-otros.html`. La pestaña
  tiene tres apartados —«Para mí», «Para otros» y Ocasiones— y **el apartado
  Regalos se retiró** (`vistaRegalos`, sus filtros y «Ya pasaron»): a un regalo
  se llega desde su ocasión, y la tarjeta de una ocasión abierta cuya fecha
  pasó con algo sin comprar dice «N sin comprar» en vez de la fecha. Cada
  apartado lleva bajo el conmutador una línea de quién lo ve (`AYUDA`,
  `.ayuda-apartado`), y **el «+» es la primera fila de la lista**
  (`filaDeAnadir`, `.fila-anadir`): Regalos ya no tiene botón flotante
  (`fab: null`). **Quién lo ve, uno por uno**: columna `ven` en `idea` y
  `regalo` (migración `0032`, `.unavez`), una lista JSON de los de casa; la
  elige cualquiera al apuntar (`campoQuienLoVe`), de origen todos, quien apunta
  fijo y quien recibe tachado. La regla (`quedaFuera`) está en los tres
  sitios —`api/src/visibilidad.js`, `scripts/agenda/visibilidad.py`,
  `pwa/publico/js/demo.js`—; sin lista manda la de `para_todos`, que se queda
  para los teléfonos sin actualizar, y la migración tradujo lo apuntado sin
  cambiar lo que veía cada uno. Un regalo nace con la lista de su idea, y el
  Worker propaga a sus regalos el cambio de la idea (`aplicarCambio`). Claude
  cambia `para_todos` por `la_ven` en `apuntar_idea`, `editar_idea` y
  `editar_regalo` (`SERVIDOR.version` 1.2.0). «Deseo» no se dice en ninguna
  pantalla ni en lo que contesta Claude; las claves internas (`deseos`,
  `tipo: 'deseo'`) siguen. Queda: **quien administra ya no lo ve todo** si no
  se le marca; **quien tiene cuenta y no es de casa** no se puede elegir y deja
  de ver lo que tenga lista; la lista de conjunto «Por comprar · Listos» de
  todas las ocasiones no tiene sustituto (E1 era lo mínimo); y `specs/ux.md`
  §6.2 a §6.4 llevan solo una nota encima de lo que describían.
- **Festivos (1.99.0).** Decidido como A1 · B1 · C1 · D3 · E1 en
  `specs/propuesta-festivos.html`. **Los oficiales salen de
  `datos/festivos.json`**, una tabla por año copiada de los calendarios
  publicados —el laboral de Cataluña y los dos locales de cada municipio—, y
  **la regla de reserva** (fijos y Pascua) cubre lo que la tabla aún no tiene;
  las dos viven solo en `api/src/festivos.js`, que el Worker importa como JSON
  y compone en el registro (`festivos`: lugar, días del año pasado, este y el
  que viene, y `por_regla`). La aplicación y el plan de los domingos leen esa
  lista y no calculan nada. **Cada otoño hay que añadir el año siguiente** a la
  tabla —2027 tiene Cataluña y no los locales de Barcelona, que salen por regla
  y la hoja lo avisa—; tocar solo ese fichero ya despliega el Worker
  (`desplegar-api.yml`). **El lugar es de la casa**: `plugins.festivos.lugar`,
  en la hoja del plugin nuevo «Festivos» (Capas), solo administradores; hoy la
  tabla solo conoce Barcelona. **Los raros** son filas de `evento` con
  `plugin_id = 'festivo'` y tipo `festivo` (migración `0031`), añadidos desde
  la misma hoja, con a quién afectan en sus protagonistas —nadie es toda la
  casa—; se cambió «el cole» del mock por personas. **Se ven** con el día
  tintado (`data-festivo`, `--festivo`) en día, semana y mes, y su nombre como
  primera línea sin emoji ni hora. **Y una recurrente no tiene día en festivo**
  (`festivoQueAnula` en los tres sitios: `api/src/festivos.js`,
  `pwa/publico/js/festivos.js`, `scripts/agenda/festivos.py`) salvo
  `extra.en_festivos = 'si'` —«En festivos» en el formulario— o «Sí hay» ese
  día, que es `evento_dia.hay_en_festivo` (migración `0031`); un festivo de
  alguien solo anula lo suyo. Sale tachada con «festivo», no avisa y Claude la
  cuenta como «este día no hay». Queda: **la tabla de 2027 sin los locales de
  Barcelona** (salen en la orden de fiestas locales, en diciembre); otros
  lugares, que piden su fila en la tabla y su regla; los festivos no entran en
  el «+» ni se apuntan desde Claude (C2 y C3 no se eligieron); y el aviso de
  festivos viene en «Nunca».
- **Desde Claude también se cambia, se borra, se marca y se comenta (1.98.0).**
  Diez herramientas más en `api/src/asistente.js` —`ver_detalle`,
  `editar_evento`, `editar_idea`, `editar_regalo`, `editar_apunte`,
  `editar_mejora`, `borrar`, `marcar_hecho`, `marcar_paseo_de_lio` y
  `comentar`—, todas en el Worker y sin migración. **Todo se nombra por
  referencia**: cada línea de las consultas y cada «apuntar» llevan la suya
  entre corchetes (`[evento:…]`, `[idea:…]`; la de una noche es su id,
  `cena:AAAA-MM-DD`), y `porRef` la busca solo en la instantánea de quien
  pregunta, de modo que lo que su cuenta no ve contesta igual que lo que no
  existe. **Las reglas son las de la pantalla, y donde ya las aplica el Worker
  se le dejan a él** —un apunte lo borra quien lo escribió o quien administra,
  un comentario solo su autor, un sitio se borra vacío (aquí se comprueba
  antes para decirlo mejor), un evento importado no se toca—; las que solo
  vivían en la aplicación se repiten aquí: la serie entera y la idea con
  regalos piden `confirmado`, con `fecha` se quita un día de lo que se repite
  escribiendo `evento_dia` con `cancelado: 1`, de una recurrente o una escapada
  solo se cambian título, sitio y notas, y Lío sigue a `marcarHecho` y
  `marcarNoHecho` de `pwa/publico/js/lio.js`: el turno ajeno que venció sin
  marcar es un trato y se rechaza, y «no salió» solo del propio. Borrar es
  apagar, y lo que cuelga lo ordena `derivarEstados`: entregar un regalo cierra
  su idea y quitarlo la devuelve al banco. Después de cambiar algo se relee y
  se enseña cómo queda (`asiQueda`); si con el cambio la cuenta deja de verlo
  —ponerse uno mismo entre quienes reciben una idea— se dice en vez de fallar.
  `SERVIDOR.version` es 1.1.0. La aplicación sube a la 1.98.0 solo por el texto
  de quitar el enlace en Ajustes, que ya no puede decir «consultar y apuntar»,
  y por su tarjeta de Novedades. Queda: **devolver un día quitado («Sí hay»)**,
  descartar una idea sin borrarla, votar un apunte, el día, la hora y quién
  lleva de una recurrente y los tratos siguen siendo solo de la aplicación.
- **Claude, por MCP (1.97.0).** La agenda se sirve a Claude como servidor MCP
  desde el propio Worker, en `/mcp/<enlace>`: cada persona crea el suyo en
  Ajustes › Claude y lo pega en Claude como conector personalizado
  (`docs/conectar-claude.md`). **El enlace es la credencial y no se guarda**:
  `enlace_mcp` (migración `0030`, corriente; `specs/modelo-datos.md` §2.11)
  tiene solo la mitad al azar, y la otra es un HMAC con `SESION_SECRETO` que se
  recalcula para comprobarlo y para volver a enseñarlo
  (`api/src/mcp/enlace.js`); uno vivo por persona, se comprueba la cuenta en
  cada petición y `restosDeCuenta` lo apaga en la baja. **El protocolo**
  (`api/src/mcp/protocolo.js`) es sin estado y habla las dos épocas: el saludo
  con `initialize` hasta la 2025-11-25 y, desde la 2026-07-28, `server/discover`
  con la versión en cada petición, `resultType` y `ttlMs`/`cacheScope`; se probó
  con los clientes de los SDK oficiales 1.32.1 y 2.3.1, este en los dos modos.
  **Las diez herramientas** (`api/src/asistente.js`, cinco `ver_*` y cinco
  `apuntar_*`) leen la instantánea del dueño del enlace y escriben por
  `aplicarLote`, sacado de `recibirCambios` para que la cola del teléfono y
  Claude no puedan escribir de dos maneras; lo leído se compone con `lineaDe`,
  `lineaDeLio`, `arranquesEntre` y `derivadosDe`, ahora exportados, sin otra
  copia de las reglas. Apuntar dos veces lo mismo no lo duplica, un nombre o un
  sitio dudoso vuelve para preguntar, y crear un sitio o sustituir una cena
  piden `crear_sitio`/`reemplazar` explícitos. Y `ver_mejoras` es el transporte
  que faltaba para las mejoras: quien trabaje en el repositorio con Claude Code
  puede leerlas con su enlace. Las pruebas de esto corren contra SQLite de
  verdad con todas las migraciones (`api/test/apoyo/d1.js`, sobre
  `node:sqlite`). En Ajustes, las filas de verbos del apartado llevan
  `.acciones.en-su-sitio`: pegajosas al pie, como las de un formulario, tapaban
  la explicación. Queda: **los vuelos repetidos solo se juntan si la línea es
  idéntica**; y **la conexión desde claude.ai, el escritorio y el móvil está sin
  probar de verdad**: aquí solo con los clientes de los SDK. (Editar, borrar,
  marcar y comentar, que también quedaban, llegaron en la 1.98.0.)
- **Días que no hay, «por su cuenta» y la receta (1.96.0).** Decidido como
  A1 · B1 · C1 en `specs/propuesta-recurrentes-y-recetas.html`. **«No hay …
  este día» pregunta antes**, y el día cancelado ya no desaparece: las vistas
  que lo enseñan piden `instanciasEn(…, { conCanceladas: true })` (semana,
  detalle del mes y día) y lo pintan tachado (`data-cancelada`); su hoja dice
  «Este día no hay» con «Sí hay», que escribe `cancelado: 0`. Avisos,
  redacción y marcas del mes siguen sin contarlo. **«Por su cuenta»** es un
  «otro» con texto fijo (`POR_SU_CUENTA`, `esPorSuCuenta`,
  `partesDelReparto` en `pwa/publico/js/plugins.js`), chip propio en Cambiar
  junto a «Nadie», y se lee aparte en los tres sitios —la línea, `lineaDe` en
  `api/src/redaccion.js` y `_reparto` en `scripts/agenda/mensaje.py`—: «va
  por su cuenta», «vuelve por su cuenta», y «lleva y recoge Ana» cuando
  coincide la persona. **La receta escrita**: columnas `ingredientes` y
  `pasos` en `receta` (migración `0029`, `.unavez`), un encargo de
  instrucción fija (`INSTRUCCION_RECETA_POR_DEFECTO`,
  `componerMaterialDeReceta`, `interpretarReceta`, `POST /api/cena/receta`)
  que devuelve y no guarda; la noche enseña ingredientes y pasos
  (`bloqueDeReceta` en `vistas/cenas.js`) o «Cómo se hace», que los pide y
  los guarda por la cola; el formulario de la receta los edita y tiene
  «Escribirla con IA», y su antiguo «Cómo se hace» pasa a «Cómo se cocina».
  **Y lo guardado durante una sincronización ya no se pierde**: `sincronizar`
  vuelve a aplicar sobre la respuesta lo que siga en la cola y da otra vuelta
  (`otraVuelta`); era lo que dejaba la cena elegida sin verse hasta refrescar.
  Queda: la academia cancelada por error se devuelve tocándola en la agenda
  con «Sí hay»; el plan de los domingos no enseña los días que no hay.
- **El día de una recurrente (1.95.0).** Decidido como A4 · B2 · C1 en
  `specs/propuesta-dia-de-recurrente.html`. La hoja de un día de una
  recurrente dice quién va en la línea de la fecha (`quienesDeLaRecurrente`,
  con el apodo) y ya no lleva «De quién es», el rótulo «Este lunes 5» ni la
  pista. Quién lleva y quién recoge es una línea, «Lleva Ana · recoge
  Óscar», con «Cambiar» (`bloqueDelDiaDeActividad`); lo que espera respuesta
  sale debajo. «Cambiar» abre otra hoja (`abrirLlevaYRecoge`) con los chips
  de siempre y «otro» como fila de escribir sin caja, la de Sitios
  (`.fila-otro-escribir`, «+» al escribir); elegir vuelve al detalle. «No hay
  … este día» sigue al pie. Queda: el formulario de la actividad
  (`vistas/plugins.js`) conserva su campo de «otro» con «Vale».
- **El día arriba, con sus flechas (1.93.0).** En «Día» el título de la
  agenda es la fecha (`tituloDelDia`, ya sin saludo) con dos flechas a los
  lados (`.titulo-dia`), y la fila de mandos pierde las suyas en esa vista;
  el texto se encoge y recorta antes que partirse. El compartir del día sale
  siempre, también vacío («Nada apuntado.»). El arrastre es el de la semana:
  `.cuerpo-dia` lleva `touch-action: pan-y` y `deslizarVertical` con la misma
  regla de caber en pantalla. La versión deja de pintarse al pie del día
  (`pieDeVersion` queda sin uso; la versión está en Ajustes), lo que deja sin
  efecto el «la aplicación escribe la suya abajo a la derecha en Hoy» de la
  forma de contar cada vuelta.
- **El día, más fácil de leer y de rellenar (1.94.0).** El título de «Día»
  es solo la fecha (`tituloDeAgenda` en `vistas/semana.js`), y **en las tres
  vistas las flechas se sustituyen por un icono de calendario** junto al
  conmutador (`icono('calendario')`), que abre la hoja «Ir a un día» con el
  calendario propio ya desplegado (`abrirIrADia`, sobre `selectorDeFecha`);
  elegir lleva la vista que sea a ese día. Pasar de uno en uno queda para el
  deslizamiento. Por debajo de 400 puntos «Capas» se queda en su icono. Por encima de 18 letras
  el mes se abrevia sin «de» («Domingo 4 Oct», `tituloDelDia`). La pregunta de
  repetir la cena de ayer solo sale mirando hoy.
  Las monedas de Lío del día llevan el apodo o el nombre
  entero (`monedaDeLio(turno, ctx, { nombre: true })`); la semana y el mes
  siguen con iniciales. **Dos toques en una fila del riel abren el formulario**
  con ese día y esa hora —y media si se toca en la mitad de abajo—
  (`dobleToqueEnHueco` en `vistas/hoy.js`, `abrirFormularioEvento(ctx, { fecha,
  hora })`); en un día sin nada con hora, dos toques en la línea abren el
  formulario de ese día. Los botones de dentro de la fila no cuentan como hueco.
  Queda por confirmar en el teléfono que el doble toque no choca con el zoom de
  Safari (la aplicación ya lleva `touch-action: manipulation`).
- **El día, en orden (1.92.0).** Lo que se pidió para Hoy se aplicó sobre la
  vista «Día» con las recomendadas de `specs/propuesta-hoy-orden.html` (A1 ·
  B1 · C1 · D1; la ronda quedó sin contestar en el PR #171): Lío es una fila
  con «Lío» a la izquierda y las monedas (`.hoy-fila`), la cena otra fila
  igual justo debajo, después el riel y al final, en `.hoy-notas`, la frase
  del día y la voz de Lío. Se arregla el «null» que salía mirando otro día
  —`append` nativo convierte `null` en texto—, los turnos de «ayer» solo
  suben mirando hoy, y las flechas se esconden hasta 459 puntos para que los
  mandos quepan en una fila.
- **Hoy pasa a la agenda como «Día» (1.91.0).** La pestaña Hoy se retiró de
  la barra (cinco entradas para quien vive en casa, Agenda la primera) y su
  contenido es la vista «Día» de la agenda, primera del conmutador y la de
  por defecto (`modo = 'dia'` en `vistas/semana.js`), así que la aplicación
  abre en ella. `cuerpoDelDia(dia, ctx)` y `tituloDelDia` (`vistas/hoy.js`)
  sirven cualquier día: el saludo como título si es hoy, la fecha si no; las
  peticiones, las escapadas, la frase del día, el aviso de sincronización y
  la versión solo salen mirando hoy. Las flechas y el deslizamiento pasan de
  día en día; volver a tocar «Agenda» vuelve a hoy. **Y un día sin nada con
  hora ya no dibuja el riel**: una línea. `pintarHoy` sigue existiendo pero
  ya no está en `PESTANAS`. Queda: la ronda de `specs/propuesta-hoy-orden.html`
  (orden Lío · cena · día · notas, cómo rotular a Lío y la cena) está sin
  decidir en el PR #171; y `specs/ux.md` §6.5 y §11 todavía describen Hoy como
  pestaña.
- **Hoy, como una línea del tiempo (1.90.0).** Decidido como A2 · B3 · C2 ·
  D2 en `specs/propuesta-hoy-como-la-agenda.html`. `bloqueDelDia`
  (`vistas/hoy.js`) es un riel de una fila por hora —de las 8 o antes a las 22
  o después—, cada cosa en la fila de su hora con la misma línea que la semana
  (`lineaDelRiel`, sobre `textoDeLinea`), lo pasado atenuado y `.riel-ahora` a
  la hora de ahora; lo que no tiene hora va encima. Lío son solo las monedas
  de la agenda (`monedaDeLio`, ahora exportada), con las de ayer sin marcar
  detrás de «Ayer»: marcar desde Hoy pasa de un toque a dos, a sabiendas. Se
  quedan la frase del día, la voz de Lío y «Esta noche». `tarjetaDelDia` y
  `filaDeTurno` dejan de usarse en Hoy. Queda la segunda parte: llevar este
  día a la agenda como vista «Día» y quitar Hoy de la barra.
- **Agenda: semana y mes (1.89.0).** Se retiró la vista de lista
  (`vistaLista` y sus rótulos de proximidad y de día, con `.lista-dia`): con
  la semana enseñando cada día entero ya no hacía falta. El conmutador tiene
  dos posiciones y `fechaQuePropone` ya no distingue la lista. Una semana que
  cruza de mes se titula con los meses abreviados para caber en una línea
  (`mesesDe`: «Sep – Oct 2026», «Dic 2026 – Ene 2027»), y el botón de capas
  lleva el rótulo «Capas», que se esconde por debajo de 340 puntos. Queda:
  `tarjetaDeEvento` sigue sirviendo al detalle del mes y a Hoy, y
  `specs/ux.md` §10 todavía describe la lista.
- **El tipo «Recurrente» (1.86.0).** Lo que quedaba de la 1.85.0: el plan de
  los domingos y la redacción leían el tipo `entreno` y el WhatsApp decía
  «🏃 academia». Hay un tipo nuevo, `recurrente` (🔁), en
  `datos/catalogos.json`, en la semilla `0002` y en la migración `0028`
  (`.unavez`), que además pasa a él las actividades que seguían en `entreno`.
  El formulario de la actividad escribe siempre `recurrente`, y el tipo queda
  fuera del selector de un evento puntual (`TIPOS_DE_OTROS_PLUGINS`). Una
  actividad cuyo título empieza por emoji conserva ese emoji, como cualquier
  evento. **Y «Extraescolares» seguía saliendo en el menú del «+»**: guardar
  la hoja del plugin escribía el nombre y el emoji de origen en
  `configuracion` aunque nadie los tocara, y lo escrito manda.
  `DE_ORIGEN_ANTES` en `pwa/publico/js/plugins.js` lee «Extraescolares» y 🐴
  como no escritos; el emoji de origen pasa a 🔁 y los textos de la hoja y del
  formulario dicen «recurrente» en vez de «actividad».
- **Recurrentes (1.85.0).** Decidido como A2 · B1 · C1 en
  `specs/propuesta-recurrentes.html`. El plugin `extraescolares` se llama de
  origen «Recurrentes» (el identificador no cambia, ni `plugin_id:
  'extraescolar'`) y la hoja de una actividad escribe «Recurrente» en vez del
  nombre de su tipo, que sigue siendo `entreno` en los datos. «De quién es»
  admite varias personas (sin `unica`), y la línea de la semana lleva entre
  paréntesis quién va, con el apodo, y detrás, en `linea.tras`, las flechas de
  quién lleva y quién recoge. C1 es quitar desde la hoja de Viajes el enlace
  que pegó Óscar y quedarse con el calendario de siempre (`cal-viajes`, por el
  secreto `VIAJES_ICAL_URL`). Queda: si un administrador había bautizado el
  plugin, ese nombre manda sobre el nuevo; y el plan de los domingos y la
  redacción siguen viendo el tipo `entreno`.
- **Los vuelos, una vez y con despegue y aterrizaje (1.84.0).** Cada vuelo
  salía dos veces porque el identificador de un evento importado sale del
  calendario y del UID (`idDeViaje` en `api/src/viajes.js`), y el feed de
  Óscar estaba enganchado en dos calendarios. `sinVuelosRepetidos`
  (`pwa/publico/js/modelo.js`) se queda con uno por número de vuelo y hora de
  salida —el que lleve `extra.vuelta`, si alguno— y lo usan `instanciasEn` y
  `viajesDe`. **Y en la 1.87.0 cada vuelo sale dos veces**: `partirVuelo`
  (`pwa/publico/js/semana.js`, dentro de `instanciasEn`) lo parte en el
  despegue a su hora de salida y el aterrizaje a la de llegada, cada uno en
  su día, con `tramo` en la instancia; la línea pone 🛫 o 🛬 por él. El 🛫/🛬
  por ida y vuelta de la 1.84.0 se retiró. **Y desde la 1.88.0 cada vuelo
  suena al despegar y al aterrizar**, a la hora exacta (`avisosDeVuelo` en
  `app.js`, antelación `'momento'` en `native.js`), aparte del aviso previo y
  también con los avisos remotos puestos. Decidido como A3 · B1 · C1 · D1 en
  `specs/propuesta-avisos-de-vuelo.html`: el interruptor está en Ajustes ›
  Avisos (`agenda.avisos.vuelos`, de este teléfono), suenan **todos** los
  vuelos que quien mira ve, con el nombre de quien vuela, y viene encendido
  de origen: Ana recibe los de Óscar sin tocar nada. Son avisos locales, así
  que cada teléfono los programa al sincronizar. El aviso previo (la víspera) sigue sin programar el aterrizaje.
  **Y sobre el calendario que sobraba**: en la hoja de Viajes ya solo queda
  uno, «Viajes (Óscar)», con 41 vuelos en el feed y 41 cargados; no hay nada
  que quitar, y si un vuelo llega repetido es dentro del propio feed. Queda: **los datos siguen duplicados** —sobra uno de los dos
  calendarios, y quitarlo es lo que lo arregla de raíz—, y **el Worker y el
  plan de los domingos no deduplican**, así que la redacción con IA y el
  mensaje de WhatsApp pueden seguir contando el vuelo dos veces.
- **La semana, sin verde y deslizando otra vez (1.83.0).** Probada la 1.82.0
  en el teléfono: el arrastre lateral había dejado de cambiar de semana. La
  semana y el cuerpo del mes llevan ahora `touch-action: pan-y` —con el
  `manipulation` heredado de `body`, iOS podía quedarse también el arrastre
  lateral y cancelar el puntero—; `.arrastre-vertical` sigue mandando cuando
  cabe. **El tinte de los días con algo se retiró de la semana** («no hace
  falta resaltar»); el mes lo conserva y `data-algo` sigue en el marcado. La
  banda de un vuelo se sale su relleno (`margin: 0 -8px`) para que su emoji y
  su hora caigan en la columna de las demás líneas. Queda por confirmar en el
  teléfono que el arrastre lateral vuelve a ir: el arreglo es la causa más
  probable, no una reproducción.
- **La semana legible (1.82.0).** Probada la 1.81.0 en el teléfono, los
  títulos se cortaban: fecha y monedas dejaban unos 120 de 320 puntos.
  Decidido como A3 · B1 en `specs/propuesta-semana-legible.html`: las monedas
  de Lío se apilan bajo el número, en `.dia-columna` (envoltorio del botón de
  la fecha y de `.dia-lio`, porque un botón no cabe dentro de otro), y `.dia`
  vuelve a dos columnas; el título de una línea de la semana pasa a dos como
  máximo (`-webkit-line-clamp`). **Volver a tocar «Agenda» lleva además la
  vista a hoy** (`scrollIntoView` del `.dia[data-hoy]`, o arriba si la vista
  no lo dibuja). Queda: un día vacío o con un solo evento mide ahora lo que
  la pila de monedas, unas tres líneas.
- **La semana, como el mes (1.81.0).** Decidido como A1 · B2 · C1 en
  `specs/propuesta-semana-como-mes.html`. Lío deja de ser dos líneas por día
  (`lineaDeLio` y su CSS se retiraron): las mismas monedas del mes
  (`monedaDeLio`) en una tercera columna de `.dia`, arriba a la derecha, que
  abren la hoja del turno. El día con algo lleva fondo tintado (`data-algo`) y
  hoy pasa de tinte a borde en tinta, lo que deja sin efecto el «hoy conserva
  su tinte» de la A4 de `propuesta-separacion-dias.html`. **La semana también
  se arrastra en vertical** (`deslizarVertical`), pero solo se queda el dedo
  (`.arrastre-vertical`, `touch-action: none`) cuando cabe entera en la
  pantalla; si no cabe, arrastrar desplaza y el gesto no salta. Queda: el
  orden «la mañana abre el día y la noche lo cierra» (E1) ya no se ve en la
  semana, solo en las monedas (☀️ primero).
- **El mes marca los días con algo y Lío va en monedas (1.80.0).** Decidido
  como A2 · B3 · C2 en `specs/propuesta-mes-marcas-y-lio.html`. La celda con
  algo lleva fondo tintado suave (`data-algo`); Lío no cuenta porque no entra
  en el reparto. En el detalle del día, los turnos de Lío dejan de ser
  tarjetas: dos monedas junto a la fecha con el sol o la luna y las iniciales
  (`monedaDeLio`), borde en tinta si salió, en `--regalo` si no y discontinuo
  con un cambio pedido; tocarlas abre la hoja del turno (`abrirTurnoDeLio`).
  Marcar el visto desde el mes es ahora abrir la hoja; desde Hoy sigue siendo
  un toque.
- **El mes, más compacto (1.79.0).** La celda del mes es solo el número: se
  retiró el punto de «hay algo» (`.mes-punto`) y la celda pasa de cuadrada a
  38 de alto; `vistaMes` pinta solo las semanas que tocan el mes (cuatro a
  seis) en vez de 42 casillas siempre. **El botón «Hoy» de la subcabecera se
  retiró**: volver a hoy es tocar «Agenda» en la barra estando ya en ella
  (`volverAHoyEnAgenda`, desde `prepararInterfaz` en `app.js`), en la vista
  que sea. **Y la parrilla del mes pasa de mes también en vertical**
  (`deslizarVertical` en `ui.js`): arriba, el siguiente; abajo, el anterior,
  como en iOS; en horizontal sigue izquierda → siguiente, como la semana. La
  parrilla lleva `touch-action: none`, así que desde ella ya no se desplaza la
  página; el detalle de debajo sí. Queda por revisar el resto de la página
  del mes, que era el siguiente paso anunciado.
- **Formularios, fechas y regalos (1.78.0).** Decidido como A1 · B1 · C1 en
  `specs/propuesta-formularios-fechas-regalos.html`. **Lo que apunta un
  administrador —idea o regalo, no un deseo propio— no lo ve quien no lo es**,
  salvo `para_todos` («También las niñas», `campoParaTodos` en
  `vistas/regalos.js`), en los tres sitios de la regla y en
  `specs/modelo-datos.md` §6; migración `0026` (`.unavez`), cero de origen, así
  que lo ya apuntado por los mayores dejó de verse para las niñas hasta que se
  marque. Las pruebas viejas de visibilidad que usaban ideas de Ana para probar
  otras reglas llevan ahora `para_todos`. **La fecha al añadir es la del día
  que se tiene delante**: `diaMirado` en `vistas/semana.js` (el último día
  abierto, si cae en el periodo), «+ Añadir a este día» en la hoja de un día
  abre el menú de nuevo con esa fecha, y un evento de hoy propone la siguiente
  hora en punto (`siguienteEnPunto`), que se cae si se cambia de día. **Los
  formularios comparten forma**: la hora sube junto al Cuándo, `masOpciones`
  en `ui.js` es la línea «Más: …» común (evento, idea, persona) y los botones
  de una hoja se quedan pegados al pie (`.hoja .acciones`, `sticky`). Queda:
  pasar a `masOpciones` los formularios que aún no la usan (actividad,
  escapada, sitio, apunte, receta); y en la noche de Cenas los botones pegados
  al pie pueden tapar un momento las propuestas de debajo al bajar.
- **Cenas, segunda vuelta (1.77.0): la tira arriba y una fila por noche.**
  Decidido como A1 · B2 · C1 · D4 en
  `specs/propuesta-cenas-segunda-vuelta.html`, tras probarlo en el teléfono.
  La subcabecera es la tira de meeting-ops-air (`tiraDeLaSemana`), con lo
  pasado atenuado y tocable, y la lista solo lleva de hoy en adelante.
  Rellenar la semana es una fila por noche con casilla, flechas y destello
  (`abrirRellenar`); lo ya apuntado es la primera alternativa (`laQueHay`), y
  «De las de siempre» propone del recetario sin IA (`deLasDeSiempre`, en
  `pwa/publico/js/cenas.js`). **Y una frase del modelo ya no se apunta como
  cena**: `interpretarCenas` solo acepta líneas con la raya y longitud de
  plato, y al rellenar varias noches, si falta alguna, `/api/cena/proponer`
  contesta 503 en vez de apuntar a medias. Pasó de verdad: una negativa del
  modelo quedó como la cena del jueves.
- **Cenas está construido (1.76.0), y es la sexta pestaña.** Lo decidido
  está al pie de `specs/propuesta-cenas.html` (A4 · B1 · C1 · D1 · E1 · F1) y
  la pantalla, en `specs/ux.md` §12.5; las tablas en `specs/modelo-datos.md`
  §2.10. **La barra tiene seis entradas** para quien vive en casa y cinco para
  quien no: `.tabbar` reparte columnas con `grid-auto-flow` y `refrescar()`
  esconde la pestaña cuando la instantánea no trae `cenas`, que es lo que
  pasa fuera de casa. Dos tablas (migración `0025`, corriente): `receta` y
  `cena`, esta con identificador `cena:<fecha>` como el de un paseo, un
  plato enlazado o en texto, **lo de las niñas aparte**
  (`ninas_receta_id`/`ninas_texto`) y el veredicto `repetir`/`no_mas`. Cómo
  se cocina, la dieta y la línea de las niñas son tres casillas de
  `configuracion` (`cenas.*`, `api/src/cenas.js`) que viajan como
  `cenas_casa` y escribe solo quien administra, por la cola como tipo propio.
  Las propuestas son **el séptimo encargo de IA** (`ia.cena`,
  `/api/cena/proponer`, `componerMaterialDeCena` e `interpretarCenas` en
  `api/src/redaccion.js`): cinco para una noche o una por noche vacía al
  rellenar la semana, y lo que hay en casa viaja con la petición y no se
  guarda. Elegir una la escribe en el recetario y en la noche
  (`elegirPropuesta`, `pwa/publico/js/cenas.js`). En Hoy, «Esta noche» con
  «Cambiar», y la pregunta de si repetir lo de ayer, una vez. La demostración
  compone las noches de la semana en curso en `demo.js`, porque con fechas
  fijas saldría vacía. Lo que queda: **el plan de los domingos no habla de
  las cenas** —Cenas no es un plugin de la agenda y no entra en él—; **con
  qué se juzga que una semana está equilibrada**, que hoy es solo lo que se
  le pide al modelo; **los viajes no cuentan como «no está»** en el material,
  solo las ausencias; y el «cómo se hace» de una receta elegida es la frase
  del porqué, no una receta escrita.
- **Cada día en su tarjeta, la IA cuenta el día entero y el apodo (1.74.0).**
  La separación entre días se decidió como A4 en
  `specs/propuesta-separacion-dias.html`: `.dia` es una tarjeta con borde y
  fondo, `.semana` reparte 10 puntos entre ellas y hoy conserva su tinte como
  fondo. **La redacción con IA de un día lo cuenta todo**: `componerMaterial`
  en `api/src/redaccion.js` resuelve ya los santos, las ausencias y los «fuera»
  de un viaje (`visiblesDe`), pone la hora de ese día de la semana en una
  actividad con horario, añade quién lleva y quién recoge —de casa o «otro»,
  con el día suelto mandando— y quiénes van a una escapada, y cierra con la
  línea de Lío (`lineaDeLio`, con la fila escrita y las ausencias). **Y el
  tiempo verbal lo dice el material y no la instrucción**: `nota` —«es dentro
  de tres días: cuéntalo en futuro», «es hoy: en presente»— va entre el título
  y la lista, con `hoy` calculado en hora de Madrid en `index.js`
  (`hoyEnCasa`), para que no dependa de la instrucción editable de Ajustes.
  Lo mismo para un periodo, por su primer día. **El apodo** es una columna
  de `persona` (migración `0024`) que se escribe en la ficha («Cómo la
  llamáis») y se usa donde se habla en casa: `inicialesDe` (Lío y las
  pastillas de la semana), la redacción (`nombreCorto`) y el plan de los
  domingos (`nombre_corto`); Gente y la ficha siguen con el nombre. Mariona es
  Falu, y eso se escribe en su ficha.
- **Ocho cosas de la agenda, decididas y construidas (1.72.0).** La ronda
  está en `specs/propuesta-ocho-cosas.html` (A4 · B1 · C4 · D1 · E1 · F1 ·
  G1 · H1). **Sin red ya no se queda en negro**: `iniciar`
  (`sincronizacion.js`) no espera a la primera sincronización si hay
  instantánea guardada, y `arrancarAplicacion` lleva un vigilante de dos
  segundos que pinta con lo que haya y lo dice. **Una actividad va cada día
  a su hora**: `extra.horario[dia] = {desde, hasta}`, una fila de reloj por
  día marcado en el formulario, y lo leen `ocurrencias` en los tres sitios
  (`horarioDelDia` / `horario_del_dia`) y el aviso previo del Worker; el
  inicio y el fin del evento se quedan con los del primer día, para quien no
  sabe de horarios. **«Otro» en quién lleva y recoge**: alguien que no es de
  casa, como texto, y viaja como `otro:<nombre>` allí donde cabe un
  identificador de persona (`esOtro`, `comoOtro`, `columnasDeQuien` en
  `pwa/publico/js/plugins.js`); en la base son columnas aparte
  —`evento_dia.lleva_otro/recoge_otro`, `trato_dia.nuevo_otro`, migración
  `0023`— porque las de identificador son claves a `persona`; los últimos
  escritos vuelven como chips (`agenda.otros`). Pasárselo a «otro» desde lo
  de otro es una propuesta a quien lo tenía. **El reloj propio**
  (`selectorDeHora` en `ui.js`, dos columnas: horas y cuartos) sustituye a
  los tres campos de hora del sistema, y las dos fechas que quedaban
  —nacimiento en la ficha, fecha de ocasión— van por `selectorDeFecha`.
  **Lío va en orden**: la mañana cuenta como las 8 y abre el día, la noche
  como las 21 y lo cierra, como primera y última línea de la semana
  (`lineaDeLio`), y con el mismo orden en la lista y en el detalle del mes;
  el carril y su cabecera se retiraron. **La semana no tiene techo**: se
  ven todas las líneas del día y `TECHO_EVENTOS_DIA` deja de usarse allí.
  **La barra del margen es por fecha**: `iso(inicio) !== iso(fin)`, que es
  lo que se quiso escribir; comparaba instantes y marcaba cualquier cosa con
  hora de fin. **Solo los de casa tienen cuenta, y se vuelve a enganchar a
  quien ya la tiene**: la bandeja ofrece a los de Familia tengan cuenta o
  no, sin selector de círculo, y aprobar sobre quien ya tiene sustituye su
  Apple ID y barre sus aparatos y preferencias (`prepararVinculo` en
  `api/src/cuentas.js`, con `restosDeCuenta`); las sesiones del teléfono
  anterior caducan solas porque buscan a la persona por su Apple ID. Una
  ficha nueva con cuenta nace en Familia y solo si queda sitio. Lo que
  queda: el desplazamiento del reloj a la hora elegida se hace al abrir y
  no anima; el «otro» no entra en tratos como destinatario ni en avisos,
  a propósito; y las cuentas que ya existían fuera de casa (la abuela de la
  demostración) se quedan como están.
- **La agenda se compone de plugins, y está construido.** Seis: Lío, Viajes,
  Cumpleaños y santos, Puntuales, Extraescolares y Fin de semana; **dos familias**
  —lo derivado de otra cosa y lo escrito a mano— y una hoja, «Qué hay en la
  agenda», que se abre desde la propia agenda con el botón de capas junto al
  periodo, con una fila por plugin y su hoja completa detrás. Lo decidido está
  sellado al pie de `specs/propuesta-plugins-agenda.html` (A1 · B1 · C1 ·
  D1+D2+D4+D5 · E2) y de `specs/propuesta-plugins-hojas.html` (A3 · B1 · C2 ·
  D1 · E1 · F2 · G1 · H2 · I1 · J3 · K1 · L3 · M2 · N2 · O2). **Los mandos
  comunes** —enseñar en mi agenda, hasta qué círculo llega, aviso previo, nombre
  y emoji— van en `configuracion` bajo `plugins.<id>` (`api/src/plugins.js`,
  cambio de tipo `plugin`, solo administradores) salvo los dos que son de este
  aparato, el interruptor y el aviso, que van en `localStorage`
  (`pwa/publico/js/plugins.js`). **El círculo se aplica en tres sitios y con la
  misma regla** —`circuloAdmite`, en el Worker al componer la instantánea, en
  el dispositivo para lo derivado y en `scripts/agenda/plugins.py` para el
  plan de los domingos—; de origen, lo de casa (Lío, actividades, escapadas)
  se queda en casa y lo demás llega a todos. **Lo escrito son filas de
  `evento` con `plugin_id` y `extra`** (migración `0021`): una actividad es una
  sola fila `semanal` con `extra.dias` y `extra.reparto`, y una escapada un
  `viaje` con `extra.lugar_id`, `vispera`, `lio` y quién va; así el plan
  semanal, la redacción y los comentarios les sirven sin más. Los días sueltos
  —«no hay hípica este día», quién lleva hoy— van en `evento_dia`, con
  identificador compuesto `dia:<evento>:<fecha>`; **quién está fuera** va en
  `ausencia`, se escribe desde la ficha, es una banda en la semana y pasa los
  turnos de Lío a quien cubra (`conAusencias`, en los tres sitios). El santo es
  una columna de `persona` («MM-DD») y se deriva como el cumpleaños; el botón
  de buscarlo va por `/api/persona/santo` con el mismo motor de redacción.
  Los vuelos de Flighty los pega cada uno (`calendario_externo.url_feed`,
  secreto que no vuelve a salir; `/api/viajes/enlace`), y `viajes.js` empareja
  ida y vuelta en un viaje y dibuja «Óscar fuera» en gris los días de en
  medio; una vuelta sin vuelo se escribe a mano en `extra.vuelta` del vuelo de
  ida. **Las fechas van en un calendario propio** (`selectorDeFecha` en
  `ui.js`), no en el del sistema. Y Hoy pregunta dos días antes de una
  escapada si Lío viene, y la víspera y el día de salir enseña cuánto queda por
  meter de la lista de Llevar del sitio enlazado. Lo que queda abierto: **el
  cambio de un día suelto de quién lleva no pasa por trato** —se escribe
  directo en `evento_dia`, cuando la K1 lo quería como en Lío, con propuesta y
  confirmación—; **el aviso previo se programa solo en local** —el remoto no
  sabe de plugins todavía—; **la voz de Lío y los avisos del Worker no leen las
  ausencias** —el plan de los domingos y la aplicación sí—; y el plugin de
  Puntuales acota los tipos que ofrece el formulario, pero no re-clasifica lo
  ya escrito.
  **Y lo que quedó abierto de esa vuelta está cerrado.** El cambio de un día
  suelto de quién lleva o recoge **pasa por trato** (K1): tabla `trato_dia`
  (migración `0022`), misma forma y mismas reglas que `trato_paseo` —la
  resuelve solo su destinatario, caduca al pasar el día—, con los dos atajos
  de Lío que no preguntan (quedarse uno con el recado, soltar el propio sin
  cargárselo a nadie; `comoCambiar` en `pwa/publico/js/plugins.js`); en la
  hoja del día son chips y no un botón que rota, porque cada toque puede ser
  una propuesta; sube a Hoy y al sobre junto a las de Lío y suena por APNs
  (`avisosDeTratoDeDia`). **El aviso previo suena desde el servidor**: un
  segundo cron del Worker (`0 7 * * *`, `api/src/recordatorios.js`) compone
  cada mañana «Mañana: …» para cada aparato con token, con la antelación de
  cada plugin; esa antelación sigue siendo del aparato (D4) y viaja con el
  token en el alta de los avisos (`dispositivo.avisos`), y con los remotos
  puestos el aparato deja de programar los suyos —salvo el turno de Lío— para
  que no suenen dos. **Y el Worker lee las ausencias**: `conAusencias` en
  `api/src/lio.js`, usado por la voz de Lío y por el aviso de «se queda tu
  turno». Lo que queda: el recordatorio remoto es solo por la mañana —a
  las nueve de aquí, con la hora de desfase del cambio horario—, así que «ese
  día» de algo con hora ya no avisa media hora antes como hacía el local; y el
  trato de un día no se propone desde el cuadro de la actividad, solo desde
  la hoja del día.
- **Un campo autorrellenado por Safari se quedaba sin letras en modo claro.**
  El nombre voluntario de la pantalla de espera (`acceso.js`, `autocomplete:
  'name'`) es justo el tipo de campo que iOS ofrece rellenar solo, y ahí
  WebKit deja de pintar con `color` —que la aplicación ya hereda de sobra— y
  pasa a `-webkit-text-fill-color`, que no hereda de nada y se queda con el
  suyo de siempre en vez del de la aplicación: en claro, texto claro sobre el
  fondo claro del campo, así que se veía el rectángulo y ninguna letra
  dentro. `input:-webkit-autofill`/`textarea:-webkit-autofill` en
  `estilos.css` fuerzan `-webkit-text-fill-color` a `--ink` y tapan el fondo
  amarillento que tampoco cede a `background` con el truco del `box-shadow`
  enorme por dentro, hacia `--hueco`. Va para cualquier campo, no solo el del
  nombre: es el mismo bicho en cualquiera que Safari decida rellenar.
- **Las ramas se probaron y se quitaron: agrupaban por familias y era un lío
  que aportaba poco.** Estuvieron construidas una vuelta entera —columna
  `rama` en `persona`, el formulario proponiéndola por apellido, la hoja
  «Ordenar por ramas», la tabla de Gente partida por separadores y el
  subtítulo de la ficha («prima · de los García»)— antes de decidir que no
  compensaban. Se retiró **la interfaz entera**: el campo del formulario, la
  hoja de ordenar, los separadores de la tabla, la línea de la ficha y la
  búsqueda por rama. **Lo que no se tocó es el dato**: la columna `rama`
  (migración `0020`) se queda tal cual, con lo que cada uno ya tuviera
  escrito, y `api/src/repositorio.js` la sigue aceptando —quitarla habría
  borrado lo que ya se hubiera apuntado de verdad, para un cambio que es de
  interfaz y no de modelo—. `scripts/agenda/modelo.py` sigue leyendo el campo
  sin usarlo, por lo mismo. El porqué de intentarlo y las opciones que se
  descartaron entonces se quedan en `specs/propuesta-ramas.html`, como
  registro de una decisión que se tomó y más tarde se deshizo.
- **El portero está extraído, y la baja llevaba una semana rota.** La auditoría
  de esta vuelta encontró que `POST /api/cuenta/baja` contestaba 500 a todo el
  mundo desde el 27 de julio —un refactor renombró `verificarSesion` en el
  `import` de `index.js` y una línea del handler se quedó con el nombre viejo;
  ninguna prueba ejercitaba la ruta—, que es la 5.1.1(v) incumplida. Está
  arreglado, y lo que lo habría cazado existe ahora: `api/test/rutas.test.js`
  pide a los handlers de verdad con una base de mentira, y los errores van por
  clases —`SinCredencial`, un solo `Rechazo`— en vez de por la regex
  `/sesión|token|firma/` que clasificaba 401 contra 500 por la redacción del
  mensaje. **Lo genérico del acceso vive en `api/src/portero/`** —Apple,
  sesiones, revocación y sala de espera— y no sabe qué es una `persona`: la
  aprobación recibe un adaptador, `api/src/cuentas.js`, que es lo único que
  conoce el esquema local, y otra aplicación con el mismo patrón —autenticación
  por Apple, autorización por la app— copia la carpeta y escribe el suyo. En la
  PWA la puerta es `acceso.js`, con sus enganches (`alEntrar`, `verDemo`,
  `pie`), y la bandeja, `bandeja.js`. El removal quedó parejo: quitarle la
  cuenta a alguien desde su ficha limpia ahora lo mismo que la baja voluntaria
  —dispositivos con su token de push, preferencias, accesos a categorías—,
  pregunta antes con el daño escrito y avisa si se va la última administradora;
  y salir o darse de baja cancelan los recordatorios locales, que seguían
  sonando sesenta días con el contenido de una agenda ajena. Los estados raros
  también: la persona aprobada nace en el círculo que diga la bandeja —antes
  caía en `extendida` y quedaba fuera de Lío sin que nada lo dijera—, reenviar
  la solicitud no pisa el correo que el administrador miraba, la caducidad de
  los catorce días cuenta desde `visto_en`, el rechazado tiene «Volver a
  pedirlo», el push de «alguien quiere entrar» se agrupa por Apple ID —insistir
  ya no tamborilea— y `identificador_apple` solo acepta `null` por
  `/api/cambios`: el vínculo lo establece únicamente la aprobación. De UI: la
  agenda pinta el regalo con el mismo texto de estado y el mismo pie que
  Regalos, fechas en palabras donde había ISO, el único `confirm()` nativo pasó
  a hoja, «Crear» al crear y «Guardar» al editar, «Cancelar» siempre a la
  derecha del verbo y en tono discreto, `--ink-faint` sube de 2,4:1 a 4,5:1,
  los blancos de toque llegan a 44 por pseudoelemento sin tocar el dibujo, el
  botón de Apple es un `<button>` de verdad que se desactiva mientras la
  petición viaja, `campo()` asocia cada etiqueta a su control y la hoja modal
  toma nombre de su título. Queda abierto: **retirar la cláusula «token sin
  `tipo` = sesión plena»** cuando caduquen los últimos viejos (a partir del 27
  de agosto); **el resto de la lista A4** —`emojiVisible` fuera de Sitios, el
  sobre con iconos dibujados en vez de emoji, las tres casillas casi iguales,
  títulos de hoja con un patrón—; y **el endurecimiento B4** —verificar el
  `nonce` de Apple, freno de tasa en `/api/sesion`, y `migrar:local`/`remoto`,
  que siguen aplicando solo de la 0001 a la 0004—. Ascender el portero a
  paquete compartido espera a que exista un segundo consumidor de verdad.
- **Entrar con Apple ya no pregunta nada, y eso vino de un rechazo de la App
  Store.** La 1.1 se cayó por la **directriz 4**: después de Sign in with Apple no
  se puede pedir un dato que el marco de Apple ya entrega, y la sala de espera
  abría un formulario con «¿quién eres?». La trampa está en que **Apple solo
  entrega el nombre en la primerísima autorización de esa cuenta**, así que un
  campo «solo para cuando falte» acaba siendo el campo de todo el mundo a partir
  de la segunda vez —y quien revisa la aplicación entra siempre por esa segunda—.
  Ahora entrar con Apple **es** pedir entrar: la solicitud sale sola con lo que
  Apple haya dado, sin nombre si no lo hay, y ponerlo es un enlace voluntario en
  la pantalla de espera. En el Worker, `registrarSolicitud` ya no lo exige y
  guarda `''` —no `NULL`, para no rehacer la tabla que la `0003` declaró
  `NOT NULL`—, reenviar sin nombre no borra el que ya hubiera, la bandeja dice
  «Sin nombre» y el aviso al administrador, «Alguien quiere entrar». Y donde
  había un formulario de reserva ahora hay un «Volver a intentarlo»: pedir un
  dato a cambio de un fallo de red era lo mismo con otra excusa. Está en
  `specs/autenticacion.md` §4, §5 y §8. Los otros dos rechazos de esa misma
  ronda —2.1(a), que no podían entrar, y 2.3.8, que el nombre bajo el icono
  decía «Agenda»— ya estaban arreglados en `main` (#72 y #113): la build
  revisada era de antes. **Y el botón dice ahora «Continuar con Apple»**, que es
  una de las tres fórmulas oficiales de Apple en español; «Entrar con Apple» no
  lo es y la directriz 4 cubre también el rótulo. De las tres, esta y no
  «Iniciar sesión con Apple» porque el botón hace las dos cosas —quien ya es de
  casa entra, y quien no, deja su solicitud—, que es justo el caso para el que
  Apple reserva «Continuar». No lo habían citado; se cambia porque cuesta una
  línea y la aplicación ya viene señalada por esa directriz una vez.
- **Sitios está construido**, y es el segundo módulo que no cuelga de la agenda.
  Un sitio es la carpeta y los apuntes cuelgan de él, con **cuatro clases que son
  verbos —Llevar, Hacer, Ir y Saber—** y «Saber» puesta de origen, para que quien
  no quiera clasificar no tenga que hacerlo. **«Llevar» no es una clase más: es
  una lista de la compra** —una línea, una casilla y un aspa, sin descripción, sin
  voto y sin hilo—, va la primera porque es lo único que se mira de pie y antes de
  salir, tocar la línea entera tacha, y lo tachado baja al final para que lo que
  falta quede arriba. Cada línea lleva su firma —quién la puso y, **solo si ya no
  es de hoy**, cuándo— y la lista se comparte sola con su verbo en el rótulo. **El
  voto enseña las iniciales de
  quien votó y no un número** —con cuatro en casa, «MA·OS» contesta la pregunta
  que de verdad se hace— y **ordena su grupo**, que es lo único que separa un voto
  de un adorno. La pestaña tiene dos alturas dentro de sí misma y no una hoja para
  el sitio. La navegación entre las dos alturas son **migas en la línea del título**
  —«Sitios › Bolonia», con «Sitios» tocable—, y para eso el título de una pestaña
  puede devolver un nodo y no solo una cadena. En la lista, cada sitio dice **de
  qué va y no cuánto tiene**: «3 llevar · 2 hacer · 1 ir». Y el emoji pasa por
  `emojiVisible`, que le añade el selector de variación: sin él, 🏖 y compañía se
  dibujan a trazo monocromo y en un título de 29 puntos parecen un icono roto.
  **Y el emoji se escribe dentro del nombre**, como en un evento, no en un campo
  aparte: el campo aparte tenía un emoji de marcador, y **un marcador con emoji
  se ve igual que un valor** —el color se lo pone la fuente y el gris del CSS no
  le llega—, así que parecía relleno, se guardaba vacío y el sitio salía sin
  emoji sin que nada lo dijera. Un marcador nunca debe ser un emoji.
  **Borrar un sitio exige vaciarlo antes**, y eso lo comprueba también el Worker,
  porque la pantalla decide con la instantánea que tenga. Compartir va a dos
  alturas con dos contenidos distintos: el sitio **sin** votos ni nombres, un
  apunte **con** su hilo entero, y la aplicación lo dice antes de enviar. Está en
  `specs/ux.md` §12.1, las entidades en `specs/modelo-datos.md` §2.7, y el porqué
  de cada decisión en `specs/propuesta-sitios.html`. Queda abierto **cómo partir un
  sitio cuando acumule cuarenta apuntes** —hoy los cuatro rótulos bastan— y **si un
  sitio debería poder salir del círculo de casa**, que hoy se decidió que no.
  **El botón flotante dejó de tener dos significados: dentro de un sitio ya no
  hace nada**, y cada grupo lleva su propia fila de escribir al final —un título
  y ya está, sin abrir nada, con un lápiz en las clases que no son Llevar que
  entrega lo escrito a la hoja de siempre y sin perderlo—; las clases sin nada
  todavía se enseñan como una píldora de borde discontinuo, «+ Ir», que abre su
  fila enfocada sin romper la regla de los grupos vacíos. Y crear un sitio tiene
  ahora un redondel junto al nombre —vacío de verdad hasta que hay algo, nunca
  con un emoji de muestra dentro, la misma frontera que ya costó quitar los dos
  campos— con un destello que le pide cinco a la IA, el mismo botón y el mismo
  carrusel que ya usa Regalos para el «Qué» de una idea. No es un séptimo
  encargo: la instrucción es fija y no vive en Ajustes, porque no hay mucho que
  reescribir en una frase que pide un emoji. Queda abierto **si eso deja de ser
  cierto el día que alguien quiera cambiarle el tono**, que es cuando tocaría
  hacerlo un encargo más.
  **La fila de escribir se probó en el teléfono y venían dos fallos.** El
  campo llevaba 15 puntos de letra, por debajo de los 16 que ya exige
  `.campo` desde el principio —«o iOS hace zoom al enfocar»—, así que cada
  «Intro» disparaba el zoom de Safari y arrastraba la pantalla entera con él.
  Y el aspecto no convencía: una fila con caja propia y un racimo de botones
  redondos, en vez de leerse como la siguiente línea de la lista. Las dos se
  corrigen juntas: la fila pasa a compartir molde con `.apunte` y `.llevar`
  —sin caja, con su misma raya y su mismo alto—, el tamaño sube a 16, el «+»
  de confirmar solo aparece con algo escrito, y las píldoras de las clases
  sin nada se corren al final de lo que ya hay apuntado en vez de ir delante,
  para que un sitio con contenido lo enseñe primero.
  **Y añadir varias cosas seguidas se había quedado corto**, aunque la fila ya
  tenía el aspecto de la B1: cada Intro esperaba a que `guardar` terminara
  del todo, y eso incluía una segunda escritura en IndexedDB —la cola de
  cambios pendientes, la que de verdad tarda si hay que avisar a la red—
  antes de dejar escribir lo siguiente, más un `ctx.refrescar()` propio y
  redundante con el que ya disparaba solo la suscripción de
  `sincronizacion.js`. `guardar` ahora solo hace esperar a su mitad local
  —memoria e IndexedDB, lo que hace falta para que la interfaz ya se dé por
  buena—; encolar el cambio y avisar a la red siguen su curso solos. Y como
  ya no hay que esperar, el campo puede quedarse a media palabra cuando llega
  un redibujado —el propio o el de cualquier otra cosa, un voto ajeno, un
  turno que cambia—, así que `pintarSitios` captura qué fila tenía el foco y
  qué llevaba escrito antes de repintar, y se lo devuelve después: no se
  pierde una letra aunque el redibujado la pille a medias. Era la opción A de
  `specs/prototipo-sitios-anadir-de-un-tiron.html`, la más corta de las
  cuatro; las otras tres —quitar los botones, que el campo no se destruya
  nunca, o enseñar la línea antes incluso de guardarla— se quedan ahí por si
  esto no bastara, y de momento basta.
  **Y la lista de la compra se probó con una llena de erratas de verdad.**
  Salieron dos cosas. La fila de escribir de Llevar empezaba pegada al borde
  en vez de alinear con el título de encima —esta fila no lleva casilla, pero
  el ojo la sigue esperando—, así que ahora entra el mismo hueco que
  `.llevar-casilla` más su margen. Y no había manera de corregir una errata
  sin borrar y volver a escribir, que era una decisión a propósito —«un
  verbo de editar aquí pesaría más que el error»— hasta que una lista de
  verdad con «Pimienta japones» y «Hinchador pádel voard» dijo lo contrario.
  Ahora la casilla y el texto son dos blancos separados: la casilla sigue
  tachando, y el texto se sustituye por un campo en su sitio —Intro o perder
  el foco confirma, Escape lo deja como estaba—. No pasa por
  `ctx.refrescar()`, que ya no hace falta pedirlo a mano.
  **Y los cuatro grupos de un sitio son apartados plegables**, el mismo
  `acordeon` de Ajustes, con el recuento en el rótulo —«Llevar (2)»— porque
  ese hueco ya no lo ocupa nada más. Lo que Ajustes no tenía y aquí hacía
  falta es que se acuerde: `seccionPlegada`/`marcarSeccionPlegada`
  (`almacen.js`) guardan qué está plegado por sitio y por clase, en
  `localStorage` y no en el registro —es una preferencia de pantalla, la
  misma familia que el tema, y no se borra al cerrar sesión—. Plegar no
  esconde la fila de escribir, que vive fuera del apartado a propósito:
  seguir metiendo cosas a un grupo no debería exigir desplegarlo antes. El
  verbo de compartir de Llevar, que vivía en el rótulo, se fue dentro del
  apartado —el rótulo ya no tiene sitio, y compartir es una acción rara—.
  **Y esas cabeceras pesaban demasiado: una queja con captura de pantalla
  real** —«ocupa mucho verticalmente», «muchas rayas horizontales», «difícil
  ver dónde hay cada sección»—, con dos o tres clases ya escritas. Se
  estudiaron seis tratamientos (`specs/prototipo-sitios-secciones-compactas.html`)
  y se afinó el ganador en una segunda ronda sobre la cabecera y el ritmo
  (`specs/prototipo-sitios-cabecera-de-seccion.html`). La cabecera es ahora
  una franja con fondo propio —`--paper-3`, el mismo tono neutro de
  `.etiqueta`, no uno nuevo— que hace de marco sin raya arriba ni abajo.
  **`acordeon()` gana `{compacta, verbos}`, y Ajustes no pasa ninguno de los
  dos**, así que su aspecto no cambia: dentro de la franja, el ángulo de
  plegar pasa a ser el primero de la fila y un triángulo relleno en vez del
  trazo que sigue usando Ajustes —a este tamaño y solo en el borde, el trazo
  se leía peor—; el nombre y el recuento van juntos, «Llevar · 3» y no
  «Llevar (3)», con el mismo punto que ya separa `MA·OS` en un voto; y el
  verbo de compartir, cuando lo hay, se muda de una fila huérfana del cuerpo
  —`.acordeon-verbos`, retirada— a la propia cabecera. Dentro de una sección
  ya no hay raya bajo cada fila: solo un hilo a la mitad de fuerza de
  `--line`, entre una fila y la siguiente y nunca antes de la primera ni
  después de la última (`.acordeon-lista`). Y entre una sección y la
  siguiente hay más aire que antes, no menos —`.grupo-sitio` sube el margen a
  26px—, al revés que el resto de la aplicación: aquí lo apretado es dentro y
  lo holgado es entre secciones.
  **Y marcar hecho o añadir se veía tarde: el cambio no aparecía hasta cambiar
  de pantalla y volver.** La causa no estaba en Sitios sino en `refrescar()`
  (`app.js`), compartida por toda la aplicación: vacía `pantalla` entera y la
  reconstruye en cada guardado, y una `pantalla` vacía no tiene nada que
  desplazar, así que el scroll caía a 0 en cada redibujado —el cambio sí
  estaba, pero fuera de lo que se estaba mirando, y parecía que no había
  pasado nada—. Se nota más en Sitios porque ahí se interactúa seguido con
  listas largas, pero afecta por igual a cualquier pestaña. El arreglo es
  capturar `pantalla.scrollTop` antes de pintar y devolverlo después, en el
  propio `refrescar()`, sin distinguir de qué guardado viene ni si la lista
  se reordena al marcar algo hecho. Lo que parecía la causa y no lo era: que
  el botón robara el foco al tocarlo —se probó bloqueándolo y el fallo
  seguía igual, con el foco donde estaba—; la pista falsa la puso el propio
  Playwright, que desplaza el elemento a la vista antes de tocarlo en las
  pruebas automatizadas, moviendo el scroll por su cuenta y haciendo parecer
  roto lo que ya iba bien.
  **Y la fila de escribir se cambió de sitio: ahora abre la lista de cada
  grupo en vez de cerrarla.** Vivía al final, después de la lista y de la
  cabecera —«la siguiente línea en blanco»—, así que añadir a un sitio con
  la lista ya larga pedía primero pasar de largo todo lo que hubiera
  apuntado. El primer intento la subió por encima de la cabecera entera,
  pero no era eso: **va debajo de la barra de sección**, como primera fila
  de `.acordeon-lista`, alineada con el texto de lo que sigue —con el mismo
  hueco que `.llevar-casilla` en Llevar, donde el resto no lleva casilla
  que alinear—. Al ser una fila más de esa lista comparte su misma regla de
  separación entre filas, sin borde propio ya. **Y eso le cambia una
  regla que antes era a propósito**: al vivir dentro del `<details>` del
  acordeón y no fuera, plegar la sección ahora sí esconde su fila de
  escribir, junto con el resto.
- **`avisos.js` es la pieza que no es de Sitios.** Reúne lo que espera a quien
  mira, venga del módulo que venga, **derivado de la instantánea y no de una
  tabla**: si un aviso fuera una fila escrita por el Worker, contestar un trato
  desde la agenda la dejaría ahí mintiendo. Dar de alta un módulo es una línea en
  `FUENTES`. Se enseña en **un sobre en la cabecera que solo existe cuando hay
  algo** —que aparezca *es* el aviso, sin punto ni número—, con dos grupos de los
  que **solo el de abajo se descarta**: quitar una petición de turno dejaría al
  otro esperando sin rastro. Descartar significa «ya lo he visto», así que un
  comentario posterior lo trae de vuelta. Hoy conserva su banda de lo que espera
  respuesta, que se contesta de un toque. Está en `specs/ux.md` §12.2. **Y la
  razón de que existiera siendo tan poco código era la de después**, que ya ha
  llegado: `api/src/avisos.js` es esa misma pieza en el servidor, escrita con la
  misma forma —una lista de `FUENTES`— en vez de repartida por dentro de `hoy.js`.
  Lo que no son es la misma pregunta: **en el dispositivo un aviso es un estado**
  —qué te espera sin contestar— y **en el servidor es un suceso** —qué acaba de
  pasar—. Por eso uno se deriva de la instantánea y el otro, del lote de cambios.
- **Las notificaciones remotas están construidas.** Lo que se programaba en el
  dispositivo solo alcanzaba a lo que ya se sabía; que a otro le suene el teléfono
  porque acabas de pedirle un cambio de turno no lo puede programar nadie por
  adelantado, y ese era justo el aviso que servía para algo a las 7:40. Suena
  **Lío entero** —petición, corrección, acepto, no puedo, retirada, y los dos
  atajos que se escriben sin preguntar— y los comentarios en algo tuyo o en un
  hilo donde ya hablaste. **La visibilidad hay que volver a aplicarla**, porque el
  texto lo compone el servidor: se aplica componiendo la instantánea de quien
  recibiría el aviso y mirando si el objeto está dentro, sin escribir una segunda
  copia de la regla. La prueba que lo sostiene está en `api/test/avisos.test.js` y
  el caso que ataja no es teórico —quien comentó una idea antes de que se orientara
  hacia ella seguiría «participando en el hilo»—. **El texto viaja entero**, a
  sabiendas de que pasa por Apple y se queda en la pantalla de bloqueo: un aviso
  que hay que abrir para leer obliga a entrar para saber si hacía falta entrar.
  **Los botones abren la app** en vez de contestar a oscuras, porque una acción de
  segundo plano se pierde justo con la aplicación cerrada, que es el caso que
  importa. Y cuando alguien se queda el turno de otro, a quién se avisa sale del
  **cuadro que gobernaba al abrirse la ventana** y no del de ahora, por lo mismo
  que lo hace la pantalla: con el de ahora, tocar Ajustes cambiaría a quién se le
  avisó de un turno de la semana pasada. **Y no hace falta ningún esquema de URL**: una notificación no abre la
  aplicación por un enlace, la abre y le entrega su contenido. **Lo de Lío
  atraviesa el modo concentración y lo demás no** —menos las correcciones, que
  hablan del pasado—, que es la única distinción de urgencia que se hace: marcar
  de urgente lo que no lo es se paga en que nadie se fía del tercer aviso. **Y el
  globo del icono cuenta lo que espera respuesta y solo eso**, no las novedades:
  un comentario no reclama nada de nadie, y un número que solo baja abriendo la
  aplicación es un número que no se mira. Va en todos los avisos aunque no sean
  de Lío, porque es absoluto: uno que llegara sin él dejaría puesta la cuenta
  anterior. **Y lo escriben dos: el servidor en cada aviso** —lo único que
  funciona con la aplicación cerrada— **y la aplicación en cada instantánea**
  —lo único que funciona al contestar desde dentro, porque contestarte a ti mismo
  no genera aviso ninguno—. Esa segunda mitad es la única dependencia nativa que
  se añade además del push (`@capawesome/capacitor-badge`): ponerlo **a cero** se
  puede sin nada, pero a cero no es lo que hay que poner. Está en `specs/ux.md` §12.4, el token en `specs/modelo-datos.md` §2.9
  y el despliegue en `docs/despliegue-cloudflare.md` §4.6 y §8.3. **El recordatorio del turno
  propio se queda siendo local** y convive con el remoto: dicen cosas distintas
  —«te toca ahora» y «alguien ha tocado tu turno»— y el local funciona sin red y
  sin permiso de APNs, que es una red de seguridad que no cuesta nada. **Y
  descartar un aviso del teléfono no descarta nada del sobre**: son dos sitios, y
  iOS solo avisa del descarte si la aplicación está despierta, de modo que
  enlazarlos funcionaría a veces sí y a veces no. Queda abierto **qué pasa cuando
  alguien acumule avisos de una semana fuera**, que hoy es una pila que se
  descarta a mano. Y una regla que no se toca: **`APNS_ENTORNO` se queda en
  `produccion`**. Tiene que coincidir con cómo se instaló la app —`pruebas` desde
  Xcode, `produccion` desde TestFlight y la App Store—, y aquí se instala siempre
  por TestFlight; equivocarse da `BadDeviceToken` y nada más.
- **La aplicación se reparte por TestFlight interno y no por la App Store.** La
  revisión existe para que llegue cualquiera, y aquí no la va a usar nadie de
  fuera de casa: el círculo interno **no pasa por revisión** y la build está en
  los teléfonos minutos después de subirla. Cuesta dar de alta a cada una como
  usuaria de App Store Connect —con el rol más acotado, y con su Apple ID de
  siempre— y **no cuesta ficha ninguna**: ni descripción, ni capturas, ni
  cuestionario de privacidad. Lo único que se paga es que **una build caduca a
  los noventa días** y hay que volver a archivar, aunque no haya cambiado nada:
  lo de esos tres meses ya está en los teléfonos por OTA. Está en
  `docs/despliegue-cloudflare.md` §8.5, y el §8.4 —la ficha entera de la App
  Store— sigue escrito y sin usar, que es donde hay que ir el día que los
  noventa días dejen de compensar. **Y lo que era una atadura de §4.6 ya no lo
  es**: el Worker apunta a un solo entorno de APNs, y con eso no se podía depurar
  desde Xcode con `pruebas` y tener sonando los teléfonos de casa a la vez. Se ha
  decidido no depurar así —todo se prueba desde TestFlight y producción—, de modo
  que el conflicto no llega a existir y la variable se queda quieta.
- **La marca de lo visto viaja: la tabla `visto`.** Guarda persona, tipo, objeto y
  **hasta qué momento**, no un booleano, que es lo que permite que un aviso
  descartado vuelva. Solo llega a su dueño. Se escribe al abrir el hilo, al
  descartar y al vaciar.
- **La cabecera ya no lleva el punto de sincronización**: se fue a Ajustes, a un
  apartado propio y por debajo de «La aplicación», con la fecha de la última correcta en palabras y la línea que
  es a la vez el dato y el verbo. Lo que había que no perder —que algo lleve un
  rato sin subir— lo dice **una línea en la subcabecera de Hoy**, y solo cuando
  pasa; y la demostración conserva **pastilla escrita permanente** en la cabecera,
  porque es lo único que cambia el significado de todo lo que se ve. **Y cuando falla dice por qué**: el estado
  guarda el motivo —«la API respondió 500», «no se pudo abrir la conexión segura
  con la API»— y lo escriben Ajustes y el `title` de esa línea. **Ese renglón se
  toca y se copia**, con el mensaje crudo del navegador dentro: un error de TLS no
  se transcribe a mano desde un teléfono. Antes se tiraba, y el
  panel acababa diciendo «no se ha podido: sin sincronizar», que es la misma
  frase dos veces.
- **Los comentarios ya no están enchufados a medias.** La lista de tipos vive en
  `api/src/comentables.js` —con su espejo en `scripts/agenda/modelo.py`— y el
  `CHECK` de la tabla se retiró en la `0009`, que es lo que hacía que cada módulo
  nuevo costara rehacerla. **Idea y regalo enseñan por fin su hilo**, que el modelo
  les prometía desde el principio y ninguna pantalla cumplía. Y la pieza creció lo
  justo: fecha en palabras, borrar el comentario propio y la raya de «sin leer».
  **Pero se dibuja como el extra que es**, no como una sección más de la hoja: sin
  rótulo, cada comentario en un renglón corrido y en gris —nombre en tinta, texto
  y cuándo en gris—, el campo sin caja y con el «Enviar» apareciendo al escribir.
  Ocupaba 87 de los 331 puntos del detalle de un evento sin ningún comentario;
  ahora 34, y 110 con dos en vez de 215. Se retiró la frase de «nadie ha dicho
  nada todavía», que costaba cuarenta puntos por decir lo que el hueco ya decía, y
  el tinte de la barra de cada comentario nuevo, porque la raya de «sin leer» ya
  dice dónde empieza lo que falta. **Lo que no se hizo fue esconderlos** detrás de
  un plegable, que ocupaba menos todavía: un comentario existe para que otro lo
  lea. Las cuatro formas están en `specs/prototipo-comentarios.html`.
- **Buscar se retiró de la barra** y no se sustituye. De las tres colecciones que
  su búsqueda global cubría, solo el banco de ideas acumula volumen. Si algún día
  duele, lo apuntado es **una lupa en la cabecera de Regalos** que filtre esa
  pantalla; lo que no debe volver a pasar es gastar un hueco de la barra en eso.
  `specs/ux.md` §7.3 no habla de esto: es el buscador de personas de Gente, que
  sigue en pie.
- **Al tocar cualquier cosa de `pwa/publico/`, sube dos versiones, no una.**
  Son dos caminos distintos: `VERSION` en `pwa/publico/sw.js` es lo que hace que
  el **navegador** deje de servir los módulos de su caché, y `version` en
  `pwa/package.json` es lo que hace que `ota.yml` corte un bundle nuevo para la
  **app de iPhone**. Los dos fallos se ven igual: el cambio está en el
  repositorio y en la pantalla sigue lo de antes. `pruebas.yml` comprueba las dos
  en cada PR.
  **Y con la del OTA va pegada una tercera**, `VERSION_APP` en
  `pwa/publico/js/version.js`, que es la copia que lee la pantalla de Hoy para
  escribir qué versión hay instalada: aquí no hay empaquetador que la inyecte.
  Esa no es un camino más —no hace que nada llegue ni deje de llegar—, solo tiene
  que decir la verdad, y `tests/test_version.py` falla si deja de coincidir con
  `pwa/package.json`.
  **Y súbelas por encima de lo que haya en `main` en ese momento, no de donde
  saliste.** Con dos ramas abiertas a la vez, las dos suben desde la misma base a
  la misma versión, git funde las dos líneas idénticas sin conflicto y la segunda
  en mergearse publica su trabajo bajo una versión que la primera ya quemó. Pasó
  con la 1.15.0 y volvió a pasar con la 1.27.0, que se llevó Sitios por delante:
  la web servía lo nuevo y los teléfonos seguían con lo anterior.
  **La red está ahora en el PR y no después del merge.** `ota.yml` sabía
  distinguir el caso desde la 1.15.0, pero avisa cuando el trabajo ya está en
  `main` y arreglarlo es otro PR. Y la comprobación de `pruebas.yml` no lo veía:
  miraba `pull_request.base.sha` —la `main` de cuando se abrió el PR—, y desde esa
  base las dos ramas ven un salto correcto. Ahora compara contra **la punta de
  `main` en el momento de correr**, comprueba que la versión sube y no baja, y
  pregunta además si esa versión ya tiene release publicada. Si vuelve a pasar,
  falla antes de mergear, que es cuando todavía se puede escribir otra cifra.
- **La barra inferior tiene ahora cinco entradas y la primera es Hoy**, que es
  con la que abre la aplicación. Es la síntesis que `specs/ux.md` §11 dejaba
  apuntada y está descrita en §6.5: la semana no ha cambiado en nada, solo se ha
  corrido a la segunda pestaña. De momento Hoy compone tres cosas —el saludo con
  el nombre de quien mira, ocupando la línea del título; la lista del día, con
  los cumpleaños dentro; y la versión instalada abajo a la derecha, que al
  tocarla busca si hay una nueva y va contando por dónde va en esa misma línea—.
  Queda abierto **qué bloques estacionales entran después y con qué umbrales**
  —la ocasión abierta, el próximo cumpleaños, las últimas ideas—, que es la
  cuestión 3 de §14, y **si Hoy debería tener botón flotante**; hoy no lo tiene.
  Con la versión hay una atadura nueva: la cifra vive en `pwa/package.json` y la
  web lleva su copia en `pwa/publico/js/version.js`, así que **al subir la
  versión del OTA hay que subir también esa**. `tests/test_version.py` falla si
  se separan.
- **La frase del día es el quinto encargo de IA**, y el único que nadie pide: los
  otros cuatro contestan a un toque y este sale solo al abrir Hoy, bajo el
  saludo. Dos líneas con guasa sobre lo que hay apuntado —o sobre no haber nada,
  que es lo más frecuente—, **una al día y guardada en el teléfono**
  (`agenda.chispa` en `localStorage`, con su fecha dentro, que es lo que hace que
  no haya nada que barrer: la de ayer no se borra, se deja de reconocer). Pedirla
  en cada apertura la cambiaría al volver de la pestaña de al lado y dejaría de
  ser la frase *del día*; se toca y pasa a la siguiente. **Vienen de cinco en
  cinco y se enseñan de una en una**, así que el guardado lleva también por cuál
  se va —sin el índice, cerrar la aplicación volvería a la primera y las otras
  cuatro no se verían nunca—: cuesta lo mismo que pedir una, el toque contesta en
  el acto, y al gastar las cinco se pide otra tanda con las ya enseñadas dentro
  para que no repita. **Cada uno recibe la suya**, compuesta de su propia instantánea, y por
  eso la regla de ocultación se cumple sola: una sola para toda la casa habría
  obligado a inventar una instantánea «pública» que no existe. La maquinaria es
  la de los otros cuatro —mismo freno por minuto, misma cadena de modelos,
  instrucción editable en Ajustes (`ia.chispa`)—; lo suyo es el material y
  **el tema al azar**, sacado de los tipos de evento que la casa usa de verdad,
  que es lo que salva los días vacíos. **Y da dos o tres líneas, no dos**: el tope se subió cuando la
  pantalla ganó sitio, con la cautela escrita dentro —que la frase pida la
  tercera y no la rellene—, y a la vez se cambió «quédate corto antes que
  pasarte» por «no expliques el chiste ni lo remates», que es lo que de verdad
  se le quería pedir: aquello frenaba la longitud y esto frena el subrayado.
  **El tono se le marca a mano** —ironía seca, insinuar en vez de
  decir, y prohibidos los tacos y las exclamaciones—, porque sin decírselo no lo
  acierta: la primera tanda de verdad trajo un taco puesto para dar énfasis. Dos
  reglas más que no son de estilo: el encargo **prohíbe nombrar regalos, ideas y
  deseos** aunque el material nunca se los dé, porque esta es la pantalla que se
  lee con alguien al lado; y
  `/api/ia/chispa` **contesta 200 con la frase vacía** en vez de 503 cuando algo
  falla, porque nadie ha pedido nada y no hay a quién darle el error: la línea
  sencillamente no aparece. Está en `specs/ux.md` §6.5 y el porqué de cada
  decisión, en `specs/propuesta-frase-del-dia.html`. Queda abierto **si debería
  poder apagarse desde Ajustes sin borrar la clave**, que hoy no se puede.
- **Lío tiene voz, y es el sexto encargo de IA** (`ia.lio`). Una frase suya dentro
  de su bloque de Hoy, bajo el rótulo y encima de los turnos, en primera persona.
  **Dentro del grupo y no encima**: fuera del rótulo sería otra frase del día, y
  ya hay una. Comparte maquinaria entera con la chispa —cinco de golpe, de una en
  una, `agenda.frases.<voz>` en `localStorage`, se toca y pasa—, de ahí que
  `construirVoz` sirva a las dos. Lo suyo es el material, que es el único que se
  **deriva** en vez de leerse: el turno sale de la regla de siempre —manda la
  fila de `paseo` si existe, y si no el cuadro que gobernaba al abrirse la
  ventana—, con `cuadroEn` e `inicioDeVentana`, que ya usaba `avisos.js`. No es
  una cuarta copia de la regla; es la que hay, llamada desde `redaccion.js`. **La
  idea es de `lio-ops`**, la otra aplicación del perro, que no está en uso y se
  queda en inspiración: allí Lío tenía siete frases fijas y era lo mejor que
  tenía. Se le prohíbe reñir de verdad y inventar quién lo sacó. Queda abierto
  **si debería callarse los días que no hay nada que contar**, que hoy habla
  siempre.
- **Lío está construido**, y es el primer módulo que no cuelga de la agenda.
  Los turnos —mañana de 6 a 10, noche de 20 a 24— **se derivan de un cuadro de
  catorce casillas** que vive en `configuracion` y que solo editan los
  administradores desde Ajustes; **se escribe una fila de `paseo` cuando alguien
  marca el turno o cuando se acuerda un cambio**, y desde entonces esa fila manda
  sobre el cuadro. Eso es lo que hace que cambiar el reparto cambie el futuro y
  no reescriba el pasado; si algún día se toca `lio.js`, esa es la regla que hay
  que no romper —y está en los tres sitios a la vez: `pwa/publico/js/lio.js`,
  `api/src/lio.js` y `scripts/agenda/lio.py`—. **Y a «¿sacaste a Lío?» se puede contestar que no**: el aspa al lado del visto en
  la fila de Hoy, «No salió» en la hoja, y solo sobre el turno propio. Sin marcar
  es no saberlo; no haber salido es saber que no. Se guarda con `hecho_en` y sin
  `hecho_por_id`, que es una combinación que no escribe ninguna otra operación,
  así que no llevó columna nueva.
  **Y el cuadro tiene vigencia: es la lista de los que ha habido, con el instante
  desde el que valió cada uno**, porque con uno solo cambiar el reparto reescribía
  hacia atrás los días que nadie marcó. Cada turno se deriva del que gobernaba al
  abrirse su ventana; guardar añade versión salvo que entre dos guardados no se
  haya abierto ninguna, que es lo que hace que los catorce toques de una edición
  sean una. No llevó migración: el formato viejo se lee como «una versión, desde
  siempre». Está en `specs/propuesta-cuadro-con-vigencia.html`.
  En la semana va como carril propio
  encima de la rejilla, no como línea de día; en Hoy, la banda de lo que hay que
  contestar y los dos turnos; y sale en el plan de WhatsApp en su propio renglón,
  fuera del techo de tres. Está en `specs/ux.md` §10.3, las entidades en
  `specs/modelo-datos.md` §2.6 y el porqué de la forma, en
  `specs/propuesta-lio.html`. **Y el sol y la luna van delante del nombre, no en su lugar**: «☀️ Por la
  mañana», «🌙 Por la noche», en la hoja del turno, en las filas de Hoy, en las
  columnas del cuadro de Ajustes y en el aviso del teléfono; en el carril de la
  semana van solos, porque en 38 puntos no cabe la frase. La regla de quién puede escribir qué tiene
  ahora una frontera de reloj: dentro de la ventana, decir que has sacado a Lío
  se escribe en el acto aunque el turno fuera de otro; **pasada la ventana, eso
  vuelve al trato** y lo confirma quien lo tenía, porque ya no es cargar con un
  recado sino escribir la memoria de otro. Y «Cancelar» va a la derecha del verbo y en
  su misma línea, como en el formulario de evento; solo cuando no hay verbo
  ninguno se va al final de la hoja. La propuesta pendiente dentro de la hoja del
  turno va sin caja: el recuadro de color se queda para la banda de Hoy.
  **La lista tiene ahora dos niveles de separador**: el grupo de proximidad en
  serifa y el día en versalita con una raya hasta el margen, elegido entre las
  cuatro formas de `specs/prototipo-separadores-de-lista.html`; y en cuanto hay
  separador de día, la fecha sale de dentro de la tarjeta, también en el detalle
  del mes. Queda abierto **si el rezagado de ayer debería
  poder marcarse más de un día después** —hoy sube una vez y desaparece— y **qué
  hacer cuando alguien se va de vacaciones**, que hoy se resuelve a mano cambiando
  turno a turno. La atadura que tenía —que el aviso de pedirte un cambio no podía
  empujarse— **se ha levantado**: eso son ahora los avisos remotos, y Lío suena
  entero.
- **Ajustes junta ahora sync, versión y viajes en un solo apartado**, que se
  llama «Sincronización», va el primero y es el único abierto de origen. Eran
  tres —«La aplicación» con «Buscar actualización», «Sincronización» con su
  línea y «✈️ Viajes» con su botón— y entre los tres **obligaban a acertar cuál
  era tu problema antes de dejarte mirar**; nadie llega ahí sabiendo eso. Un solo
  botón, «Comprobar ahora», hace las tres en el orden que importa —datos,
  viajes, bundle— y las cuenta en una sola lista que se lee de arriba abajo. Los
  viajes solo los trae quien administra, porque la ruta es suya, y a quien no lo
  sea sencillamente no le sale ese renglón. «✈️ Viajes» se queda sin botón y con
  su diagnóstico, que es otra cosa. La idea es de `meeting-ops-air`, que copió
  esta pantalla y luego la mejoró.
  **Y los apartados llevan ahora moneda**, la figura de los Ajustes del
  sistema. Antes solo dos llevaban algo delante —🐾 Lío y ✈️ Viajes—, y no por
  ninguna decisión sino heredado de donde salió cada módulo, de modo que la
  columna se leía como un descuido. Los emoji se van: los dibuja iOS, no siguen
  el tema y varios —✈️ el primero— salen a trazo monocromo sin el selector de
  variación, que es el fallo que ya dio 🏖 en Sitios. Los dibujos están en
  `ICONOS` de `js/ui.js`, sobre la misma rejilla de 24 y con el mismo grosor que
  los de la barra; el de la IA no hubo que dibujarlo, es `destello`, que ya
  significaba «esto lo escribe la IA». **La moneda va en tinta suave con el
  dibujo en tinta, no al revés**: a fondo pleno —que es como se construyó
  primero— ocho monedas seguidas cantaban y convertían la columna izquierda en
  lo más fuerte de una pantalla que se abre dos veces al año. Es el par que la
  aplicación ya usa para decir «esto es de aquí» sin levantar la voz, y sirve a
  los dos temas sin una regla aparte. Un color por apartado, al estilo de iOS,
  sería un arco iris que esta aplicación no usa en ningún sitio. No cuesta alto
  —la moneda mide 28 puntos y la fila ya tenía 44 de área de toque—, y solo
  aparece donde se pide: `acordeon` la dibuja si le pasan `icono`, así que los
  apartados de Regalos y Ocasiones siguen sin ella. Las cinco formas que se
  estudiaron están en `specs/prototipo-iconos-de-ajustes.html`. Lo que **no** se
  ha tocado es el 🐾 de Hoy, del carril de la semana y de la hoja del turno: ahí
  el emoji distingue al perro dentro de una lista de otras cosas, que es otro
  trabajo.
  **El orden lo abre Aspecto y no Sincronización**, que es el más corto y el
  único que no habla de una avería; Sincronización va detrás y sigue siendo el
  abierto de origen, porque lo que decide eso es a qué se viene y no el orden.
  **Y el tema es un segmentado, no un desplegable.** Un `select` de tres
  opciones esconde dos detrás de una rueda de iOS que tapa media pantalla, y el
  tema es lo único de esta hoja cuyo efecto se ve en el sitio: con la rueda
  encima no se ve nada hasta cerrarla. Es el `.seg` que ya usan Gente, Regalos y
  la Agenda, aquí a lo ancho del campo —`.campo > .seg`—, y es la misma figura
  con la que macOS resuelve este mismo ajuste. «Como el sistema» pasó a
  **«Automático»** porque no hay segmento que sostenga quince caracteres; el
  valor guardado sigue siendo `auto`.
  **Y «La aplicación» se retiró**: era un apartado entero para dos enlaces de
  una línea, y desde que «Buscar actualización» se fue a Sincronización no le
  quedaba nada más. Privacidad y Ayuda bajan al pie de «Tu cuenta», que es de lo
  que hablan, y siguen ahí para el día que se use la ficha de la App Store.
- **Ajustes tiene un apartado de Novedades, con lo último que ha cambiado.** Una
  tarjeta por versión, deslizando en horizontal, con las cuatro últimas a la
  vista y el resto —`pwa/publico/js/novedades.js`— de historial que no cuesta
  nada conservar. Va justo debajo de Sincronización y empieza plegado: son dos
  preguntas que llegan en ese orden, «qué versión tengo» y solo a veces «qué
  trajo», y compartir apartado hacía que la primera, la frecuente, tuviera que
  pasar de largo cuatro tarjetas para llegar a su línea. Se escribe a mano al
  final de cada vuelta —el código dice qué es cierto de una versión, no qué
  notaría quien tiene el teléfono en la mano—, y `pwa/test/novedades.test.js`
  sujeta la primera entrada a la versión de `package.json` y `version.js`, la
  misma disciplina que ya tenían esas dos. **La idea es de `meeting-ops-air`**,
  que lleva su propia versión desde antes; aquí el apartado se llama Novedades
  y no «What's new», y el icono es una bocina nueva en `ICONOS`, a juego con el
  resto de Ajustes.
- **El botón de Ajustes ha vuelto a la cabecera, arriba a la derecha.** Estuvo
  un tiempo de sexto botón en la barra de abajo, con el argumento del pulgar:
  arriba a la derecha es lo que peor alcanza una mano sola, y es justo el sitio
  al que hay que estirarse cuando algo no va. Vuelve porque el alcance no es el
  único criterio y ahí perdía contra el otro: **es la esquina donde se busca**,
  la que usa iOS y la que usa `meeting-ops-air`, y un ajuste que no está donde
  se busca cuesta más que un estirón de pulgar. De paso la barra vuelve a cinco
  entradas, que son cinco secciones y nada más: el bucle que las cablea ya no
  necesita filtrar por `data-pestana`. **Sigue sin ser una pestaña**: abre la
  hoja, la barra se queda como estaba y nunca toma `aria-current`. **Y va en la
  esquina del todo, a la derecha del sobre**, aunque el que aparece y desaparece
  sea el sobre: es lo único de esa fila que está siempre, y si el fijo fuera el
  de dentro, cada aviso que llegara le daría a Ajustes un salto lateral. Por eso
  el margen negativo que alinea el dibujo con el margen de la página se aplica
  solo al último de la fila y no a los dos, que se comerían la mitad del hueco
  que los separa.
- **Las mejoras son ideas sobre la propia aplicación**, apuntadas desde el móvil
  y guardadas en `mejora`. **No se llaman «idea» a propósito**: aquí una idea es
  una idea de regalo y está en el centro del modelo de ocultación, y compartir el
  nombre habría hecho que cada consulta tuviera que decir de cuál habla. Y por lo
  mismo **no pasan por `visible()`**: no tienen destinatario, así que no hay de
  quién ocultarlas —lo único que se pide para recibirlas es tener cuenta—.
  Viajan por el contrato que ya hay, `guardar('mejora', …)` y la cola de siempre,
  y no por una ruta propia: una ruta propia haría esperar a la pantalla o pediría
  su propia cola, reintento e idempotencia, que es el motor de sincronización
  escrito dos veces para un cuaderno. Eso último no es teoría: `meeting-ops-air`
  las hizo primero en `localStorage` y lo deshizo, porque **sobre una idea de la
  aplicación se actúa en otra máquina**, y una nota que esa máquina no puede leer
  se atiende cuando alguien se acuerda de copiarla.
  **Y una mejora se puede dar por hecha**, que era el agujero: el único final era
  quitarla, y quitar se lee como «me equivoqué» y no como «ya está». Es la
  casilla de «Llevar» —tacha, baja al final lo tachado, y lo que falta queda
  arriba—, con la columna `hecho` que ya usa un apunte y **sin quién ni cuándo a
  propósito**: eso sería un registro de trabajo y esto es una lista de la compra.
  **La pantalla dice ahora que las ve toda la casa**, que era la pregunta que no
  se contestaba en ningún sitio, y **el rótulo lleva las que faltan**; el número
  se escribe desde el bloque y no se pasa hecho, porque una mejora se marca sin
  cerrar la hoja y con una cadena el rótulo se quedaba con el de cuando se abrió
  Ajustes —de ahí que `acordeon` acepte un nodo en `nota`—. La firma pasa a la
  regla de `firmaDeApunte`: quién la puso y **el cuándo solo si ya no es de hoy**,
  en palabras y no en ISO. Y hay **un tope de 2000 caracteres, cortado en el
  dispositivo y rechazado en el Worker**: sin él un pegado largo entra en la
  instantánea de los cuatro y se descarga en cada sincronización, para siempre.
  Quitar sigue llamándose Quitar y no Borrar —lo que hace es `activo = 0`— pero
  la pregunta dice ya a quién afecta, porque cualquiera puede quitar la de
  cualquiera y eso hay que decirlo antes y no descubrirlo después. La comparación
  entera con las *roadmap notes* de las que salieron está en
  `specs/propuesta-mejoras.html`. Queda abierto **cómo llega una mejora a donde
  se actúa**: quien las hace lee este repositorio y no la instantánea, así que el
  transporte sigue siendo una persona —justo lo que `meeting-ops-air` se quitó de
  encima, porque su Mac lee la misma base y aquí no hay tal Mac—. Y se decidió
  que **se apuntan solo desde Ajustes**: el atajo desde la pantalla que te
  molesta quitaría roce, pero metería un verbo de la herramienta entre los del
  trabajo, y «+» en esta aplicación ha significado siempre un evento, un regalo o
  un sitio.
- **Un evento puede durar varios días, y eso ya estaba medio hecho.** La tabla
  tenía `fin` desde la primera migración y `repartirPorDia` ya colocaba la
  instancia en todos los días que ocupa; lo que faltaba era **poder escribirlo**,
  porque el formulario nunca mandaba `fin` y el único que lo escribía era el
  importador de vuelos. Ahora hay una casilla **«Hasta» al lado del «Cuándo»**, y
  arriba y no detrás de «Más opciones»: es la otra mitad del cuándo, y escondida
  no la encuentra quien no sepa ya que existe. Vacía es un evento de un día, y un
  «hasta» igual al día **se guarda sin fin**, para que la agenda no tenga que
  distinguir dos formas del mismo caso.
  **La marca de los días de en medio es «(cont.)»**, detrás del título. Se probó
  a cambiarla por `2/3` en el hueco de la hora —decía además por dónde va— y se
  volvió atrás: dos cifras y una barra piden descifrarse, y lo que hace falta
  saber de un vistazo es solo que eso de hoy viene de antes. El primer día se
  queda con su hora; los que siguen no la repiten, porque repetirla diría que
  empieza tres veces.
  **Y la lista reparte por días igual que la semana**, que era lo que se pedía
  desde el principio. Enseñaba el evento una sola vez, en su día de arranque, y
  eso dejaba mintiendo justo a la pantalla a la que se le pregunta si hoy hay
  alguien en casa. En su tarjeta va además **«3 días»**, que es lo que la línea
  de la semana no tiene sitio para decir. La hoja del evento dice el rango entero
  —«sábado 1 – lunes 3 de Agosto · 3 días»— en vez de la fecha del día por el que
  se entró. Lo que sostiene todo esto es `pwa/test/varios-dias.test.js`, y lo que
  prueba es lo único que no se ve mirando: que un día es continuación **aunque su
  primer día caiga fuera de lo que se está mirando**.
  **Las dos casillas van una debajo de otra**, no en la misma fila: una casilla
  de fecha trae su propio ancho mínimo —el navegador dibuja `dd/mm/aaaa` dentro—
  y a 390 puntos las dos juntas se aprietan hasta cortar el texto.
- **Un calendario externo tiene dueño, y por eso un vuelo dice de quién es.** Un
  viaje importado llegaba con `origen` y `calendario_id` y nada más, de modo que
  en la agenda de los cuatro salía «Madrid → Bolonia» sin decir de quién era. El
  dueño va en `calendario_externo.persona_id` y no en cada evento por dos
  razones: **es verdad** —el feed es de alguien y eso no cambia vuelo a vuelo— y
  **`persona_origen_id` habría encendido los avisos**, porque es lo que mira
  `esMio()`, y a su dueño le sonaría el teléfono con cada cambio de cada vuelo.
  Se escribe «de Óscar» en la tarjeta de la lista y en la hoja del evento, no en
  la línea de la semana: allí la fila mide 38 puntos y el título ya se recorta.
  La `0018` se lo pone al de viajes **buscando por nombre**, porque el
  identificador de una persona lo pone cada base; si no encuentra a nadie deja
  `NULL`, que es lo que había, y entonces no se escribe dueño.
- **El «+» de la barra propone el día del periodo que se está mirando**, salvo
  que ese periodo contenga hoy, y entonces hoy. Antes proponía hoy siempre, así
  que crear desde la semana que viene nacía en la de esta. La lista propone hoy
  sin más: no es un periodo sino una cuerda que arranca ahí. El porqué de las
  cuatro decisiones está en `specs/propuesta-eventos-de-varios-dias.html`.
- **Ya no hay lista de migraciones pendientes, y no debe volver a haberla.** La
  base lleva ahora su propio registro —la tabla `migracion`, sembrada por la
  `0016` con las catorce que estaban puestas ese día— y el despliegue de la API
  **aplica solo lo que no conste ahí, en cada empujón a `main` y sin casilla**.
  Escribir una migración es dejar el `.sql` en `api/migraciones/`; no hay que
  anotarla en ningún sitio ni acordarse de marcar nada. **Y eso fue mentira
  durante tres PR**, porque `api/migraciones/**` no estaba en los `paths` del
  workflow: un cambio que solo añadía una migración no tocaba `api/src/**` y no
  disparaba despliegue ninguno, así que la tabla se quedaba sin la columna y la
  pantalla que la usaba salía en blanco sin decir por qué. Le pasó a la `0018`;
  a la `0017` no, y solo porque su PR tocaba además el repositorio. Ya está en
  la lista. Esto sustituye a una
  lista escrita a mano que mintió dos veces —la `0012` y la `0013` se quedaron
  apuntadas como pendientes después de aplicarse— y costó tres despliegues en
  rojo: quien se fiaba de ella volvía a pedirlas y el `ALTER TABLE` contestaba
  `duplicate column name`. **Si alguna vez vuelves a leer aquí una lista de
  pendientes, sobra: pregúntale a la tabla.**
  Lo que sí hay que seguir respetando al escribir una: **corriente si se puede
  repetir** —`CREATE TABLE IF NOT EXISTS`, `INSERT OR IGNORE`— y **`.unavez` si
  lleva `ALTER TABLE`, reparte datos o rehace una tabla. Y eso ya no depende de
  que alguien se acuerde: `pruebas.yml` rechaza un `.sql` sin `.unavez` que lleve
  `ALTER TABLE`, `DROP`, `INSERT INTO` o `INSERT OR REPLACE`. El registro hace
  que en la práctica cada fichero se pase una sola vez, pero la regla sigue en
  pie para el día que el registro no esté: una base restaurada o un entorno
  nuevo los recorre todos.
  `0002_catalogos.sql` es la única excepción permanente y va por su nombre en los
  dos sitios: es la semilla, va con `INSERT OR REPLACE` y volver a pasarla
  pisaría los catálogos que se hayan tocado desde la aplicación. Y para volver a
  aplicar una a mano —lo único que queda del disparo manual— está el campo
  «forzar» del workflow.
  Y que **termine en una sentencia y no en comentarios**: lo que quede detrás del
  último `;` se lo lleva `wrangler` a un aviso que no avisa de nada.
- **La pantalla de Gente está decidida y construida**: tres círculos
  —Familia (los cuatro de casa, cerrado), Familia Extendida y Amigos—, con
  conmutador y sin avatares, el parentesco relativo a quien mira y el género
  para afinarlo. Está en `specs/ux.md` §7.1 a §7.3; el porqué de la elección se
  conserva en `specs/propuesta-familia-circulos.html`.
- **La pestaña de Ocasiones ya está construida** en dos apartados plegables:
  Fechas señaladas —Navidad y compañía, con sus verbos detrás de la pastilla— y
  Cumpleaños, derivados de las fichas y ordenados por el que viene antes. Está en
  `specs/ux.md` §6.1. No hay nada que migrar para desplegarla: la felicitación
  guarda su encargo en la tabla `configuracion`, que ya existe, y se apaga sola si
  no hay clave de Anthropic puesta. Queda abierto **si los cumpleaños deben
  arrancar desplegados** —hoy van plegados, con el próximo escrito en el rótulo— y
  qué hacer con las fechas señaladas cerradas cuando se acumulen una por año.
- **La pestaña de Regalos tiene cuatro apartados**: Deseos, Ideas, Regalos y
  Ocasiones. Los tres últimos van en el orden del ciclo; **Deseos va el primero**
  porque no es un paso de ese ciclo —es lo único que habla de uno mismo— y está
  en `specs/ux.md` §6.3. Allí no se pregunta para quién ni se dice nunca cómo va
  un deseo: la pastilla de «en curso» sobre lo que uno pide sería el aviso de que
  alguien te ha comprado eso. Y lo que alguien ha pedido encabeza ahora el
  selector de regalos, que antes solo ofrecía el banco de ideas y dejaba los
  deseos alcanzables únicamente desde la ficha de esa persona. Queda abierto **si
  «Deseos» debería ser también la pestaña con la que se abre**; hoy se abre en
  Ideas.
- **La sección de Regalos** está en `specs/ux.md` §6.2: lo
  que hay cogido para alguien, por estado —Por comprar y Listos—, con los filtros
  de «los que llevo yo» y «sin nadie», y lo que ya pasó de fecha en un apartado
  plegado al final. **Nada se archiva solo al pasar la fecha**: lo que archiva es
  dar la ocasión por cerrada a mano, que es un verbo nuevo del detalle de la
  ocasión y que además cierra las ideas que salieron de allí. Los estados del
  regalo son ahora tres —se retiró «envuelto»—. El análisis del ciclo y las
  opciones que se descartaron están en `specs/propuesta-ciclo-del-regalo.html`;
  queda abierto **cómo partir los dos grupos cuando un diciembre acumule treinta
  regalos**, que es cuando los rótulos dejarán de bastar.
- **El banco de ideas va en dos apartados plegables** —Seleccionadas primero y
  Disponibles después— y la marca de una idea ya cogida es un visto suelto, sin caja y
  sin palabra: la pastilla de «en curso» se retiró. Los verbos de una idea son
  editar y descartar, arriba junto al título; «Duplicar» ya no existe, así que
  reutilizar una idea del año pasado es volver a escribirla. Está en
  `specs/ux.md` §6.4, y las cuatro maneras de marcarla que se estudiaron, en
  `specs/prototipo-marca-seleccionada.html`.
- **Lo que queda del flujo de las ideas está analizado y sin construir**, en
  `specs/propuesta-idea-de-punta-a-punta.html`: el ciclo lineal —mientras una
  idea es regalo no es idea, y vuelve a la lista si se tira atrás el regalo—, la
  ficha con el precio dentro, «seleccionada» en lugar de «en curso», borrar como
  verbo de la cabecera y «Duplicar» fuera. La propuesta deja apuntado que hoy hay
  un punto sin retorno escondido: entregar el regalo cierra la idea para siempre,
  y retirarlo después no la devuelve.
- **Presupuesto.** El panel está retirado de la pestaña de Regalos mientras se
  decide qué forma tiene. Lo que sostiene sigue en pie y sin tocar: la escritura
  de `presupuesto` en el Worker, el envío del importe a los administradores en la
  instantánea, `gastoDe` en `modelo.js` y las reglas de la tabla en el CSS.
- **Si se deriva algo nuevo en el dispositivo**, hay que resolverlo también en
  `api/src/redaccion.js` (`visiblesDe`). Los cumpleaños no son filas de `evento`
  —se componen en `pwa/publico/js/semana.js` con un identificador
  `derivado:<qué>:<de quién>`— y el Worker los descartaba al redactar, de modo
  que el mensaje salía sin ellos y nadie se enteraba. Ya no calla: lo que no
  reconoce vuelve en `omitidos` y sale al probar desde Ajustes. Un evento de
  tipo «viaje» o uno importado de un calendario externo no entran en esto: son
  filas de `evento` y llegan en la instantánea como los demás.
- Lo demás pendiente de construir está en el apartado 7 del `README`: los
  calendarios externos, la copia periódica de salvaguarda y la parte configurable
  del recordatorio previo.

## Codificación de archivos generados

Todos los archivos `.md` y `.html` que se generen para especificaciones (specs) y
documentos similares deben crearse **siempre con codificación UTF-8**, para que los
caracteres acentuados y especiales se muestren correctamente como artefactos UTF-8.

- Guarda siempre en UTF-8 (sin BOM).
- En los `.html`, incluye `<meta charset="utf-8">` en el `<head>`.
- No sustituyas caracteres acentuados (á, é, í, ó, ú, ñ, ¿, ¡, …) por entidades ni
  por versiones sin acento; deben conservarse tal cual en UTF-8.

## Mostrar los ficheros como artefactos

Los artefactos son para **revisar especificaciones**, no para acompañar al código.

**Publica como artefacto** los `.md` y `.html` que se generen o se modifiquen
mientras se **redactan o iteran especificaciones**: los documentos de `specs/`,
los prototipos de interfaz y cualquier propuesta que esté sobre la mesa para
comentarla. En esa fase el usuario necesita verlos renderizados en el chat, no
abrirlos aparte.

- Al actualizar un fichero ya publicado, vuelve a publicar el artefacto en la
  misma URL en lugar de crear uno nuevo.
- Mantén el artefacto y el archivo guardado en el repositorio con el mismo
  contenido.

**No publiques artefactos al implementar.** Cuando el trabajo es escribir código
—incluidos su `README`, sus guías de despliegue, sus notas de operación o
cualquier otro documento que nazca junto al código—, basta con guardar los
ficheros en el repositorio y resumir el resultado en la conversación. Si en algún
caso concreto quiero ver uno de esos documentos renderizado, lo pediré.

## Cómo se cuenta cada vuelta

Lo que dice la respuesta es lo único que hay hasta que la pantalla lo confirme, y
una pantalla que todavía no lo confirma se ve igual que una donde no se hizo nada.
Por eso la forma de contarlo no es cuestión de gusto.

**Al mergear, tres cosas y en este orden.**

1. **Qué ha cambiado, en lista o en tabla.** Una línea por cambio, no un párrafo
   del que haya que sacarlos.
2. **Qué versión tiene que estar puesta.** Un número, y dónde mirarlo: la
   aplicación escribe la suya abajo a la derecha en Hoy. Sin eso, la primera
   pregunta ante cualquier cosa que no se ve es «¿tengo lo nuevo?», y esa pregunta
   no se puede contestar desde la pantalla. Con el número delante sí: si lo que se
   ve no coincide es que falta el OTA, y si coincide es un fallo y hay que ir a
   buscarlo.
3. **Qué puede quedar pendiente.** Es lo que más se cae, porque la vuelta que
   acaba de terminar es justo la que parece terminada.

**Si una vuelta no se ha mergeado, dilo con esas palabras.** Un resumen de trabajo
hecho se lee como trabajo entregado, y desde el teléfono una rama abierta y una
fusionada son indistinguibles. Di qué rama, qué PR y de qué está esperando.

**«Dame opciones» significa un artefacto, en línea y con cuatro como mínimo.** No
una lista en la respuesta: las opciones se comparan mirándolas a la vez, que es
justo para lo que se renderizan los prototipos y las propuestas de `specs/`. Cada
opción lleva **letra y número** —`A1`, `C3`— para que decidir quepa en una ficha
corta y siga siendo inequívoco cuando hay tres preguntas sobre la mesa a la vez.
El artefacto enseña **lo que he pedido o lo que cambia, y nada más**: las
decisiones ya tomadas se quedan fuera salvo que sean justo lo que se reabre, o
salvo que las pida yo — repetir lo ya discutido entierra la única pregunta viva.
Es la excepción al «no publiques artefactos al implementar» de aquí arriba: pedir
opciones es pedir verlas.

## Los bloques que se copian y se pegan

Un bloque de comandos es para pegarlo en una terminal, no para leerlo. **Sin
comentarios dentro**: ni `#` explicando qué hace cada línea, ni texto entre las
órdenes. Lo que haya que explicar va fuera del bloque, en prosa, antes o después.

Un comentario dentro de un bloque de comandos se pega junto con el resto, ensucia
el historial de la shell y obliga a leer para saber dónde termina lo que hay que
copiar. Si un bloque necesita comentarse línea a línea, es que son dos bloques
con una frase en medio.
