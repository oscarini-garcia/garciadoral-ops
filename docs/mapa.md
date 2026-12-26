# Mapa del repositorio

Generado por `herramientas/mapa.py` a partir del código. **No se edita a mano:**
cualquier cambio se pierde en la siguiente ejecución, y `pruebas.yml` comprueba
que este fichero corresponde al código de su commit.

Es el mismo texto que se inyecta al abrir una sesión de Claude Code, para no
tener que recorrer la aplicación entera cada vez.

## Módulos

### `scripts/agenda/` · Reglas del modelo, compartidas por el plan semanal

- **__init__.py** — Agenda Familiar — implementación del modelo, la visibilidad y el plan semanal.
- **festivos.py** — Los festivos en el plan de los domingos: los días oficiales y qué recurrentes dejan sin día.
  es_festivo_manual · festivos_del_dia · festivo_que_anula · eventos_de_festivos
- **fuente.py** — Lectura del registro canónico de la agenda.
  FuenteNoDisponible · leer_agenda
- **lio.py** — Los turnos de paseo de Lío, derivados del cuadro semanal.
  TurnoLio · id_paseo · cuadro_normalizado · inicio_de_ventana · versiones_normalizadas
  cuadro_en · con_ausencias · turno_de · turnos_de · hay_lio
- **mensaje.py** — Composición del texto del plan semanal para WhatsApp.
  formatear_dia · formatear_rango · formatear_lio · formatear_evento · Plan · componer
- **modelo.py** — Entidades y reglas de integridad de la Agenda Familiar.
  ErrorDeIntegridad · Persona · AtributoPersona · Categoria · Etiqueta · OrientacionIdea
  Idea · TipoEvento · ParticipanteEvento · Evento · …y 12 más
- **plugins.py** — Los plugins de la agenda: de cuál es cada evento y hasta qué círculo llega.
  circulo_admite · circulo_de · plugin_de_evento · se_recibe · santos_activos
- **semana.py** — Selección de los eventos de la semana entrante.
  Semana · semana_entrante · Instancia · Aparicion · eventos_derivados · dias_semanales_de
  ocurrencias · horario_del_dia · instancias_de_la_semana · repartir_por_dia
- **visibilidad.py** — Función de visibilidad de la Agenda Familiar.
  destinatarios_de_idea · destinatarios_de_regalo · destinatarios_de_evento · visible
  visible_publicamente · comentarios_visibles · es_de_la_casa

### `scripts/` · Los dos procesos programados y su transporte

- **callmebot.py** — Transporte compartido: envío de un WhatsApp a través de CallMeBot.
  cargar_destinatarios · enviar
- **despachar.py** — Despacha los mensajes vencidos de queue.json a través de CallMeBot.
  parsear · siguiente · procesar · main
- **plan_semanal.py** — Genera y envía el plan de la semana entrante, un mensaje por destinatario.
  DestinatarioInvalido · en_ventana · clave_de_semana · leer_estado · escribir_estado
  destinatarios_del_plan · instancias_visibles · componer_para · turnos_de_la_semana
  enviar_plan · …y 2 más

### `api/src/` · Worker de Cloudflare: filtra antes de transmitir

- **adjuntos.js** — Adjuntos de una idea o de un regalo: fotos y algún PDF, guardados en D1.
  ADJUNTABLES · TIPOS_ADMITIDOS · TOPE_DE_ADJUNTO · TOPE_DE_MINIATURA · TOPE_POR_OBJETO
  FICHA · idDelTelefono · bytesDeBase64 · prepararAdjunto · adjuntosVisibles · …y 1 más
- **apns.js** — El transporte hasta el teléfono: APNs con autenticación por token.
  hayApnsConfigurado · tokenDeProveedor · olvidarTokenDeProveedor · enviarAviso
- **asistente-celebraciones.js** — El cuaderno de celebraciones desde Claude: leer lo de otros años, dictar notas y…
  detalleDeCelebracion · detalleDeNota · herramientasDeCelebraciones
- **asistente-compra.js** — La compra y las comidas con invitados desde Claude: ver, añadir, corregir, marcar y quitar.
  detalleDeComida · detalleDePlato · detalleDeArticulo · herramientasDeCompra
  comensalesDichos
- **asistente.js** — Lo que Claude puede hacer con la agenda: consultar, apuntar, cambiar y comentar, como quien…
  SERVIDOR · LECTURA · ESCRITURA · SUSTITUYE · activo · normalizar · conAnio · tituloDe
  textoDe · listaDe · …y 18 más
- **avisos.js** — Lo que hace sonar un teléfono ajeno, decidido en el servidor.
  CATEGORIA_CAMBIO · CATEGORIA_CORRECCION · avisosDe · aparatosDe · olvidarToken
  empujarSolicitud · empujar
