# Agenda Familiar — Modelo de Datos y Flujos

**Versión:** 0.4
**Fecha:** 24 de julio de 2026
**Documento complementario de:** Agenda Familiar — Especificación Funcional
**Alcance:** entidades, relaciones, ciclos de estado y flujos de información. El módulo Anecdotario, aunque forma parte del alcance de la primera versión, se modelará cuando se cierre su especificación funcional.

---

## 1. Convenciones

**Identificadores.** Todas las entidades emplean identificadores generados en el propio dispositivo. El requisito de funcionamiento sin conexión obliga a que un usuario pueda crear registros sin red, y por tanto sin poder solicitarlos al servidor. La generación local elimina las colisiones en la posterior sincronización.

**Campos comunes.** Toda entidad de contenido incorpora fecha de creación, fecha de última modificación y autor. Son automáticos y no editables, y sostienen tanto la trazabilidad como la resolución de conflictos.

**Borrado.** No se elimina información de forma física. Las entidades se marcan como inactivas, lo que permite reconstruir el histórico y resolver la sincronización tardía de un dispositivo que llevaba tiempo sin conectarse. La retención es indefinida.

**Imágenes.** La primera versión no contempla almacenamiento de archivos. La entidad Adjunto queda prevista pero no se implementa, y los avatares de persona se generan a partir de las iniciales.

---

## 2. Entidades

### 2.1 Núcleo de personas

**Persona.** Registro único de todo aquel que participa en un evento o recibe un regalo.

| Campo | Notas |
|---|---|
| id | |
| nombre, apellidos | |
| fecha_nacimiento | Origen de los cumpleaños automáticos |
| parentesco | Descriptivo |
| tiene_cuenta | Determina si le aplican las reglas de ocultación |
| identificador_apple | Nulo si no tiene cuenta |
| rol | administrador, miembro, o nulo si no tiene cuenta |
| circulo | familia, extendida o amigos. Es lo que ordena la pantalla de personas |
| genero | f o m, o nulo. Solo para nombrar bien; véase abajo |
| activa | La independencia de una hija no altera este campo |

**Género.** Existe solo para afinar cómo se nombra a cada uno: elegir entre «mamá» y «papá», o entre «hermana» y «hermano», cuando la palabra del parentesco no lleva el género dentro —«lóver»—. La aplicación no saca nada más de él, y por eso admite nulo: sin dato, la palabra se deduce del propio parentesco.

**Círculo.** El vínculo, que es cosa distinta de tener cuenta: la abuela no tiene y es de la familia; un amigo podría tenerla sin serlo. Toma tres valores cerrados y cada persona pertenece a uno solo. Al migrar, quien tenía cuenta pasa a `familia` y el resto a `extendida`, que es también el valor por defecto: equivocarse hacia fuera se corrige desde una ficha, mientras que equivocarse hacia dentro rompe la regla de los cuatro en cuanto entra la quinta persona.

**AtributoPersona.** Lo que conviene recordar de alguien: tallas, alergias, aficiones, manías. Se modela como entidad separada y no como campos fijos porque el conjunto de datos útiles difiere mucho entre una hija y un sobrino, y crece de forma imprevisible.

Guarda `clave` y `valor`, pero **la interfaz ya no pide las dos cosas**: se escribe de corrido, en una sola casilla de varias líneas, y el texto va a `valor` con la clave en blanco. Casi nada de lo que se apunta aquí tiene forma de par —«le da vergüenza que le canten el cumpleaños» no es una clave con su valor—, y partirlo en dos obligaba a inventar un rótulo. Los pares escritos antes de este cambio se siguen leyendo con su «clave: valor» delante; el esquema no se toca, que por esto no compensa una migración.

No existe entidad de histórico de regalos. Se deriva por consulta sobre los regalos de las ocasiones cerradas, lo que elimina toda posibilidad de divergencia con el dato de origen.

### 2.2 Clasificación y visibilidad

**Categoría.** Nombre, regla de visibilidad —pública, restringida o privada— y orden de presentación.

**AccesoCategoría.** Relación entre categoría y persona. Solo tiene contenido para las categorías restringidas, que no forman parte del catálogo inicial.

**Etiqueta.** Descriptor libre empleado en la orientación de ideas. No identifica a nadie y, en consecuencia, no activa ocultación alguna. Admite fusión por parte de un administrador, operación que reasigna todas las referencias de la etiqueta absorbida y la marca como inactiva.

### 2.3 Ideas y deseos

**Idea.** Unidad del banco permanente.

