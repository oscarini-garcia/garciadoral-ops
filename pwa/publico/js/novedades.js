/**
 * Qué cambió cada versión, en el idioma de quien la usa — el registro detrás
 * de las tarjetas de Ajustes → Novedades.
 *
 * Se escribe a mano al final de cada vuelta, porque no se deriva: el código
 * dice qué es cierto de una versión, no qué notaría quien tiene el teléfono
 * en la mano. La primera entrada describe la versión que se está subiendo, y
 * `pwa/test/novedades.test.js` la sujeta a la de `pwa/package.json` y
 * `pwa/publico/js/version.js` — entre la prueba y la costumbre de subir las
 * tres versiones juntas, «las novedades viajan con cada mergeo» deja de
 * depender de que alguien se acuerde.
 *
 * Pocas líneas por versión, la más nueva primero, en el mismo tono que el
 * resto de la aplicación: qué cambió en la pantalla, no qué módulo se tocó.
 * La pantalla enseña las cuatro últimas; el resto es historial que no cuesta
 * nada conservar. La idea es de `meeting-ops-air`, que lleva su propia
 * versión de esto desde hace más tiempo.
 */
export const NOVEDADES = [
  {
    version: '2.21.2',
    fecha: '2026-12-28',
    titulo: 'Con apellidos si se llaman igual',
    lineas: [
      'Al elegir a alguien, si hay varias personas con el mismo nombre, salen también los apellidos.',
      'En ese buscador ya se puede escribir también el apellido.',
    ],
  },
  {
    version: '2.21.1',
    fecha: '2026-12-26',
    titulo: 'La compra avisa solo si hay algo que ajustar',
    lineas: ['En una comida con invitados, el aviso de actualizar la compra sale solo cuando falta, sobra o cambia algo de la lista.'],
  },
  {
    version: '2.21.0',
    fecha: '2026-12-26',
    titulo: 'Quién viene y quién come cada plato',
    lineas: [
      '«Quién viene» es una sola lista, más corta. Tocar la familia pone o quita a todos.',
      'En «Edades» se ven los años de quien tiene fecha, y se puede corregir si es niño, adolescente o adulto.',
      'Al preparar la compra, cada plato dice cuántos adultos, niños y adolescentes lo comen, y se cambia plato a plato.',
    ],
  },
  {
    version: '2.20.0',
    fecha: '2026-12-26',
    titulo: 'Quién viene, de un toque',
    lineas: [
      'En una comida con invitados, cada familia enseña sus nombres: un toque pone o quita a alguien, y «Todos» a la familia entera.',
      'Las edades se marcan una vez, persona a persona, y valen para todas las comidas.',
      'Quien viene sin estar en Gente se añade como acompañante de su familia.',
    ],
  },
  {
    version: '2.19.0',
    fecha: '2026-12-26',
    titulo: 'La compra cuenta con las edades',
    lineas: [
      'En «Quién viene» se dice cuántos sois niños, adolescentes y adultos, y la compra se ajusta. Las cantidades que escribes en el menú siguen mandando.',
      'El repaso de la compra se ve por plato o por sección.',
    ],
  },
  {
    version: '2.18.5',
    fecha: '2026-12-26',
    titulo: 'Los comensales, en «Quién viene»',
    lineas: ['En una comida con invitados, cuántos sois sale en «Quién viene» y se cambia dentro: con nombre o en «Sin nombre».', 'En una comida con invitados, «Entrante», «Principal» y las demás partes del menú quedan alineadas con su título y con los platos.'],
  },
  {
    version: '2.18.4',
    fecha: '2026-12-26',
    titulo: 'El botón de la compra, más discreto',
    lineas: ['En una comida con invitados, «Hacer la compra» y «Actualizar la compra» son un botón pequeño, como en la cesta.'],
  },
  {
    version: '2.18.3',
    fecha: '2026-12-26',
    titulo: 'La compra entiende las piezas',
    lineas: [
      'Si el menú dice «2 piernas» o «3 de unos 2,5 kg», la compra pide esas piezas y ajusta el resto de la receta.',
      'Las recetas escritas se compran con sus propias cantidades, sin que la IA las recalcule.',
    ],
  },
  {
    version: '2.18.2',
    fecha: '2026-12-26',
    titulo: 'Un enlace para todos',
    lineas: [
      '«Página para invitados» tiene un enlace «Para todos», para enviarlo a un grupo.',
      'Los de cada invitado siguen debajo.',
    ],
  },
  {
    version: '2.18.1',
    fecha: '2026-12-26',
    titulo: 'La página para invitados, más clara',
    lineas: [
      'Lo que trae cada invitado está en su propio botón, «Qué traes».',
      'En «Quién viene» se lee la familia de cada uno.',
    ],
  },
  {
    version: '2.18.0',
    fecha: '2026-12-26',
    titulo: 'Un evento, en un enlace',
    lineas: [
      'En un evento, «Página para invitados» da a cada invitado un enlace para verlo desde su móvil, sin la aplicación.',
      'Ve cuándo es, dónde, quién viene, el menú con lo que trae él, las cantidades y las recetas. Solo puede mirar.',
      'Enseña siempre lo último y se cierra sola al día siguiente. También puedes quitarla antes.',
    ],
  },
  {
    version: '2.17.0',
    fecha: '2026-12-26',
    titulo: 'Hacer la compra de una comida',
    lineas: [
      '«Hacer la compra» está en la cesta y arriba en cada comida con invitados.',
      'Eliges qué platos compráis y para cuántos. Lo que traéis los de casa ya cuenta.',
      'Si el menú dice «4 kg», la compra pide 4 kg. Y si cambian el menú o los comensales, avisa.',
    ],
  },
  {
    version: '2.16.1',
    fecha: '2026-12-26',
    titulo: 'Sitio para escribir',
    lineas: [
      'Con el teclado abierto se esconde la barra de abajo y la cabecera se queda en su sitio.',
      'Al afinar una receta se ve que la IA está pensando, y si solo le preguntas algo contesta antes.',
    ],
  },
  {
    version: '2.16.0',
    fecha: '2026-12-26',
    titulo: 'La receta, en texto',
    lineas: [
      'La receta se lee como un texto, sin recuadros. Toca cualquier línea y la corriges ahí mismo.',
      'Le hablas en la misma pantalla. Lo que cambia sale en otro color, y lo que quita, tachado.',
      'Si cambias de aplicación mientras la IA escribe, ya no se corta: al volver, ahí está.',
    ],
  },
  {
    version: '2.15.2',
    fecha: '2026-12-26',
    titulo: 'Quién viene, sin repetir',
    lineas: [
      'Al elegir quién viene a una comida, cada persona sale una sola vez, aunque esté en varias familias.',
      'Marcar una familia sigue eligiendo a toda su gente.',
    ],
  },
  {
    version: '2.15.1',
    fecha: '2026-12-26',
    titulo: 'Tu nombre, arriba',
    lineas: [
      'Arriba a la izquierda sale tu nombre en lugar de la inicial. Sigue abriendo Ajustes.',
    ],
  },
  {
    version: '2.15.0',
    fecha: '2026-12-26',
    titulo: 'Afinar una receta, hablando',
    lineas: [
      'Abajo de cada receta hay una barra: dile qué cambiarías y la ves cambiar. Puedes pedir varias cosas seguidas, y si duda, pregunta.',
      'Cada cambio tiene su icono para deshacerlo.',
      '«Para cuántos» lleva − y +, y ajusta todas las cantidades al momento, también sin conexión.',
      'Las recetas dicen cuándo se hacen: «Hornear la víspera, regenerar el mismo día».',
      'Si la abres desde un plato, arriba ves lo que dirá el menú, y se guarda con la receta.',
    ],
  },
  {
    version: '2.14.1',
    fecha: '2026-12-26',
    titulo: 'Quién lo trae, sin repetir',
    lineas: [
      'Al elegir quién trae un plato, cada persona sale una sola vez, aunque esté en varias familias.',
      'Todas las familias se siguen pudiendo elegir enteras.',
    ],
  },
  {
    version: '2.14.0',
    fecha: '2026-12-26',
    titulo: 'Celebraciones, en la barra de abajo',
    soloCuaderno: true,
    lineas: [
      'Las comidas con invitados que vienen y las que ya pasaron, en un solo listado. Se añade desde ahí, también una de hace años.',
      'Cuando una pasa, «¿Cómo fue?» sale en el listado y en la propia comida: plato a plato, con un comentario si quieres.',
      'Los comentarios no tienen que ser de un plato, y un texto pegado o dictado se reparte en notas como antes.',
      'Las notas largas de una comida ya no ocupan su pantalla: están al editarla.',
    ],
  },
  {
    version: '2.13.0',
    fecha: '2026-12-26',
    titulo: 'La IA, siempre al día',
    lineas: [
      'Ya no hay que elegir modelo: cada cosa usa el que le conviene, y siempre el último.',
      'Una vez al mes se comprueba si ha salido uno nuevo y se cambia solo, después de ver que contesta.',
      'Quien administra ve cuáles son en Ajustes, y puede buscar nuevos en el momento.',
    ],
  },
  {
    version: '2.12.0',
    fecha: '2026-12-26',
    titulo: 'Más cosas sin conexión',
    lineas: [
      'Las fotos y los PDF se pueden adjuntar sin cobertura: se ven en el acto, con el borde discontinuo, y suben solos después.',
      'Las miniaturas y las fotos que ya has abierto se ven también sin red.',
      'Sin conexión, las cenas se proponen del recetario y compartir va tal cual, sin esperar a la IA.',
      'Ajustes dice cuántos cambios quedan por subir, y cerrar la sesión avisa si se fuera a perder alguno.',
      'La aplicación abre antes con mala cobertura.',
    ],
  },
  {
    version: '2.11.0',
    fecha: '2026-12-26',
    titulo: 'Cambiar una receta con IA',
    lineas: [
      'Con la receta ya escrita, di qué cambiarías: «sin nata», «a la plancha». Se corrigen a la vez los ingredientes, los pasos, los minutos y lo demás.',
      'Lo cambiado sale señalado, y «Deshacer» deja la de antes.',
      'Al cambiar «Para cuántos», ofrece ajustar las cantidades.',
      'Los ingredientes, los pasos y la nota de una receta se ven enteros al editarla: el cuadro crece con el texto.',
    ],
  },
  {
    version: '2.10.0',
    fecha: '2026-12-26',
    titulo: 'La receta, desde el plato',
    lineas: [
      'Un plato del menú sin receta enseña ahora la fila «Receta · Añadir».',
      'Se escribe a mano, se pide a la IA o se elige una del recetario, y queda enlazada al plato.',
      '«Cómo la quieres» orienta a la IA: «sin queso», «al horno». Con la receta ya escrita, sirve para pedirle un cambio.',
      'Cada receta dice para cuántos son sus cantidades.',
    ],
  },
  {
    version: '2.9.0',
    fecha: '2026-12-26',
    titulo: 'Sin «Guardar»',
    lineas: [
      'Al corregir algo ya no hay que tocar «Guardar»: se guarda solo al volver o al cambiar de sección.',
      'Si falta algo, como el nombre, lo dice y te quedas donde estabas.',
      'Al crear algo nuevo sigue estando «Crear» o «Añadir», para que nada nazca a medias.',
      '«Lo trae» dice ahora que puede ser más de una persona.',
      'Apuntar y corregir una mejora en Ajustes vuelve a funcionar.',
    ],
  },
  {
    version: '2.8.0',
    fecha: '2026-12-25',
    titulo: 'Todo se abre hacia la derecha',
    lineas: [
      'Lo que se rellena ya no sale de abajo: entra por la derecha, y se vuelve con «‹ Volver» o arrastrando desde el borde.',
      'Si vuelves con algo cambiado y sin guardar, lo pregunta antes.',
      '«Lo trae» se elige entre la gente: una persona, varias, una familia o la casa donde se come, con los tres últimos arriba.',
      'Un plato, una nota o un artículo se abren sobre su lista, que sigue donde estaba al volver.',
    ],
  },
  {
    version: '2.7.0',
    fecha: '2026-12-25',
    titulo: 'Quién viene y cuánto hay de cada plato',
    lineas: [
      'En una comida con invitados, «Quién viene» se elige por familias o de uno en uno, y cuenta los comensales.',
      'En una comida con invitados, cada plato lleva su cantidad y su nota.',
      'La receta de un plato se abre desde el propio plato, y el menú, desde la compra de la comida.',
      'Claude puede escribir recetas enteras en el recetario, con sus cantidades.',
    ],
  },
  {
    version: '2.6.0',
    fecha: '2026-12-25',
    titulo: 'Archivar un sitio',
    lineas: [
      'Un sitio se puede archivar: sale de la lista y conserva sus apuntes.',
      'Los archivados están al final de Sitios, y se devuelven a la lista cuando quieras.',
      'Borrar un sitio, un apunte o algo de Llevar pregunta antes.',
    ],
  },
  {
    version: '2.5.0',
    fecha: '2026-12-25',
    titulo: 'Quitar a alguien de Gente',
    lineas: [
      'Al quitar una familia puedes quitar también a su gente.',
      'Y a una persona suelta, desde «Editar» en su ficha.',
      'No se quita a quien está en otra familia o tiene algo apuntado.',
    ],
  },
  {
    version: '2.4.3',
    fecha: '2026-12-25',
    titulo: 'Los apellidos, en su sitio',
    lineas: [
      'Todas las familias se escriben con guion, como «Pérez-Soler».',
      'A quien no tenía apellidos se le ha puesto el que le toca por su familia.',
    ],
  },
  {
    version: '2.4.2',
    fecha: '2026-12-25',
    titulo: 'De una persona a su familia',
    lineas: [
      'Tocar en una ficha la familia desde la que has llegado ya no deja la pantalla en blanco: vuelve a ella.',
    ],
  },
  {
    version: '2.4.1',
    fecha: '2026-12-25',
    titulo: 'Subir sin quedarse a medias',
    lineas: [
      '«Comprobar ahora» espera a que termine la subida, y dice cuántos cambios quedan.',
      'Si la subida se corta, se reintenta sola.',
      'Tocar dos veces seguidas ya no amplía la pantalla.',
    ],
  },
  {
    version: '2.4.0',
    fecha: '2026-12-25',
    titulo: 'Gente, por familias',
    lineas: [
      'En Gente puedes elegir entre «Personas» y «Familias». Cada familia tiene su pantalla, con qué es cada uno y cuándo cumple.',
      'Una persona puede estar en varias familias, y su ficha dice en cuáles.',
      'Quien administra las crea desde el «+», o pega una lista y la revisa antes de guardar.',
    ],
  },
  {
    version: '2.3.0',
    fecha: '2026-12-25',
    titulo: 'La IA pregunta lo que no entiende',
    soloCuaderno: true,
    lineas: [
      'Al repartir un texto del cuaderno, lo que no queda claro sale en «Por aclarar» con su pregunta.',
      'Tocas la respuesta que vale, la escribes tú o dejas la nota como estaba.',
    ],
  },
  {
    version: '2.2.0',
    fecha: '2026-12-25',
    titulo: 'Un cuaderno para las celebraciones',
    // Solo se le enseña a quien tiene el cuaderno (`novedadesDe` en `app.js`).
    soloCuaderno: true,
    lineas: [
      'Junto a la cesta hay un cuaderno que solo ve quien administra la casa: qué repetir, cambiar, quitar y organizar, año a año.',
      'Pega o dicta un texto y se reparte en notas; las revisas antes de guardar y tu texto se conserva.',
      'Al añadir un plato a un menú, o al abrir una ocasión, sale lo que se dijo otros años.',
    ],
  },
  {
    version: '2.1.0',
    fecha: '2026-12-24',
    titulo: 'Una aplicación más nativa',
    lineas: [
      'Lo que se toca se abre en una pantalla que entra por la derecha. Se vuelve con «Volver» o arrastrando desde el borde izquierdo.',
      'El «+» está arriba a la derecha en todas las pestañas, y ofrece lo que se crea en cada una.',
      'La semana cabe entera sin desplazarse, y los formularios son filas cortas con «Cancelar» y «Guardar» arriba.',
      'Ajustes se abre tocando tu inicial, arriba a la izquierda. El número dice cuánto te espera.',
    ],
  },
  {
    version: '2.0.0',
    fecha: '2026-12-23',
    titulo: 'Añadir una comida con invitados, a la vista',
    lineas: [
      'El «+» de la agenda ofrece «Comida o cena con invitados», y la cesta también, en «Con invitados».',
      'Al crearla se abre su hoja, con el menú listo para rellenar.',
      '«Con invitados» enseña todas las comidas que vienen, también las que aún no tienen compra.',
    ],
  },
  {
    version: '1.102.0',
    fecha: '2026-12-23',
    titulo: 'La compra y las comidas con invitados',
    lineas: [
      'La cesta de la cabecera abre la compra: «General», lo de casa, y «Con invitados», la de cada comida que viene. Funciona también sin cobertura.',
      'Hay un tipo de evento nuevo, «Comida o cena», con comensales y menú. «Repasar los ingredientes» prepara su compra y la enseña antes de añadirla.',
      'Los platos repasados se guardan en el recetario marcados «para invitados», y no se proponen para las cenas de diario.',
      'Claude puede consultar la compra, añadir varias cosas de una vez, marcarlas por su nombre y llevar el menú.',
    ],
  },
  {
    version: '1.101.1',
    fecha: '2026-11-02',
    titulo: 'Fotos al apuntar una idea',
    lineas: [
      'Al apuntar una idea ya se pueden hacer o elegir fotos; se suben solas al pulsar «Crear».',
    ],
  },
  {
    version: '1.101.0',
    fecha: '2026-10-24',
    titulo: 'Fotos en ideas y regalos',
    lineas: [
      'Una idea o un regalo admite fotos y PDF: «Hacer foto» abre la cámara y «Adjuntar» elige del carrete o de archivos.',
      'Las fotos se ven en miniatura en la hoja; al tocarlas se abren grandes, y quien las puso puede quitarlas.',
      'Siguen la misma regla que la idea: quien no ve la idea no ve sus fotos.',
    ],
  },
  {
    version: '1.100.1',
    fecha: '2026-10-18',
    titulo: 'Un vuelo, una línea',
    lineas: [
      'Un vuelo que despega y aterriza el mismo día sale una sola vez, con la hora de llegada detrás: «llega 07:58».',
      'El que llega al día siguiente sigue saliendo dos veces, 🛫 en su día y 🛬 en el otro.',
      'Los avisos al despegar y al aterrizar suenan igual que antes.',
    ],
  },
  {
    version: '1.100.0',
    fecha: '2026-10-18',
    titulo: 'Para mí y para otros',
    lineas: [
      'Regalos tiene tres apartados: «Para mí», con lo que pides; «Para otros», con las ideas para regalar; y Ocasiones.',
      'Cada apartado dice arriba quién ve lo que hay en él, y el «+» es la primera fila de la lista.',
      'Al apuntar una idea eliges quién la ve entre los de casa. Quien la recibe no la ve nunca.',
      'El apartado Regalos se ha ido: a un regalo se llega desde su ocasión, y la ocasión que pasó con algo sin comprar lo avisa.',
    ],
  },
  {
    version: '1.99.0',
    fecha: '2026-10-11',
    titulo: 'Festivos',
    lineas: [
      'La agenda marca los festivos de Barcelona: el día sale tintado y con su nombre, también en el mes.',
      'En Capas › Festivos se ve dónde, los próximos, y se añaden los que no vienen en el calendario, como los de libre disposición del cole.',
      'Las recurrentes no tienen ese día: sale tachada, y «Sí hay» la devuelve. En la recurrente se puede decir que en festivos sí hay.',
      'Un festivo de una sola persona solo deja sin día a lo que es suyo.',
    ],
  },
  {
    version: '1.98.0',
    fecha: '2026-10-11',
    titulo: 'Desde Claude, también cambiar y borrar',
    lineas: [
      'Desde Claude ya se cambia y se borra lo apuntado: «el médico de Lío pásalo a las cinco».',
      'Se marca lo que ya está en la maleta, una mejora hecha o que se ha sacado a Lío, y se comenta.',
      '«Esta semana no hay hípica el jueves» quita solo ese día; borrar la serie entera lo pregunta antes.',
      'Lo que tu cuenta no ve no se puede tocar desde Claude, ni sabiendo cómo se llama.',
    ],
  },
  {
    version: '1.97.0',
    fecha: '2026-10-11',
    titulo: 'La agenda, también desde Claude',
    lineas: [
      'En Ajustes › Claude cada uno crea su enlace y lo pega en Claude como conector.',
      'Desde una conversación se consulta la agenda y se apunta: «el miércoles que viene, médico de Lío».',
      'También ideas de regalo, cosas para llevar a un sitio, la cena de una noche y mejoras de la aplicación.',
      'Claude ve lo mismo que quien creó el enlace y nada más; hacer otro o quitarlo lo anula en el acto.',
    ],
  },
  {
    version: '1.96.0',
    fecha: '2026-10-05',
    titulo: 'Días que no hay, «por su cuenta» y la receta',
    lineas: [
      '«No hay … este día» pregunta antes, y el día queda tachado en la agenda: tocándolo, «Sí hay» lo devuelve.',
      'Si lleva y recoge la misma persona se dice una vez, y se puede apuntar que va o vuelve por su cuenta.',
      'En la cena, «Cómo se hace» escribe los ingredientes y los pasos, y se quedan guardados en la receta.',
      'Lo que se guarda mientras se sincroniza ya no desaparece de la pantalla hasta refrescar.',
    ],
  },
  {
    version: '1.95.0',
    fecha: '2026-10-05',
    titulo: 'El día de una recurrente, más sencillo',
    lineas: [
      'La hoja de un día de una recurrente dice quién va junto a la fecha y quién lleva y recoge en una línea.',
      '«Cambiar» abre aparte quién lleva y quién recoge; «otro» se escribe en una línea, sin caja ni «Vale».',
    ],
  },
  {
    version: '1.94.0',
    fecha: '2026-10-04',
    titulo: 'El día, más fácil de leer y de rellenar',
    lineas: [
      'La fecha del día se ve siempre arriba, y un icono de calendario junto al selector lleva a cualquier día.',
      'Las monedas de Lío en «Día» llevan el nombre entero, no solo las iniciales.',
      'Dos toques en una hora del día abren el formulario con ese día y esa hora.',
    ],
  },
  {
    version: '1.93.0',
    fecha: '2026-10-04',
    titulo: 'El día arriba, con sus flechas',
    lineas: [
      'En «Día», el título es la fecha, con flechas a los lados para ir al día anterior o al siguiente.',
      'El botón de compartir está siempre, también en un día sin nada.',
      'Arrastrar funciona como en la semana: a los lados y, si el día cabe en la pantalla, arriba y abajo.',
      'Se retira la versión del pie del día; sigue en Ajustes.',
    ],
  },
  {
    version: '1.92.0',
    fecha: '2026-10-04',
    titulo: 'El día, en orden',
    lineas: [
      'En «Día», arriba Lío —con su nombre a la izquierda— y justo después la cena; luego el día y, al final, la frase del día y la de Lío.',
      'Ya no aparece «null» encima de Lío al mirar otro día.',
      'Los mandos de la agenda caben en una sola fila.',
    ],
  },
  {
    version: '1.91.0',
    fecha: '2026-10-04',
    titulo: 'Hoy pasa a la agenda como «Día»',
    lineas: [
      'La barra pierde «Hoy»: lo que había ahí es ahora la vista «Día» de la Agenda, la primera, y la aplicación abre en ella.',
      'En «Día» se puede pasar al día siguiente o al anterior deslizando, como en la semana.',
      'Un día sin nada con hora ya no dibuja las horas vacías: una línea basta.',
    ],
  },
  {
    version: '1.90.0',
    fecha: '2026-10-04',
    titulo: 'Hoy, como una línea del tiempo',
    lineas: [
      'Hoy enseña el día hora a hora, con lo pasado atenuado y una raya a la hora de ahora.',
      'Lío va en las monedas de la agenda; se marca tocándolas. Lo de ayer sin marcar sale detrás, con «Ayer».',
      'Se quedan la frase del día, la voz de Lío y «Esta noche».',
    ],
  },
  {
    version: '1.89.0',
    fecha: '2026-10-04',
    titulo: 'Agenda: semana y mes',
    lineas: [
      'Se retira la vista de lista: la semana ya enseña cada día entero.',
      'Una semana entre dos meses se titula abreviada, en una línea: «Sep – Oct 2026».',
      'El botón de capas lleva su nombre, «Capas».',
    ],
  },
  {
    version: '1.88.0',
    fecha: '2026-10-04',
    titulo: 'Avisos al despegar y al aterrizar',
    lineas: [
      'Cada vuelo de la agenda suena al despegar y al aterrizar, a su hora y con el nombre de quien vuela.',
      'Viene encendido en todos los teléfonos; se apaga en Ajustes › Avisos.',
    ],
  },
  {
    version: '1.87.0',
    fecha: '2026-10-04',
    titulo: 'El vuelo, al despegar y al aterrizar',
    lineas: [
      'Cada vuelo sale dos veces en la agenda: 🛫 a la hora de salida y 🛬 a la de llegada, cada uno en su día.',
    ],
  },
  {
    version: '1.86.0',
    fecha: '2026-10-04',
    titulo: 'Recurrente también en el WhatsApp',
    lineas: [
      'Las actividades recurrentes tienen tipo propio, «Recurrente» 🔁, en vez de «Entreno».',
      'El WhatsApp de los domingos y la redacción con IA ya no las cuentan como entrenos.',
      'Donde aún decía «Extraescolares» o «actividad», ahora dice «Recurrente», con su icono 🔁.',
    ],
  },
  {
    version: '1.85.0',
    fecha: '2026-10-04',
    titulo: 'Recurrentes',
    lineas: [
      'Las extraescolares pasan a llamarse Recurrentes, y su hoja dice «Recurrente» en vez de «Entreno».',
      'Una actividad puede ser de varias personas.',
      'En la semana, entre paréntesis quién va, y detrás quién lleva y quién recoge: «Academia (Falu, Amaya) ↑Yle ↓An».',
    ],
  },
  {
    version: '1.84.0',
    fecha: '2026-10-04',
    titulo: 'Los vuelos, una vez y con despegue y aterrizaje',
    lineas: [
      'Un vuelo ya no sale dos veces en la agenda.',
      'El vuelo de ida lleva 🛫 y el de vuelta 🛬.',
    ],
  },
  {
    version: '1.83.0',
    fecha: '2026-10-04',
    titulo: 'La semana, sin verde y deslizando otra vez',
    lineas: [
      'Deslizar a los lados vuelve a cambiar de semana.',
      'Los días con algo ya no llevan fondo verde en la semana.',
      'La hora de un vuelo cae en la misma columna que las demás.',
    ],
  },
  {
    version: '1.82.0',
    fecha: '2026-10-04',
    titulo: 'La semana se lee mejor',
    lineas: [
      'Los turnos de Lío van bajo el número del día, y los eventos llegan hasta el borde de la tarjeta.',
      'Un título que no cabe en una línea pasa a la segunda, en vez de cortarse.',
      'Tocar «Agenda» estando en ella vuelve a hoy y lleva la vista hasta el día de hoy.',
    ],
  },
  {
    version: '1.81.0',
    fecha: '2026-10-04',
    titulo: 'La semana, como el mes',
    lineas: [
      'Lío ya no ocupa dos renglones por día: van dos monedas a la derecha, con el sol o la luna y las iniciales; al tocarlas se abre el turno.',
      'Los días con algo apuntado llevan el fondo verde suave, como en el mes; hoy se marca con un borde.',
      'La semana también se cambia deslizando hacia arriba (siguiente) o hacia abajo (anterior), cuando cabe entera en la pantalla.',
    ],
  },
  {
    version: '1.80.0',
    fecha: '2026-10-04',
    titulo: 'El mes dice qué días tienen algo',
    lineas: [
      'En el mes, los días con algo apuntado llevan un fondo verde suave; Lío no cuenta.',
      'Los turnos de Lío ya no son tarjetas en el detalle del día: van junto a la fecha, con el sol o la luna y las iniciales de quien lo tiene.',
      'El borde dice cómo va: verde si salió, en rojo si no salió. Al tocarlos se abre el turno.',
    ],
  },
  {
    version: '1.79.0',
    fecha: '2026-10-04',
    titulo: 'El mes, más compacto',
    lineas: [
      'El mes ya no lleva el punto bajo los días con algo, y solo enseña las semanas que tocan el mes: cabe más detalle debajo.',
      'Desaparece el botón «Hoy»: tocar «Agenda» estando ya en ella vuelve a hoy.',
      'En la parrilla del mes también se cambia de mes deslizando hacia arriba (siguiente) o hacia abajo (anterior).',
    ],
  },
  {
    version: '1.78.0',
    fecha: '2026-09-26',
    titulo: 'Los regalos de los mayores, solo para los mayores',
    lineas: [
      'Las ideas y regalos que apuntan Ana u Óscar ya no los ven las niñas, salvo que se marque «También las niñas».',
      'Los deseos siguen a la vista de todos.',
      'En la hoja de un día, «+ Añadir a este día» nace en ese día; el «+» de la barra también usa el último día abierto.',
      'Un evento de hoy propone la siguiente hora en punto, y la hora va arriba, junto al día.',
      'Evento, idea y persona enseñan lo esencial y dejan el resto en «Más»; Crear y Guardar se quedan al pie.',
    ],
  },
  {
    version: '1.77.0',
    fecha: '2026-09-25',
    titulo: 'Cenas: la semana arriba y una fila por noche',
    lineas: [
      'La semana va arriba en una tira de siete días, con un punto en las noches que tienen cena; debajo, solo de hoy en adelante.',
      'Rellenar la semana es una fila por noche: flechas para ver otras, un destello para pedir más para esa noche y solo se apunta lo marcado.',
      'Lo que ya hay apuntado una noche es la primera alternativa, para quedarse con ello.',
      '«De las de siempre» propone sin IA lo que gustó y hace tiempo que no se cena.',
      'Si la IA contesta con una frase en vez de platos, ya no se apunta como cena.',
    ],
  },
  {
    version: '1.76.0',
    fecha: '2026-09-25',
    titulo: 'Cenas, la sexta pestaña',
    lineas: [
      'Una pestaña nueva, Cenas: la semana de cenas, con lo de las niñas aparte cuando cenan otra cosa.',
      'La IA propone cinco cenas para una noche, o rellena la semana entera, con la dieta de casa y lo que hay en la nevera si se lo dices.',
      'En Hoy, «Esta noche» con lo que toca y un botón para cambiarlo; y al día siguiente, si repetiríais lo de ayer.',
      'El recetario se llena solo con lo que se elige, y recuerda lo que gustó y lo que no.',
    ],
  },
  {
    version: '1.75.0',
    fecha: '2026-09-07',
    titulo: 'La hora en todas las líneas, y lo demás entre paréntesis',
    lineas: [
      'Las actividades llevan su hora a la derecha como cualquier línea; quién lleva y quién recoge va entre paréntesis tras el nombre: «Hípica Falu (↑An ↓Abu)».',
      'Un vuelo dice de quién es entre paréntesis: «Madrid (Óscar)». En la semana y en Hoy.',
    ],
  },
  {
    version: '1.74.0',
    fecha: '2026-09-07',
    titulo: 'Cada día en su tarjeta, y la IA cuenta el día entero',
    lineas: [
      'En la semana, cada día es una tarjeta con aire entre una y otra; hoy conserva su tinte.',
      'Al redactar un día con la IA entra todo lo que pasa: Lío, quién lleva y recoge, quién va a la escapada, los santos y quién está fuera.',
      'Y cuenta en futuro lo que está por venir, en presente lo de hoy.',
      'Cada persona puede tener un apodo en su ficha —Mariona es Falu—, que es lo que sale en las dos letras de la semana, en Lío y en lo que redacta la IA.',
    ],
  },
  {
    version: '1.73.0',
    fecha: '2026-09-07',
    titulo: 'Las horas de la actividad, alineadas; y Lío con su hora',
    lineas: [
      'En la actividad, abrir un reloj ya no descoloca la fila: el día, el guion y el otro campo se quedan arriba, y un reloj abierto cierra los demás.',
      'En la semana, las líneas de Lío llevan su hora como cualquier otra: 08:00 la mañana y 21:00 la noche.',
    ],
  },
  {
    version: '1.72.0',
    fecha: '2026-09-07',
    titulo: 'Ocho cosas de la agenda',
    lineas: [
      'Sin red, la aplicación abre con lo último guardado en vez de quedarse en negro; si algo se atasca, a los dos segundos se enseña igual.',
      'Una actividad puede ir varios días y cada día a su hora, y en quién lleva y recoge cabe «otro»: la abuela, el autobús, con su nombre.',
      'La hora se elige en un reloj propio, de hora en hora y de cuarto en cuarto; las dos fechas que quedaban del sistema van ya en el calendario propio.',
      'En la semana, Lío es la primera y la última línea del día, la mañana a las 8 y la noche a las 21; y se ven todas las cosas de cada día.',
      'La barra del margen solo marca lo que dura más de un día. Y en la gente que espera se puede vincular a quien ya tiene cuenta, que solo puede ser de casa.',
    ],
  },
  {
    version: '1.71.0',
    fecha: '2026-09-06',
    titulo: 'Quién lleva un día suelto se acuerda, y el aviso previo llega del servidor',
    lineas: [
      'En el día de una actividad, cogerlo tú se escribe en el acto; pedirle a otro que lleve o recoja le llega como petición, con Acepto y No puedo.',
      'Con los avisos del teléfono puestos, «Mañana: …» lo manda el servidor cada mañana con la antelación de cada plugin, sin que haga falta abrir la aplicación.',
      'Lío tiene en cuenta quién está fuera también en su frase y en los avisos de turno.',
    ],
  },
  {
    version: '1.70.0',
    fecha: '2026-09-06',
    titulo: 'La agenda se compone de plugins, y cada uno tiene su hoja',
    lineas: [
      'En la Agenda, un botón junto al periodo abre «Qué hay en la agenda»: Lío, Viajes, Cumpleaños y santos, Puntuales, Extraescolares y Fin de semana.',
      'Cada uno con su interruptor, hasta qué círculo llega y con cuánto aviso; Lío estrena dos filas de atajo, «L a V» y «S y D».',
      'El «+» pregunta qué es: un evento, una actividad con sus días y quién lleva y recoge, o una escapada con su sitio, quién va y si Lío viene.',
      'Las fechas se eligen en un calendario propio, no en la rueda del sistema.',
      'El santo sale de la ficha como el cumpleaños, con un botón que lo busca; y en la ficha se apunta quién está fuera, y sus turnos de Lío pasan a quien cubra.',
      'Los vuelos de Flighty los pega cada uno con su enlace; ida y vuelta se leen como un viaje y los días de en medio dicen «Óscar fuera».',
    ],
  },
  {
    version: '1.69.0',
    fecha: '2026-09-06',
    titulo: 'Arreglo: al caducar la sesión, la aplicación se quedaba atascada',
    lineas: [
      'Si la sesión caducaba con una hoja abierta, la hoja se quedaba encima tapando la pantalla de «vuelve a entrar».',
      'Y el aviso decía «sesion-caducada» en vez de explicarlo con palabras.',
    ],
  },
  {
    version: '1.68.0',
    fecha: '2026-08-14',
    titulo: 'Ajustes vuelve a la esquina de arriba',
    lineas: [
      'El botón de Ajustes deja la barra de abajo y vuelve a la cabecera, arriba a la derecha, que es donde se busca.',
      'La barra se queda con las cinco secciones y nada más.',
    ],
  },
  {
    version: '1.67.0',
    fecha: '2026-08-14',
    titulo: 'Arreglo: campos rellenados por Safari, en modo claro',
    lineas: [
      'El nombre de la pantalla de espera, y cualquier otro campo que Safari ofrezca rellenar solo, ya no se queda sin letras visibles con el tema claro puesto.',
    ],
  },
  {
    version: '1.66.0',
    fecha: '2026-08-14',
    titulo: 'Añadir en Sitios, alineado bajo el rótulo',
    lineas: [
      'La casilla de «Añadir a...» pasa a estar debajo de la barra de la sección, alineada con el texto de la lista de debajo.',
    ],
  },
  {
    version: '1.65.0',
    fecha: '2026-08-14',
    titulo: 'Añadir en Sitios ya no queda al final',
    lineas: [
      'La casilla de «Añadir a...» de cada grupo pasa a estar arriba, justo debajo del rótulo, en vez de después de toda la lista.',
    ],
  },
  {
    version: '1.64.0',
    fecha: '2026-08-14',
    titulo: 'Marcar algo en Sitios ya se ve en el momento',
    lineas: [
      'Tocar «hecho» o añadir algo a una lista ya no vuelve al principio de la pantalla: el cambio se ve donde se ha tocado.',
    ],
  },
  {
    version: '1.63.0',
    fecha: '2026-08-14',
    titulo: 'Ajustes cuenta qué ha cambiado',
    lineas: [
      'Un apartado nuevo, «Novedades», con lo último que ha cambiado en la aplicación, en tarjetas que se pasan deslizando.',
      'Empieza plegado, justo debajo de Sincronización: primero se mira qué versión hay, y solo a veces qué trajo.',
    ],
  },
  {
    version: '1.62.0',
    fecha: '2026-08-14',
    titulo: 'Dar acceso ya no se limita a los cuatro de casa',
    lineas: [
      'Al aprobar a quien espera, ahora se puede vincular con cualquiera del registro, no solo con Familia.',
      'Quien ya tiene cuenta se sigue viendo, apagado y con el motivo escrito.',
    ],
  },
  {
    version: '1.61.0',
    fecha: '2026-08-14',
    titulo: 'Gente ya no se agrupa por ramas',
    lineas: [
      'Se quita el campo de familia del formulario, la hoja de ordenar y los separadores de la tabla.',
      'Nada se borra: lo que cada uno ya tuviera escrito se queda donde estaba.',
    ],
  },
  {
    version: '1.60.0',
    fecha: '2026-08-09',
    titulo: 'Las secciones de un sitio pesan menos',
    lineas: [
      'Cada clase de un sitio —Llevar, Hacer, Ir, Saber— tiene ahora una cabecera compacta con su propio color.',
      'Menos rayas dentro y más aire entre una sección y la siguiente.',
    ],
  },
  {
    version: '1.59.0',
    fecha: '2026-08-09',
    titulo: 'Los grupos de un sitio se pliegan y lo recuerdan',
    lineas: [
      'Cada clase se puede plegar, con el total en el rótulo, y la aplicación recuerda cómo se dejó.',
      'La lista de Llevar se corrige tocando el texto, sin borrar y volver a escribir.',
    ],
  },
  {
    version: '1.58.0',
    fecha: '2026-08-09',
    titulo: 'Añadir a un sitio, de un tirón',
    lineas: [
      'Escribir y pulsar Intro varias veces seguidas ya no espera ni pierde una letra por el camino.',
    ],
  },
];