- **celebraciones-reglas.js** — Las reglas del cuaderno de celebraciones: cómo se juntan los años y qué nota vuelve al…
  VERBOS · TEMAS · TOPE_DE_CELEBRACION · TOPE_DE_TITULO_DE_NOTA · TOPE_DE_DETALLE
  TOPE_DE_CUADERNO · esAnio · claveDeCelebracion · sinAnio · fichasDe · …y 17 más
- **cenas.js** — Cenas en el servidor: con qué se cocina en casa y qué dieta se sigue.
  PREFIJO · CAMPOS_DE_LA_CASA · TOPE_DE_CASILLA · VEREDICTOS · idCena · leerCocina
  guardarCocina
- **comentables.js** — Qué cosas admiten comentario, en un solo sitio.
  COMENTABLES · esComentable · comentariosVisibles
- **compra-reglas.js** — Las reglas de la compra: secciones, unidades, sumas y qué falta por comprar.
  SECCIONES · UNIDADES · PARTES · TIPO_COMIDA · DIAS_DE_LA_CESTA · TOPE_DE_NOMBRE
  TOPE_DE_NOTA · TOPE_DE_CUANTO · TOPE_DE_NOTA_DE_PLATO · estaComprado · …y 35 más
- **cuentas.js** — Las cuentas del hogar: la mitad de la aprobación que conoce el esquema local.
  cuentas
- **derivar.js** — Estados que nadie mantiene a mano.
  derivarEstados
- **encargos.js** — Los encargos a la IA que siguen aunque el teléfono se vaya: se terminan, se guardan un día…
  conEncargo
- **festivos.js** — Los festivos: los oficiales del lugar de la casa, sacados de una tabla por año, y qué…
  LUGAR_POR_DEFECTO · LUGARES · lugarDe · pascua · festivosOficiales · festivosDelRegistro
  esFestivoManual · festivosDelDia · festivoQueAnula · eventosDeFestivos
- **filtrado.js** — Composición del conjunto que se transmite a un dispositivo.
  componerInstantanea
- **ical.js** — Parser de iCalendar (RFC 5545), reducido a lo que un calendario de viajes necesita…
  ZONA · inspeccionarICal · parsearICal
- **index.js** — API de la Agenda Familiar sobre Cloudflare Workers y D1.
- **invitados.js** — La página de un evento para quien no tiene la aplicación: un enlace por invitado, y qué se…
  PARA_TODOS · direccionDe · validaHasta · admitePagina · gruposDelEvento · enSeguido
  invitadosDe · crearEnlaceDeInvitado · quitarEnlacesDeEvento · filaDelInvitado · …y 2 más
- **lio.js** — Lío: el cuadro semanal de paseos y las reglas que lo gobiernan en el servidor.
  CLAVE_CUADRO · TURNOS · IDS_TURNO · cuadroVacio · normalizarCuadro · normalizarVersiones
  cuadroEn · tramoLocal · inicioDeVentana · leerCuadro · …y 7 más
- **modelos.js** — Con qué modelo de Claude se hace cada encargo, y cómo se está siempre en el último de cada…
  MODELOS_DE_RESERVA · FAMILIAS · PARA_QUE · TAREAS · leerId · ultimosDeCada
  interpretarModelos · cadenaDeModelos · intentar · probarModelo · …y 3 más
- **plugins.js** — Los plugins de la agenda en el servidor: qué hay, de qué círculo es cada uno y cómo se…
  PREFIJO · IDS_PLUGIN · CIRCULO_POR_DEFECTO · circuloAdmite · circuloDe · pluginDeEvento
  normalizarPlugin · leerPlugins · guardarPlugin
- **recordatorios.js** — El aviso previo desde el servidor: «Mañana: 🐴 Hípica · 18:00».
  arranquesEntre · derivadosDe · antelacionDe · avisosDelAparato · recordatoriosDe
  empujarRecordatorios
- **redaccion.js** — Lo que la agenda le pide a un modelo de Anthropic: contar un día, proponer un regalo,…
  INSTRUCCION_POR_DEFECTO · INSTRUCCION_REGALO_POR_DEFECTO
  INSTRUCCION_FELICITACION_POR_DEFECTO · INSTRUCCION_APUNTE_POR_DEFECTO
  INSTRUCCION_CHISPA_POR_DEFECTO · INSTRUCCION_LIO_POR_DEFECTO · INSTRUCCION_CENA_POR_DEFECTO
  INSTRUCCION_SANTO_POR_DEFECTO · INSTRUCCION_EMOJI_POR_DEFECTO
  INSTRUCCION_RECETA_POR_DEFECTO · …y 41 más
- **repositorio.js** — Lectura y escritura del registro canónico sobre D1.
  TOPE_DE_MEJORA · leerRegistro · personaPorApple · personaPorId · darDeBajaCuenta
  restosDeCuenta · administradoresRestantes · RELACIONES_DE_FAMILIA · aplicarCambio