| Campo | Notas |
|---|---|
| id | |
| tipo | sugerencia o deseo |
| título | Obligatorio en la captura |
| descripción | Exigible al promover, no al capturar |
| categoría_id | |
| precio_min, precio_max | Orientativos |
| enlace, establecimiento | |
| estado | activa, en_curso, cerrada, descartada |
| autor_id, fecha_creación, fecha_modificación | Automáticos |

El deseo no constituye una entidad separada, sino un valor del campo `tipo`. Su forma es idéntica a la de una sugerencia y admite igualmente la promoción a regalo; lo que cambia es su tratamiento en la función de visibilidad, que nunca lo oculta a su autor. Mantener una única entidad evita duplicar la lógica de promoción, comentarios y estados. El deseo no incorpora campo de prioridad.

**OrientaciónIdea.** Relación que expresa el "para quién". Cada fila referencia una persona o una etiqueta, nunca ambas. Una idea admite varias filas, que pueden mezclar los dos tipos.

**Comentario.** Texto, autor y fecha, sobre un objeto referenciado mediante tipo y ubicación. Los tipos admitidos son idea, regalo, evento y apunte, y **esa lista vive en el código** —`api/src/comentables.js`, con su espejo en `scripts/agenda/modelo.py`— y no en el esquema: la tabla llevaba un `CHECK`, y como un `CHECK` de SQLite no se altera, cada módulo nuevo que admitiera comentarios obligaba a rehacer la tabla entera. La migración `0009` la rehízo una vez, sin él.

### 2.4 Agenda

**TipoEvento.** Catálogo configurable. Contenido inicial: cumpleaños, santo, aniversario, viaje, competición, entreno, celebración, fecha escolar, cita médica y otro. Cada tipo lleva asociados un emoji por defecto y un indicador de si los eventos de ese tipo suelen llevar regalos, que fija el valor propuesto en el formulario.

**Evento.** Título, tipo, emoji propio opcional que sustituye al del tipo, fechas de inicio y fin, indicador de jornada completa, ubicación, notas, regla de recurrencia —sin repetición, semanal, mensual o anual, con fecha de fin opcional—, indicador de si lleva regalos, categoría opcional para los eventos que son en sí una sorpresa, y origen.

**Origen del evento.** Toma tres valores: manual, derivado —con referencia a la persona de cuya fecha de nacimiento procede— e importado, con referencia al calendario externo de procedencia. Los dos últimos no admiten edición del contenido; sí del emoji, de la asociación de regalos y de los avisos, que son datos propios de esta aplicación.

**CalendarioExterno.** Nombre, identificador de la fuente, tipo de evento que se asigna por defecto a lo que llegue de ella, y marca de última sincronización.

**ParticipanteEvento.** Relación entre evento y persona, con un rol que distingue al protagonista del resto. La distinción es funcional: el protagonista determina el filtro por defecto del selector de regalos.

**PreferenciaNotificación.** Por persona y evento o tipo de evento. Por defecto solo está activo el recordatorio previo; los avisos de modificación quedan desactivados, lo que además reduce la superficie de filtración descrita en el apartado 3.5 de la especificación funcional.

### 2.6 Lío

Los turnos de paseo del perro no son eventos y no viven en la tabla de eventos: tienen dueño, el dueño cambia con el consentimiento del otro, y no terminan al pasar la fecha sino cuando alguien dice que lo hizo. Nada de eso lo sabe expresar un Evento. La forma de la pantalla está en `ux.md` §10.3 y el porqué, en `propuesta-lio.html`.

**CuadroLio.** Quién saca al perro cada día de la semana, por la mañana y por la noche: catorce casillas, con el lunes en primer lugar y la ausencia de encargado como valor admitido. No es una tabla sino una casilla de `configuracion`, bajo la clave `lio.cuadro`, porque es un único dato del hogar y no una colección. Solo lo escriben los administradores.

**Y no es un cuadro sino la lista de los que ha habido**, cada uno con el instante desde el que valió. Un turno sin fila de `paseo` se deriva del cuadro, y con un cuadro único se derivaba del de ahora: cambiar el reparto reescribía hacia atrás los días que nadie llegó a marcar. Cada turno toma el cuadro que gobernaba **cuando se abrió su ventana**, de modo que editar a las seis de la tarde cambia el turno de noche y deja intacto el de la mañana. Guardar añade una versión en lugar de pisar la anterior, salvo que entre las dos no se haya abierto ninguna ventana —los catorce toques de una misma edición son una sola decisión—. El formato anterior, un cuadro suelto, se lee como una versión sin fecha que vale desde siempre, y por eso el cambio no llevó migración. El análisis y las alternativas están en `specs/propuesta-cuadro-con-vigencia.html`.