- **viajes.js** — El calendario de viajes: descarga del feed, reconciliación y sello.
  CALENDARIO_VIAJES · idDeViaje · reconciliarViajes · sincronizarViajes
- **visibilidad.js** — Función de visibilidad, aplicada en el servidor antes de transmitir.
  destinatariosDeIdea · destinatariosDeRegalo · destinatariosDeEvento · venDe · visible
  visiblePublicamente

### `api/src/portero/` · El portero: entrar con Apple, esperar y aprobar, sin saber del hogar

- **apple.js** — Verificación del token de identidad de Sign in with Apple.
  base64urlADatos · verificarTokenDeApple
- **errores.js** — Los dos «no» que el portero sabe decir, como clases y no como texto.
  SinCredencial · Rechazo
- **revocacion.js** — Revocación del token de Sign in with Apple al darse de baja.
  hayRevocacionConfigurada · secretoDeCliente · revocarEnApple
- **sesion.js** — Sesión propia: un JWT HS256 corto que el cliente presenta en cada petición.
  TIPO_PLENA · TIPO_ESPERA · emitirSesion · emitirEspera · verificarSesion
  verificarSesionPlena · verificarSesionDeEspera · coincideEnTiempoConstante
- **solicitudes.js** — La sala de espera: quien ha entrado con Apple y todavía no es del hogar.
  TOPE_PENDIENTES · purgarCaducadas · solicitudPorApple · anotarLlegada · contarPendientes
  pendientes · registrarSolicitud · retirarSolicitud · rechazarSolicitud · aprobarSolicitud

### `api/src/mcp/` · Claude por MCP: el protocolo y el enlace de cada uno, sin saber del hogar

- **enlace.js** — El enlace de cada uno para conectar Claude: una dirección que es a la vez la credencial.
  credencialDe · enlaceVivo · crearEnlace · quitarEnlace · filaDelEnlace · anotarUso
- **protocolo.js** — El protocolo MCP sobre HTTP, reducido a lo que necesita un servidor de herramientas.
  VERSIONES_CON_SALUDO · VERSIONES_SIN_SALUDO · servirMcp

### `pwa/publico/js/` · La aplicación

- **acceso.js** — La puerta: la pantalla de acceso y la sala de espera.
  iniciarAcceso · mostrarAcceso · volverALaEspera
- **adjuntos.js** — Los adjuntos de una idea o un regalo: hacer una foto, elegirla del carrete o adjuntar un…
  adjuntosDe · prepararArchivo · bloqueDeAdjuntos · adjuntosDelFormulario
- **aeropuertos.js** — De código de aeropuerto a ciudad.
  AEROPUERTOS · ciudadDeAeropuerto
- **almacen.js** — Almacén local.
  guardarDocumento · leerDocumento · guardarInstantanea · leerInstantanea · guardarConCambios
  leerCola · vaciarCola · guardarSubida · leerSubidas · quitarSubida · …y 16 más
- **app.js** — Arranque y navegación.
  TEXTO_SINCRONIZACION
- **avisos.js** — Lo que espera a quien mira, venga del módulo que venga.
  idVisto · marcarVisto · avisosDe · porContestar · novedades · hayAvisos
- **bandeja.js** — La bandeja: quién está esperando a que le abran la puerta, y la aprobación.
  bloqueDeSolicitudes · abrirBandeja
- **celebraciones-reglas.js** — Las reglas del cuaderno de celebraciones: cómo se juntan los años y qué nota vuelve al…
  VERBOS · TEMAS · TOPE_DE_CELEBRACION · TOPE_DE_TITULO_DE_NOTA · TOPE_DE_DETALLE
  TOPE_DE_CUADERNO · esAnio · claveDeCelebracion · sinAnio · fichasDe · …y 17 más
- **cenas.js** — Cenas: el recetario de la casa, lo que se cena cada noche y su veredicto.
  VEREDICTOS · idCena · hayCenas · recetas · recetaPorId · cenaDe · platoDe · platoDeLasNinas
  nochesDeLaSemana · veredictoDeReceta · …y 7 más
- **comentarios.js** — El hilo de comentarios de cualquier cosa.
  bloqueDeComentarios
- **compra-reglas.js** — Las reglas de la compra: secciones, unidades, sumas y qué falta por comprar.
  SECCIONES · UNIDADES · PARTES · TIPO_COMIDA · DIAS_DE_LA_CESTA · TOPE_DE_NOMBRE
  TOPE_DE_NOTA · TOPE_DE_CUANTO · TOPE_DE_NOTA_DE_PLATO · estaComprado · …y 35 más
- **compra.js** — La compra en el teléfono: qué hay que escribir en cada gesto de la cesta y del repaso.
  hayCompra · alAnadir · alMarcar · alQuitarLoComprado · platosQueSeCompran · huellaDeCompra
  compraAntigua · platosSinIngredientes · componerRepaso · alAceptarElRepaso · …y 7 más
- **demo.js** — Modo demostración.
  cargarRegistroDemo · componerDemo