**Paseo.** Un turno que ha dejado de derivarse del cuadro: fecha, turno —mañana o noche—, persona asignada, persona que lo sacó y cuándo se contestó. La fila aparece cuando alguien marca el turno, cuando se acuerda un cambio para ese día o cuando se contesta que no salió, y desde entonces manda sobre el cuadro. **Que no salió se guarda con la marca de cuándo se contestó y sin persona que lo sacara**: hay respuesta y no hay quien lo hiciera. Es lo único que distingue no haber salido —que se sabe— de no haberlo apuntado, que es no saberlo y no tiene fila ninguna; y no hizo falta columna nueva porque esa combinación no la escribe ninguna otra operación. Es la regla que permite cambiar el reparto sin reescribir el pasado. El identificador es compuesto y determinista —`lio:2026-07-27:manana`—, porque el dispositivo lo necesita antes de haber visto ninguna fila; el par fecha y turno es único.

**TratoDia.** La propuesta sobre un día concreto de una actividad —quién lleva o quién recoge ese martes— cuando se le pide a otro (specs/propuesta-plugins-hojas.html, K1). Misma forma que el trato de un paseo: actividad, fecha, campo (`lleva` o `recoge`), quien propone, a quién se le pide, quién lo tenía y quién lo tendría, y un estado que solo cambia el destinatario; caduca al pasar el día. Mientras está pendiente el día se queda como estaba; aceptar escribe la fila de `evento_dia` que resulta. Quedarse uno con el recado, o soltar el propio sin cargárselo a nadie, no pasa por aquí.

**TratoPaseo.** Una propuesta sobre un turno, que no surte efecto hasta que la acepta su destinatario. Hay dos clases. `cambio` la abre quien tiene el turno y no puede sacarlo. `correccion` la abre quien dice que sacó **el turno de otro que ya venció sin marcar**, y va contra quien lo tenía: no se está cargando con un recado sino escribiendo, un día después, qué pasó con el turno de alguien. Coger un turno ajeno cuya ventana sigue abierta, en cambio, no abre trato ninguno y se escribe en el acto. Guarda quién propone, a quién, a qué asignación se vuelve si la respuesta es que no, y en qué quedó —pendiente, aceptado, rechazado o caducado—. Mientras está pendiente no altera nada, de modo que rechazar es exactamente no haber propuesto. Solo el destinatario la resuelve; el proponente únicamente puede retirarla.

**Ventanas de los turnos.** De 6 a 10 y de 20 a 24, fijas. Su única función es derivar el tercer estado de un turno —el que nadie marca—: un previsto cuya ventana terminó queda sin marcar. También caducan por ellas las propuestas de cambio sin contestar. Las de corrección hablan del pasado y no vencen con él: duran una semana **desde que se piden**, de modo que corregir un turno de hace un mes es tan posible como corregir el de ayer, y en los dos casos hay el mismo plazo para contestar.

**Alcance.** Los tres elementos son del círculo `familia` y no salen de él: quien no vive en casa no los recibe en su instantánea ni figura en el cuadro.

### 2.5 Ocasiones y regalos

**Ocasión.** Nombre, fecha, estado —abierta o cerrada— y vínculo opcional con un evento de la agenda mediante un `evento_id` opcional. El vínculo reside en la Ocasión, no en el Evento: así, la creación automática de la ocasión al asociar el primer regalo desde un evento no obliga a modificar el evento, que permanece ajeno a la maquinaria de regalos. No incorpora importe global: el total se obtiene por suma de los presupuestos individuales.

**ParticipanteOcasión.** Relación entre ocasión y persona destinataria. Es la relación que se copia al duplicar una ocasión del año anterior; ni los presupuestos ni los regalos se trasladan.

**PresupuestoPersona.** Ocasión, persona e importe previsto. El gasto real correspondiente se deriva por suma de los costes registrados en sus regalos.

**Regalo.**

| Campo | Notas |
|---|---|
| id | |
| ocasion_id | |
| idea_id | Nulo si se creó directamente |
| destinatario_principal_id | Determina en qué lista aparece |
| compartido | Indicador |
| responsable_id | Persona con cuenta |
| coste_real | Opcional |
| estado | pendiente, comprado, entregado |
| categoria_id | Heredada de la idea salvo modificación |

**CoDestinatarioRegalo.** Personas adicionales implicadas en un regalo compartido. La ocultación alcanza al destinatario principal y a todas ellas.

**Adjunto.** Previsto para etapas posteriores. Sin implementación en la primera versión.

### 2.6 Operación

**Dispositivo.** Vinculado a una persona con cuenta, con marca de última sincronización. Es el destinatario del filtrado descrito en el apartado 7.3.

### 2.7 Sitios