- **encargo.js** — Pedirle algo a la IA y esperarlo aunque se cambie de aplicación.
  esperarEncargo
- **familias.js** — Las reglas de las familias de Gente: quién está en cada una, con qué relación, y cómo se…
  RELACIONES · TOPE_DE_FAMILIA · palabraDeRelacion · idDeMiembro · encabezan · familiasDe
  familiasDePersona · porQueNoSeQuita · repartoAlQuitar · apellidosDeFamilia · …y 6 más
- **festivos.js** — Los festivos en la aplicación: los oficiales que trae la instantánea, los apuntados a mano,…
  esFestivoManual · festivosOficiales · festivosApuntados · festivosDelDia · festivoQueAnula
  eventosDeFestivos · esDeFestivos · previsionesDe
- **gente.js** — El campo con el que se elige gente, en todas las pantallas que lo piden.
  campoDeGente
- **invitado.js** — La página que abre un invitado: un evento en solo lectura, sin cuenta y sin la aplicación.
  cuandoEs
- **lio.js** — Lío: los turnos de paseo, sus estados y el trato que los cambia de dueño.
  TURNOS · IDS_TURNO · turnoPorId · nombreDeTurno · rotuloDeTurno · idPaseo · cuadroVacio
  versionesDe · cuadroEn · cuadroDe · …y 20 más
- **modelo.js** — Consultas sobre la instantánea local.
  EMOJI_POR_DEFECTO · emojiVisible · CIRCULOS · TAMANO_FAMILIA · PARENTESCOS
  PARENTESCO_OTRO · nombreCompleto · deQuien · GENEROS · partirEmoji · …y 15 más
- **native.js** — Puente con la cáscara nativa de iOS.
  esNativo · toque · compartir · copiar · comprobarActualizacion · versionInstalada
  autorizacionDeAppleNativa · nombreDe · programarRecordatorios · cancelarRecordatorios
  …y 11 más
- **novedades.js** — Qué cambió cada versión, en el idioma de quien la usa — el registro detrás de las tarjetas…
  NOVEDADES
- **pantallas.js** — Las pantallas que entran por la derecha, una encima de otra, y el menú del «+».
  hayPantallaAbierta · abrirPantalla · abrirFormulario · cerrarFormulario · cerrarFormularios
  alSalirDeTodo · volver · cerrar · vaciarPila · repintarLaCima · …y 2 más
- **plugins.js** — Los plugins de la agenda: qué hay, en qué familia está cada uno y qué mandos comparten…
  PLUGINS · IDS_PLUGIN · pluginPorId · CON_CIRCULO · CON_NOMBRE · CIRCULO_POR_DEFECTO
  circuloAdmite · AVISO_CUMPLES_POR_DEFECTO · ajustesDe · nombreDePlugin · …y 27 más
- **receta-cambios.js** — Qué ha cambiado entre dos versiones de una receta, palabra a palabra, para pintarlo de otro…
  partesDe · cambiosDeLineas
- **receta-cantidades.js** — Las cantidades de una receta escrita, llevadas de unos comensales a otros sin IA…
  lineasDe · lineaEnProporcion · ingredientesEnProporcion · cantidadEnProporcion
  notaConCuando
- **semana.js** — La semana como marco fijo de siete días.
  INICIALES_DIA · NOMBRES_DIA · MESES_LARGOS · TECHO_EVENTOS_DIA · indiceDia · parsearMomento
  soloFecha · iso · isoConHora · sumarDias · …y 21 más
- **sesion.js** — Acceso mediante Sign in with Apple.
  cargarConfiguracion · entrarConApple · pedirEntrar · consultarSolicitud · retirarSolicitud
  codigoDeAutorizacion · eliminarLaCuenta
- **sincronizacion.js** — Motor de sincronización: interfaz optimista sobre una cola persistente.
  instantanea · estado · suscribir · iniciar · detener · guardar · guardarVarios · retirar
  listarSolicitudes · resolverSolicitud · …y 33 más
- **sitios.js** — Sitios: las clases de un apunte, el voto y el orden en que se leen.
  CLASES · esLista · CLASE_POR_DEFECTO · IDS_CLASE · clasePorId · idVoto · haySitios
  estaArchivado · lugaresDe · archivadosDe · …y 15 más
- **teclado.js** — El sitio que deja el teclado (`specs/aplicacion-nativa.md` §3).
  sitioConTeclado · atenderTeclado
- **ui.js** — Piezas de interfaz reutilizables: construcción de nodos, hoja modal y avisos.
  el · vaciar · enlazar · colorDePersona · iniciales · avatar · icono · botonIcono
  abrirHoja · subirVerbos · …y 23 más
- **version.js** — La versión de la aplicación, escrita donde la web puede leerla.
  VERSION_APP
- **viajes.js** — Los viajes de cada uno, emparejados a partir de sus vuelos.
  viajesDe · viajeDelVuelo · eventosDeFuera

### `pwa/publico/js/vistas/` · Las cinco secciones de la aplicación

- **afinar.js** — La conversación con la que se afina una receta: una barra al pie de ella, con lo hablado…
  conversacion
- **celebraciones.js** — El cuaderno de celebraciones: los años, las notas de cada una y lo que vuelve al preparar…
  hayCuaderno · nuevoEnCelebraciones · pintarCelebraciones · abrirCelebracion · abrirComoFue
  avisoDeOtrosAnios · resumenDeOtrosAnios · filaDeComoFue · filaDeOtrosAnios
  regalosDeOtrosAnios
- **cenas.js** — Cenas: la semana como plan, el recetario y cómo se cocina en casa.
  reiniciarCenas · pintarCenas · nuevoEnCenas · abrirNoche · abrirElegirReceta · abrirReceta
- **comensales.js** — Quién viene a una comida con invitados: se elige la familia entera o persona a persona.
  abrirQuienViene
- **compra.js** — La cesta de la cabecera y el bloque de una comida con invitados: su menú, su repaso y su…
  abrirCesta · abrirCompraDeComida · llevaBloqueDeComida · bloqueDeComida
- **familia.js** — Gente: el registro de personas y la ficha de cada una.
  reiniciarFamilia · nuevoEnFamilia · pintarFamilia · tablaDePersonas · celdaDeCumple
  abrirFicha · abrirFormularioPersona
- **familias.js** — Gente por familias: la lista, la pantalla de cada una, y cómo se crean, se corrigen y se…
  listaDeFamilias · familiasQueEncajan · bloqueDeFamilias · abrirFamilia
  abrirFormularioFamilia · abrirPegarLista
- **hoy.js** — Hoy: la pantalla con la que abre la aplicación.
  reiniciarHoy · tituloDeHoy · pintarHoy · cuerpoDelDia · tituloDelDia · nuevoPieDeVersion
- **invitados.js** — «Página para invitados»: el enlace de cada uno para ver un evento sin la aplicación.
  filaDePagina
- **plugins.js** — «Qué hay en la agenda»: la hoja de los plugins, la de cada uno, y los dos formularios que…
  abrirPlugins · actividadesDe · escapadasDe · abrirHojaDePlugin · TIPOS_DE_OTROS_PLUGINS
  tiposVisibles · quienesVan · opcionesDeNuevo · abrirFormularioActividad
  abrirFormularioEscapada · …y 1 más
- **quien-lo-trae.js** — «Lo trae»: quién lleva un plato a una comida, elegido entre la gente y no escrito.
  campoDeQuienTrae