Lo que una casa sabe de un lugar. No son eventos —no caen en un día— ni ideas —no se regalan—, y su ciclo de vida es el más corto de esta base: creado y borrado, y un lugar además archivado. La forma de la pantalla está en `ux.md` §12.1 y el porqué, en `propuesta-sitios.html`.

**Lugar.** Nombre, emoji opcional y un vínculo opcional con un evento de la agenda mediante `evento_id`. El vínculo reside en el Lugar, no en el Evento, por la misma razón que el de la Ocasión (§2.5): así el evento sigue sin saber que este módulo existe. `archivado` lo aparta de la lista sin tocar sus apuntes (migración `0038`). **Un lugar no se borra mientras tenga apuntes vivos**, y la comprobación está en el servidor y no solo en la pantalla: la pantalla decide con la instantánea que tenga, y otra persona puede haber apuntado algo desde entonces.

**Apunte.** Cuelga de un lugar, con una clase —`llevar`, `hacer`, `ir` o `saber`—, un título, un detalle opcional y una marca `hecho`. La marca es el único estado de todo el módulo y solo la usa `llevar`, que se lee como lista de la compra: «subir a la duna» no se agota al subir, pero la sombrilla o está en el maletero o no está. Lo tachado se queda y baja al final de su grupo. Un apunte de `llevar` no guarda detalle: allí no hay dónde leerlo, y un dato que no se ve es un dato que miente. La clase no lleva `CHECK` en el esquema por lo mismo que no lo lleva ya el comentario: la lista vive en el código, y un `CHECK` de SQLite no se altera. `saber` es el valor por defecto.

**Voto.** Una fila por persona y apunte, porque lo que la pantalla enseña no es un número sino las iniciales de quién. El identificador es compuesto y determinista —`voto:<apunte>:<persona>`—, como el del paseo, porque el dispositivo marca antes de haber visto ninguna fila. Quitar el voto apaga la bandera; no borra nada. Un voto solo lo escribe su dueño.

**Alcance.** Los tres son del círculo `familia` y no salen de él, igual que Lío: quien no vive en casa no los recibe en su instantánea. De ahí se sigue que el módulo no evalúe nunca la función de visibilidad —se ve entero o no se ve nada—, que es lo que permite que el voto muestre iniciales sin delatar a nadie.

### 2.8 Lo visto

**Visto.** Por persona y objeto, con **el momento hasta el que se ha mirado**. Es lo que separa un comentario nuevo de uno ya leído, y de ahí salen la raya de «sin leer» dentro del hilo y el renglón del sobre de avisos (`ux.md` §12.2).

Guarda un momento y no un indicador de sí o no, y esa es toda su gracia: **un aviso descartado vuelve** cuando llega un comentario posterior, porque descartar significa «ya lo he visto» y no «no me avises más de esto». El identificador es compuesto —`visto:<tipo>:<objeto>:<persona>`— por la misma razón que el del voto.

Viaja, y no se queda en el dispositivo. Mientras la marca era pasiva —leer— guardarla en local era defendible; desde que el sobre permite **descartar** ya no lo es, porque un descarte es un acto y un acto que se deshace al abrir el otro aparato no es un acto. Solo llega a su dueño: qué ha mirado cada uno no es asunto de nadie, y una fila apunta siempre a algo que quien la escribió ya podía ver.

### 2.9 Por dónde se alcanza a un aparato

**Dispositivo**, que ya existía, gana el token con el que APNs entrega un aviso a ese aparato concreto (`ux.md` §12.4). Va aquí y no en una tabla nueva porque la fila ya significaba exactamente esto —qué aparato es y de quién—; lo único que le faltaba era por dónde llamarlo.

**El token es del aparato, no de la persona.** La misma persona puede tener dos, y el mismo teléfono ha podido cambiar de manos, de modo que un token solo puede estar en una fila: al darlo de alta se borra de cualquier otra. Sin eso, quien dejó su iPhone viejo en casa seguiría recibiendo los avisos de quien lo usa ahora, que es justo lo que este modelo existe para no hacer.

**Vacío significa apagado**, y no hay una segunda columna que diga si se quieren avisos: el interruptor de Ajustes escribe el token o lo borra. La preferencia sí se recuerda en el propio aparato, porque el token caduca solo —al restaurar una copia, al reinstalar— y hay que volver a darlo sin volver a preguntar. Un token que APNs rechaza por muerto se borra en el acto: insistir con él no lo resucita, y el aparato se da de alta otra vez la próxima vez que abra.

**Una notificación no es una fila.** Lo que se empuja se deriva del lote de cambios que se acaba de escribir y no se guarda en ninguna parte, por la misma razón por la que no hay tabla de avisos (`ux.md` §12.2). Y esta tabla no relaja la regla de §6: antes de enviar nada se compone la instantánea de quien lo recibiría y se comprueba que el objeto esté dentro.

---

### 2.10 Cenas

El recetario de la casa y lo que se cena cada noche. La forma de la pantalla está en `ux.md` §12.5 y lo decidido, al pie de `propuesta-cenas.html` (A4 · B1 · C1 · D1 · E1 · F1).

**Receta.** Nombre, cómo se hace —plancha, horno, olla—, minutos, unas etiquetas de dieta en texto y una nota. La escribe la IA al elegir una propuesta, o uno mismo. Quitarla del recetario es `activo = 0` y no toca lo cenado: la noche sigue diciendo lo que fue.

**Cena.** Una por noche, con identificador compuesto y determinista —`cena:<fecha>`—, como el del paseo, porque el dispositivo escribe la noche antes de haber visto ninguna fila. Enlaza una receta (`receta_id`) o lleva texto suelto (`texto`), para que apuntar «pizza, pedida» no obligue a crear nada. **Lo de las niñas va aparte** —`ninas_receta_id` o `ninas_texto`—, con la misma forma, porque a veces no cenan lo mismo; vacío es que cenan lo mismo. Y un **veredicto**, `repetir` o `no_mas`, o ninguno: es lo que hace que la sugerencia aprenda. Lo planeado cuenta como cenado salvo que se corrija; no hay marca de «cenado».

**Cómo se cocina en casa.** Tres casillas de `configuracion` —`cenas.cocina`, `cenas.dieta`, `cenas.dieta_ninas`—, texto libre, que viajan en la instantánea como `cenas_casa` y solo escribe quien administra. Son datos de la casa y no de la instrucción del encargo: cambiar de dieta no obliga a reescribir cómo se le pide al modelo.

**Alcance.** Todo es del círculo `familia`, como Lío y Sitios: quien no vive en casa no lo recibe, y su barra se queda en cinco pestañas.

---

### 2.10 bis La compra y las comidas con invitados

Lo decidido está en `compra-y-comidas-con-invitados.md`. Migración `0034`. Son de casa: fuera del círculo de Familia la instantánea no las trae.

**Una comida con invitados es un evento** de tipo `comida`, y sus comensales son un número en `evento.extra.comensales`.

**Plato.** Cuelga de un evento: nombre, `parte` del menú (`aperitivo`, `entrante`, `principal`, `guarnicion`, `postre`, `bebida`), orden dentro de ella, la receta enlazada si la hay y quién lo trae cuando no se hace en casa: `lo_traen`, una lista de personas, `familia:<id>` o `casa` (migración `0040`), y `lo_trae`, sus nombres por escrito. Guarda sus propias `raciones` e `ingredientes_datos` solo si no llega a ser receta.

**Compra.** Un artículo. Sin `evento_id` está en General; con él, en la compra de esa comida. Lleva cantidad y unidad opcionales, `seccion` de una lista fija, nota, los `platos` para los que es y `origen`: `propuesta` si salió del repaso de los ingredientes, `mano` si alguien lo escribió o lo corrigió, y entonces ningún repaso lo toca. Comprado es tener `comprado_en`; quién lo compró lo pone el Worker con la sesión.

**Heredan la visibilidad del evento.** Quien no ve la comida no recibe su menú ni su compra, y tampoco puede escribir en ellos: el Worker lo comprueba al enviar y al recibir.

**La receta gana una columna más, `cuando`** (migración `0041`): una frase con qué se hace cada día, que se copia a la nota del plato.

**La receta gana tres columnas**: `para_invitados`, que la deja fuera de las propuestas de diario; y `raciones` con `ingredientes_datos`, la lista con cantidades que se calcula de los ingredientes escritos y se vacía cuando ese texto cambia.

### 2.11 El enlace de Claude

**Enlace MCP.** Una fila por enlace con el que Claude entra en la agenda en nombre de una persona (`docs/conectar-claude.md`): identificador al azar, persona, cuándo se creó, cuándo se usó por última vez y si sigue activo. **No guarda ningún secreto**: el enlace es el identificador más una firma de ese identificador y la persona con la clave del Worker, que se recalcula para comprobarlo y para volver a enseñarlo a su dueño.

**Uno vivo por persona.** Crear otro apaga el anterior, y la baja de la cuenta —voluntaria o desde la ficha— lo apaga también, como los aparatos de §2.9; se apaga y no se borra, de modo que no revive si la cuenta vuelve. Además se comprueba en cada petición que la persona siga teniendo cuenta.

**No relaja §6.** Lo que Claude lee es la instantánea de esa persona, compuesta con la misma función que la transmite a su teléfono, y lo que escribe pasa por las mismas reglas de escritura que la cola del dispositivo.