- **receta-texto.js** — La receta como texto que se corrige tocándolo (`specs/propuesta-receta-en-texto.html`, A1 ·…
  dato · lineas
- **regalos.js** — Regalos: las ideas, los regalos y las ocasiones.
  reiniciarRegalos · pintarRegalos · seccionActual · nuevoEnRegalos · marcaDeSeleccionada
  personaDelCumple · ocasionDeEvento · abrirOcasion · abrirCumple · abrirDetalleIdea
  …y 3 más
- **semana.js** — La agenda: semana y mes sobre los mismos datos.
  reiniciarAgenda · volverAHoyEnAgenda · tituloDeAgenda · pintarAgenda · fechaQuePropone
  abrirLioDelDia · filaDeTurno · resumenDeTurno · abrirTurnoDeLio · bloqueDePropuesta
  …y 12 más
- **sitios.js** — Sitios: lo que una casa sabe de un lugar y se le olvida cada año.
  reiniciarSitios · nuevoEnSitios · irALugar · pintarSitios · abrirApunte

### `herramientas/` · Utilidades de desarrollo

- **aeropuertos.py** — Genera la tabla de códigos de aeropuerto que la aplicación usa para nombrar un vuelo.
  limpiar · leer_csv · componer · main
- **mapa.py** — Mapa del repositorio, derivado del propio código.
  primera_frase · docstring_js · simbolos_python · simbolos_js · modulos · rutas_del_worker
  workflows · referencias_a_specs · variables_de_entorno · pruebas · …y 7 más
- **preparar-pwa.py** — Prepara los recursos de la PWA que se derivan de otros ficheros.
  festivos_de_demostracion · registro_de_demostracion · png · dibujar_icono · main

## Rutas de la API

- `GET  /api/salud` — comprobación sin autenticar
- `POST /api/sesion` — canjea un token de Apple por la sesión que corresponda
- `POST /api/solicitud` — pide entrar (sala de espera)
- `GET  /api/solicitud` — en qué ha quedado la solicitud propia
- `DELETE /api/solicitud` — retira la solicitud propia (App Store 5.1.1)
- `POST /api/cuenta/baja` — elimina la cuenta de quien la pide (App Store 5.1.1)
- `GET  /api/sync` — instantánea filtrada para el lector autenticado
- `POST /api/cambios` — aplica la cola de cambios del dispositivo
- `POST /api/avisos` — este aparato quiere avisos, y este es su token
- `DELETE /api/avisos` — este aparato deja de querer avisos
- `GET  /api/conflictos` — coordinación pendiente de revisar (administradores)
- `GET  /api/solicitudes` — bandeja de quien espera (administradores)
- `POST /api/solicitudes/resolver` — aprueba o rechaza (administradores)
- `GET  /api/registro` — registro completo para el generador del plan semanal
- `POST /api/viajes/sincronizar` — descarga el calendario de viajes ahora (servicio)
- `POST /api/viajes/refrescar` — lo mismo, desde Ajustes (administradores)
- `POST /api/viajes/enlace` — pega el enlace de Flighty de una persona, y lo lee ya
- `DELETE /api/viajes/enlace` — quita ese enlace, y retira sus vuelos
- `POST /api/persona/santo` — el día del santo de un nombre, contestado por un modelo
- `POST /api/redactar` — un día o un tramo de días, contado por un modelo
- `POST /api/regalo/sugerir` — cinco propuestas de regalo para una persona
- `POST /api/sitio/apuntar` — cinco apuntes para un sitio y una clase
- `POST /api/sitio/emoji` — cinco emojis para el nombre de un sitio
- `POST /api/cena/proponer` — cenas para una noche, o una por noche de la semana
- `POST /api/cena/receta` — ingredientes y pasos de una receta del recetario
- `POST /api/comida/ingredientes` — ingredientes con cantidades de los platos de una comida
- `POST /api/celebracion/repartir` — un texto sobre una celebración, repartido en notas
- `POST /api/adjunto` — sube una foto o un PDF a una idea o un regalo
- `GET  /api/adjunto` — los bytes de un adjunto (?id=…, &miniatura=1)
- `POST /api/cumple/felicitar` — cinco felicitaciones para quien cumple
- `GET  /api/ia` — configuración de la redacción (administradores)
- `POST /api/ia` — guarda clave e instrucciones (administradores)
- `POST /api/ia/chispa` — cinco frases para la pantalla de Hoy
- `POST /api/ia/lio` — cinco frases dichas por el perro
- `POST /api/ia/modelos` — busca ya los últimos modelos (administradores)
- `POST /api/ia/probar` — redacta y devuelve la traza entera (administradores)
- `GET  /api/mcp/enlace` — el enlace propio para conectar Claude, si lo hay
- `POST /api/mcp/enlace` — crea el enlace propio, y apaga el anterior
- `DELETE /api/mcp/enlace` — quita el enlace propio
- `GET  /api/evento/enlaces` — los invitados de un evento, con el enlace de cada uno
- `POST /api/evento/enlaces` — crea el enlace de un invitado, si no lo tenía
- `DELETE /api/evento/enlaces` — quita el de un invitado, o todos los del evento
- `GET  /api/invitado` — el evento que ve un invitado, con su enlace por credencial

## Workflows

- **despachador** (`7 7 * * *`, workflow_dispatch) — Sondeo diario que despacha lo vencido, en lugar de dispararse a la hora exacta del mensaje:…
- **desplegar la API** (push, workflow_dispatch) — Sube el Worker a Cloudflare cuando cambia `api/`.
- **mantenimiento** (`13 4 1 * *`, workflow_dispatch) — GitHub deshabilita los workflows programados tras sesenta días sin commits en la rama por…
- **bundle OTA** (push, workflow_dispatch) — Publica el bundle web que las apps iOS se descargan solas.
- **plan-semanal** (`11 15 * * 0`, `11 17 * * 0`, `11 19 * * 0`, `11 21 * * 0`, workflow_dispatch) — El plan de la semana entrante, compuesto por destinatario y entregado por CallMeBot…
- **pruebas** (push, pull_request, workflow_dispatch)

## Especificación → código

Leído de las citas a `specs/` que el código lleva en sus comentarios.

- **`specs/aplicacion-nativa.md`**
  `pwa/publico/js/app.js` §5 · `pwa/publico/js/pantallas.js` §2
  `pwa/publico/js/teclado.js` §3 · `pwa/publico/js/ui.js` §2, §3, §4
  `pwa/publico/js/vistas/familia.js` §7 · `pwa/publico/js/vistas/semana.js` §6
- **`specs/autenticacion.md`**
  `api/src/index.js` §7 · `api/src/portero/solicitudes.js` §2, §9
  `pwa/publico/js/acceso.js` §5, §8 · `pwa/publico/js/native.js` §8
  `pwa/publico/js/sesion.js` §8
- **`specs/calendario-viajes.md`**
  `api/src/ical.js` §4 · `api/src/index.js` §5.1 · `api/src/viajes.js`
  `pwa/publico/js/app.js` §9 · `pwa/publico/js/vistas/semana.js` §9
- **`specs/celebraciones.md`**
  `api/src/asistente-celebraciones.js` §7 · `api/src/celebraciones-reglas.js` §4, §6
  `api/src/filtrado.js` §2 · `api/src/index.js` §5 · `api/src/lio.js` §2
  `api/src/redaccion.js` §5 · `api/src/repositorio.js` §2, §3
  `api/test/celebraciones.test.js` §2, §5, §7 · `pwa/publico/js/app.js` §2
  `pwa/publico/js/celebraciones-reglas.js` §4, §6 · `pwa/publico/js/sincronizacion.js` §5
  `pwa/publico/js/vistas/celebraciones.js` §4, §5
- **`specs/compra-y-comidas-con-invitados.md`**
  `api/src/asistente-compra.js` §9 · `api/src/compra-reglas.js` §3, §5, §9
  `api/src/filtrado.js` §8 · `api/src/index.js` §5 · `api/src/redaccion.js` §5, §6
  `api/src/repositorio.js` §8, §10 · `api/test/compra.test.js` §8, §9, §11
  `pwa/publico/js/app.js` §3 · `pwa/publico/js/cenas.js` §6
  `pwa/publico/js/compra-reglas.js` §3, §5, §9 · `pwa/publico/js/compra.js` §3
  `pwa/publico/js/receta-cantidades.js` §6 · `pwa/publico/js/sincronizacion.js` §5
  `pwa/publico/js/vistas/cenas.js` §6 · `pwa/publico/js/vistas/comensales.js` §4
  `pwa/publico/js/vistas/compra.js` §3 · `pwa/publico/js/vistas/quien-lo-trae.js` §4
  `pwa/publico/js/vistas/semana.js` §4
- **`specs/despachador.md`**
  `scripts/agenda/__init__.py` §8 · `scripts/agenda/modelo.py` §5
  `scripts/agenda/semana.py` §8 · `scripts/callmebot.py` §6 · `scripts/despachar.py`
  `tests/test_despachar.py` §5, §8
- **`specs/especificacion.md`**
  `api/src/comentables.js` §5.3 · `api/test/adjuntos-subida.test.js` §9
  `pwa/publico/js/native.js` §3.5 · `scripts/agenda/modelo.py` §7
- **`specs/familias.md`**
  `api/src/filtrado.js` §2 · `api/src/repositorio.js` §2 · `api/test/familias.test.js` §2
  `pwa/publico/js/familias.js` §2, §3, §4 · `pwa/publico/js/vistas/familia.js` §3
  `pwa/publico/js/vistas/familias.js` §3, §4
- **`specs/modelo-datos.md`**
  `api/src/avisos.js` §2.9 · `api/src/comentables.js` §2.3 · `api/src/filtrado.js` §7.3
  `api/src/lio.js` §2.6 · `api/src/mcp/enlace.js` §2.11 · `api/src/repositorio.js` §4
  `api/src/visibilidad.js` · `pwa/publico/js/avisos.js` §2.8 · `pwa/publico/js/lio.js` §2.6
  `pwa/publico/js/modelo.js` §4 · `pwa/publico/js/semana.js` §7.4
  `pwa/publico/js/sincronizacion.js` §1 · `pwa/publico/js/sitios.js` §2.7
  `pwa/publico/js/vistas/regalos.js` §5.2, §7.4 · `scripts/agenda/__init__.py` §2, §4, §6
  `scripts/agenda/lio.py` §2.6 · `scripts/agenda/modelo.py` §4
  `scripts/agenda/semana.py` §2.4, §7.4 · `scripts/agenda/visibilidad.py`
  `tests/test_modelo.py` §4 · `tests/test_visibilidad.py` §6
- **`specs/pagina-para-invitados.md`**
  `api/src/index.js` §3 · `api/src/invitados.js` §2 · `pwa/publico/js/invitado.js` §2
  `pwa/publico/js/sincronizacion.js` §3 · `pwa/publico/js/vistas/invitados.js` §3
  `pwa/publico/js/vistas/semana.js`
- **`specs/plan-semanal.md`**
  `api/src/index.js` §9 · `api/src/visibilidad.js` §5
  `scripts/agenda/__init__.py` §3, §4, §6 · `scripts/agenda/fuente.py` §12.1
  `scripts/agenda/mensaje.py` §5, §11 · `scripts/agenda/semana.py` §3
  `scripts/agenda/visibilidad.py` §5 · `scripts/callmebot.py` §9 · `scripts/plan_semanal.py`
  `tests/test_mensaje.py` §6, §7 · `tests/test_plan_semanal.py` · `tests/test_semana.py` §3
  `tests/test_visibilidad.py` §5
- **`specs/ux.md`**
  `api/src/avisos.js` §12.4 · `api/src/cuentas.js` §7.1
  `api/test/sitios-archivados.test.js` §12.1 · `pwa/publico/js/almacen.js` §1
  `pwa/publico/js/app.js` · `pwa/publico/js/avisos.js` §12.2 · `pwa/publico/js/lio.js` §10.3
  `pwa/publico/js/modelo.js` §6.2, §7.1 · `pwa/publico/js/native.js` §12.4
  `pwa/publico/js/semana.js` §8, §10.2 · `pwa/publico/js/sincronizacion.js` §1
  `pwa/publico/js/sitios.js` §12.1 · `pwa/publico/js/ui.js` §3
  `pwa/publico/js/vistas/familia.js` §3, §7, §7.1, §11
  `pwa/publico/js/vistas/hoy.js` §6.5, §10.3, §11
  `pwa/publico/js/vistas/regalos.js` §2, §3, §6.1, §6.2, §6.3
  `pwa/publico/js/vistas/semana.js` §6.2, §10, §10.1
  `pwa/publico/js/vistas/sitios.js` §12.1 · `scripts/agenda/lio.py` §10.3
  `scripts/agenda/modelo.py` §7.1 · `scripts/agenda/semana.py` §10.2

## Variables de entorno

Scripts, y quién las lee:

- `AGENDA_PATH` — `scripts/agenda/fuente.py`
- `AGENDA_TOKEN` — `scripts/agenda/fuente.py`
- `AGENDA_URL` — `scripts/agenda/fuente.py`
- `CATALOGOS_PATH` — `scripts/agenda/fuente.py`
- `ESTADO_PLAN_PATH` — `scripts/plan_semanal.py`
- `QUEUE_PATH` — `scripts/despachar.py`
- `RECIPIENTS_JSON` — `scripts/callmebot.py`

Worker (`api/wrangler.toml`, `[vars]` y secretos):

`APNS_CLAVE_ID` · `APNS_CLAVE_P8` · `APNS_ENTORNO` · `APNS_TOPICO` · `APPLE_AUD_IOS`
`APPLE_AUD_WEB` · `APPLE_CLAVE_ID` · `APPLE_CLAVE_P8` · `APPLE_EQUIPO` · `DB`
`ORIGENES_PERMITIDOS` · `REDIRECCION_WEB` · `SESION_SECRETO` · `TOKEN_SERVICIO`
`VIAJES_ICAL_URL`

## Pruebas

**518** en total.

- `tests/test_aeropuertos.py` — 4
- `tests/test_configuracion.py` — 13
- `tests/test_despachar.py` — 10
- `tests/test_festivos.py` — 3
- `tests/test_lio.py` — 22
- `tests/test_mensaje.py` — 12
- `tests/test_modelo.py` — 25
- `tests/test_plan_semanal.py` — 11
- `tests/test_plugins.py` — 11
- `tests/test_semana.py` — 13
- `tests/test_service_worker.py` — 3
- `tests/test_version.py` — 1
- `tests/test_visibilidad.py` — 15
- `api/test/adjuntos-subida.test.js` — 2
- `api/test/adjuntos.test.js` — 5
- `api/test/apns.test.js` — 11
- `api/test/avisos.test.js` — 30
- `api/test/celebraciones.test.js` — 8
- `api/test/cenas.test.js` — 10
- `api/test/compra.test.js` — 17
- `api/test/cuenta.test.js` — 6
- `api/test/encargos.test.js` — 4
- `api/test/familias.test.js` — 5
- `api/test/festivos.test.js` — 6
- `api/test/ical.test.js` — 19
- `api/test/invitados.test.js` — 9
- `api/test/lio.test.js` — 23
- `api/test/mcp.test.js` — 34
- `api/test/mejoras.test.js` — 4
- `api/test/modelos.test.js` — 8
- `api/test/plugins.test.js` — 12
- `api/test/quien-lo-ve.test.js` — 2
- `api/test/receta.test.js` — 9
- `api/test/recordatorios.test.js` — 8
- `api/test/redaccion-chispa.test.js` — 9
- `api/test/redaccion-cumple.test.js` — 10
- `api/test/redaccion-dia.test.js` — 21
- `api/test/redaccion-emoji.test.js` — 9
- `api/test/redaccion-lio.test.js` — 8
- `api/test/redaccion-regalo.test.js` — 14
- `api/test/redaccion.test.js` — 8
- `api/test/rutas.test.js` — 6
- `api/test/sitios-archivados.test.js` — 1
- `api/test/sitios.test.js` — 5
- `api/test/solicitud-aviso.test.js` — 4
- `api/test/solicitudes.test.js` — 17
- `api/test/viajes.test.js` — 12
- `api/test/visibilidad.test.js` — 19

Lo que ejecuta la integración continua:

```bash
python3 -m unittest discover -s tests -v
git fetch --no-tags --force origin main:refs/remotes/origin/main
python3 herramientas/mapa.py --verificar
python3 scripts/plan_semanal.py --simulacro --fecha 2026-07-26
node --test 'test/*.test.js'
node --test 'test/*.test.js'
```