### 2.12 Lo encargado a la IA

**Encargo.** Lo pedido a la IA que el teléfono aún no ha recogido (`encargo`, migración `0042`): identificador que pone el teléfono, persona, cuándo se pidió, su último latido, y el estado y el cuerpo de la respuesta. Solo se entrega a quien lo pidió, no viaja en la instantánea y se borra al día.

### 2.13 El enlace de un invitado

**Enlace de evento.** Con el que un invitado ve un evento sin tener la aplicación (`enlace_evento`, migración `0043`; `specs/pagina-para-invitados.md`): identificador al azar, evento, para quién es —una persona, `familia:<id>` o `todos`—, quién lo creó, cuándo, cuándo se abrió por última vez y si sigue activo. Como el de Claude, no guarda ningún secreto. En la instantánea solo viaja cuántos tiene cada evento, y a los de casa.

## 3. Diagrama entidad-relación

```mermaid
erDiagram
    HOGAR ||--o{ PERSONA : agrupa
    PERSONA ||--o{ ATRIBUTO_PERSONA : describe
    PERSONA ||--o{ DISPOSITIVO : posee

    PERSONA ||--o{ IDEA : crea
    IDEA ||--o{ ORIENTACION_IDEA : tiene
    PERSONA ||--o{ ORIENTACION_IDEA : "es destinatario sugerido"
    ETIQUETA ||--o{ ORIENTACION_IDEA : "describe perfil"
    IDEA ||--o{ COMENTARIO : recibe
    REGALO ||--o{ COMENTARIO : recibe
    PERSONA ||--o{ COMENTARIO : escribe

    CATEGORIA ||--o{ IDEA : clasifica
    CATEGORIA ||--o{ REGALO : clasifica
    CATEGORIA ||--o{ ACCESO_CATEGORIA : restringe
    PERSONA ||--o{ ACCESO_CATEGORIA : accede

    IDEA ||--o{ REGALO : "se promueve a"
    OCASION ||--o{ REGALO : contiene
    OCASION ||--o{ PARTICIPANTE_OCASION : convoca
    OCASION ||--o{ PRESUPUESTO_PERSONA : asigna
    PERSONA ||--o{ PARTICIPANTE_OCASION : figura
    PERSONA ||--o{ PRESUPUESTO_PERSONA : recibe
    PERSONA ||--o{ REGALO : "es destinatario principal"
    PERSONA ||--o{ REGALO : "es responsable de compra"
    REGALO ||--o{ CODESTINATARIO_REGALO : comparte
    PERSONA ||--o{ CODESTINATARIO_REGALO : figura

    EVENTO ||--o| OCASION : vincula
    EVENTO ||--o{ PARTICIPANTE_EVENTO : convoca
    PERSONA ||--o{ PARTICIPANTE_EVENTO : participa
    TIPO_EVENTO ||--o{ EVENTO : clasifica
    PERSONA ||--o{ EVENTO : "origina cumpleaños"
    PERSONA ||--o{ PREFERENCIA_NOTIFICACION : configura
```

---

## 4. Reglas de integridad

Una fila de orientación de idea referencia exactamente una persona o exactamente una etiqueta. Ninguna puede referenciar ambas ni quedar vacía.

Una idea de tipo deseo tiene como única orientación a su propio autor. Si un usuario introduce una idea orientada solo a sí mismo, el sistema la reclasifica como deseo al guardarla.

Un regalo tiene exactamente un destinatario principal. Los co-destinatarios solo existen cuando el indicador de compartido está activo, y ninguno de ellos puede coincidir con el principal.

Una ocasión se vincula como máximo a un evento, y un evento como máximo a una ocasión.

Un presupuesto por persona requiere que esa persona figure como participante de la ocasión.

Una persona sin cuenta no puede figurar como autor de ninguna entidad de contenido, ni como responsable de compra, ni en las listas de acceso a categorías restringidas.

El círculo `familia` admite cuatro personas activas como máximo: es el hogar, no un grupo que crece. La pantalla lo sostiene no ofreciendo por dónde añadir; la regla es la red debajo, para lo que entre por la API o por una edición a mano del registro. Dar de baja a alguien libera su hueco.

Un regalo en estado entregado no admite modificación de destinatario ni de ocasión.

Un comentario solo puede referenciar uno de los tipos declarados en `comentables.js`, y hereda la visibilidad del objeto referenciado.

---

## 5. Ciclos de estado

### 5.1 Idea

```mermaid
stateDiagram-v2
    [*] --> Activa: captura
    Activa --> EnCurso: promoción a una ocasión
    EnCurso --> Activa: retirada de la ocasión
    EnCurso --> Cerrada: regalo entregado u ocasión cerrada
    Cerrada --> Activa: se retira el regalo
    Activa --> Descartada: acción manual
    EnCurso --> Descartada: acción manual
    Descartada --> Activa: reactivación
    Cerrada --> [*]
```

Las transiciones hacia En curso y hacia Cerrada se derivan de lo que ocurre en la ocasión vinculada. Solo el descarte y la reactivación son manuales.

Cierran la idea las dos maneras que tiene un regalo de terminar: que se entregue, o que su ocasión se dé por cerrada. Contar solo la primera dejaba en el banco ideas En curso para siempre, señaladas con una ocasión archivada que ya nunca las iba a liberar.

**Y la vuelta es simétrica:** una idea que se queda sin ningún regalo activo vuelve a Activa, esté En curso o Cerrada. La regla es una sola —una idea está cogida mientras algo cuelgue de ella, y libre cuando no cuelga nada—, y eso es lo que hace que retirar un regalo la devuelva siempre al banco. Sin esa simetría, marcar un regalo como entregado por error era un punto sin retorno: la idea se iba y retirarlo después no la traía de vuelta.

### 5.2 Regalo

```mermaid
stateDiagram-v2
    [*] --> Pendiente
    Pendiente --> Comprado
    Comprado --> Entregado
    Entregado --> [*]
```

Son tres, y en pantalla se llaman por lo que falta por hacer con ellos: Pendiente es «Por comprar», Comprado es «Listo» y Entregado se llama igual. Hubo un cuarto —Envuelto, entre los dos últimos— y se retiró: nadie lo marcaba, de modo que su único efecto era añadir una opción más a un desplegable que contesta a una pregunta de sí o no. Lo que estuviera envuelto se convirtió en comprado (`api/migraciones/0007_estado_regalo.sql`).

Entregado es el final explícito, y es lo que cierra la idea de la que salió el regalo y lo manda al histórico de quien lo recibió. El otro final es que la ocasión se dé por cerrada, con lo que quedara sin comprar archivado tal cual.

El registro del coste real es opcional en cualquiera de las transiciones.

### 5.3 Ocasión

```mermaid
stateDiagram-v2
    [*] --> Abierta
    Abierta --> Cerrada: todos los regalos entregados, o cierre manual
    Cerrada --> [*]
```

---

## 6. Función de visibilidad

Es la pieza central del modelo y conviene expresarla de forma explícita, porque toda consulta del sistema la atraviesa.

```
visible(elemento, observador):
    si observador.tiene_cuenta = falso
        devolver falso

    si elemento.tipo = deseo y elemento.autor = observador
        devolver verdadero

    categoría = categoría_de(elemento)
    si categoría.regla = privada y observador.rol ≠ administrador
        devolver falso
    si categoría.regla = restringida y observador ∉ acceso(categoría)
        devolver falso

    si elemento es idea o regalo, no es deseo y observador ≠ elemento.autor
        si elemento.ven existe
            si observador ∉ elemento.ven
                devolver falso
        si no, si no es para_todos, su autor es administrador
               y observador.rol ≠ administrador
            devolver falso

    si observador ∈ destinatarios(elemento)
        devolver falso

    devolver verdadero
```

El conjunto `destinatarios` se resuelve de forma distinta según el objeto:

- Para una **idea**, las personas con cuenta que figuran en su orientación. Las etiquetas se ignoran.
- Para un **regalo**, su destinatario principal más todos sus co-destinatarios.

Los comentarios no evalúan la función por sí mismos: heredan el resultado del objeto al que pertenecen.

**Lo que apunta un administrador, solo para los administradores** (`propuesta-formularios-fechas-regalos.html`, C1). Una idea o un regalo escrito por un administrador no lo ve quien no lo es, salvo que lleve `para_todos` —«También las niñas» en el formulario—, que es lo que se regala entre todos. Se añadió porque la regla del destinatario sola no bastaba: el mismo regalo para las dos niñas, apuntado dos veces, le enseñaba a cada una el de la otra, que era el suyo. El deseo propio no entra: lo que pide un administrador para sí es justo lo que los demás necesitan ver. La columna llega con la `0026` y vale cero de origen, así que lo que ya habían apuntado los administradores dejó de verse para las niñas hasta que se marque. Está en los tres sitios de siempre —`api/src/visibilidad.js`, `scripts/agenda/visibilidad.py` y `pwa/publico/js/demo.js`— y sus pruebas.

**Quién lo ve, uno por uno** (`propuesta-regalos-para-mi-y-para-otros.html`, C1 · D1). Desde la `0032`, una idea o un regalo lleva `ven`: la lista, en JSON, de los de casa que lo ven. La elige quien lo apunta, sea quien sea; de origen son todos los de casa. Quien lo apuntó lo ve siempre y quien lo recibe nunca, porque eso lo decide la cláusula del destinatario, que va después. Lo que uno pide para sí no lleva lista. Un regalo nace con la lista de su idea, y cambiarla en la idea la cambia en sus regalos. Sin lista —lo escrito desde un teléfono que aún no la conoce— manda la regla anterior de `para_todos`, y la migración tradujo lo ya apuntado sin cambiar lo que veía cada uno. Con lista, **quien administra deja de verlo todo**: ve lo que le han abierto.

El orden de las comprobaciones importa. La cláusula del deseo precede a la del destinatario, porque de lo contrario una persona dejaría de ver su propia lista de deseos en el instante de crearla.

La búsqueda global sobre Ideas y Ocasiones aplica esta misma función a cada resultado antes de mostrarlo, al igual que todo contador o sumatorio.

---

## 7. Flujos de datos

### 7.1 Recorrido principal de una idea

```mermaid
flowchart LR
    A[Captura de la idea] --> B[(Banco de Ideas)]
    B -->|promoción| C[Regalo dentro de una Ocasión]
    C -->|asignación de responsable| D[Compra]
    D --> E[Entrega]
    E --> F[Cierre de la Ocasión]
    F --> G[(Histórico derivado por consulta)]
    E -.->|estado derivado| B
```

La línea discontinua señala la retroalimentación que evita el mantenimiento manual: la entrega del regalo cierra la idea de origen sin que nadie la actualice. El histórico no se almacena, se consulta.

### 7.2 Asociación de regalos desde un evento

```mermaid
flowchart TD
    A[Un miembro abre un evento] --> B{¿Existe ocasión vinculada?}
    B -->|No| C[Se crea la ocasión de forma automática]
    B -->|Sí| D[Se emplea la existente]
    C --> D
    D --> E[Selector de ideas, filtrado por los participantes del evento]
    E --> F[Regalo creado dentro de la ocasión]
    F --> G[El evento lo presenta, compuesto para cada observador]
```

El filtro por participantes es una comodidad de uso y no restringe la selección. La protección corresponde por completo a la función de visibilidad.

### 7.3 Sincronización y filtrado

```mermaid
flowchart TD
    A[Cambio local] --> B[Cola de sincronización del dispositivo]
    B --> C[(Registro canónico en servidor)]
    C --> D{Para cada dispositivo}
    D --> E[Se evalúa la función de visibilidad para su titular]
    E --> F[Se transmite únicamente el conjunto visible]
    F --> G[(Almacén local)]
    C --> H[Elemento que pasa a estar oculto para un titular]
    H --> I[Orden de retirada del almacén local]
    I --> G
```

Es el flujo de mayor exigencia del sistema. El filtrado se produce antes de la transmisión, nunca en la presentación. Un dispositivo no debe llegar a almacenar aquello que su titular no puede ver, porque en un modelo sin conexión esa información permanecería accesible por otras vías.

La rama inferior cubre la retirada retroactiva: cuando alguien pasa a ser destinatario de un elemento que ya tenía sincronizado, la siguiente conexión debe eliminarlo de su almacén local.

La resolución de conflictos opera por campo, con criterio de última escritura, salvo en responsable de compra y estado del regalo, donde se conserva la versión descartada para revisión.

### 7.4 Generación de cumpleaños

La fecha de nacimiento del registro de Personas genera un evento recurrente anual, marcado como automático y con referencia a su persona de origen. Estos eventos no se editan directamente: se modifican corrigiendo la fecha en la ficha de la persona, lo que evita la divergencia entre el dato maestro y su reflejo en la agenda.

### 7.5 Duplicación de una ocasión

Al crear una ocasión a partir de otra anterior se copian únicamente las filas de participantes. Los presupuestos y los regalos no se trasladan: los importes del año pasado constituyen una referencia que induce a repetir sin revisar.

### 7.6 Composición del bloque de regalos de un evento

Para un observador dado, el bloque se construye tomando los regalos de la ocasión vinculada y aplicando la función de visibilidad a cada uno. Sobre el propio evento, y con independencia del resultado, se presenta además el aviso genérico, que debe generarse en el dispositivo a partir de una condición estática y nunca de un recuento recibido del servidor.

---

## 8. Decisiones de modelado pendientes

1. Modelar el Anecdotario cuando se cierre su especificación funcional, incluida la estructura de la importación desde el export de Facebook.
2. Definir el mecanismo de propagación de la fusión de etiquetas a los dispositivos que estuvieran sin conexión en el momento de ejecutarse.
