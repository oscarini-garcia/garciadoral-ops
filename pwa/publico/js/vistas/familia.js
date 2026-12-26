/**
 * Gente: el registro de personas y la ficha de cada una.
 *
 * La ficha es la pantalla de detalle más valiosa del producto: reúne el
 * histórico derivado, los atributos acumulados y lo que se le puede regalar en
 * el lugar donde se consultan de verdad, que es cuando alguien se pregunta qué
 * regalar a esa persona concreta (specs/ux.md §7 y §11).
 */

import {
  el, vaciar, abrirHoja, cerrarHoja, campo, entrada, seleccion, avatar, avisar, botonIcono, icono,
  selectorDeFecha, masOpciones,
} from '../ui.js';
import { abrirFormulario, abrirPantalla, cerrarFormulario } from '../pantallas.js';
import { compartir, toque } from '../native.js';
import { buscarSanto, guardar, retirar } from '../sincronizacion.js';
import { bloqueDeSolicitudes } from '../bandeja.js';
import {
  CIRCULOS, GENEROS, PARENTESCOS, PARENTESCO_OTRO, TAMANO_FAMILIA, estaActivo, formatearImporte,
  nombreCompleto, nuevoId, redaccionDisponible,
} from '../modelo.js';
import {
  MESES_LARGOS, aniosQueCumple, diasHastaElCumple, formatearFechaLarga, hoy, iso, parsearMomento,
  proximoAniversario, sumarDias,
} from '../semana.js';
import { genteDeCasa } from '../lio.js';
import {
  abrirDetalleIdea, abrirDetalleRegalo, abrirFormularioIdea, marcaDeSeleccionada,
} from './regalos.js';
import {
  abrirFormularioFamilia, abrirPegarLista, bloqueDeFamilias, familiasQueEncajan, listaDeFamilias,
} from './familias.js';
import { familiasDePersona, porQueNoSeQuita } from '../familias.js';

/** Cuál de los dos círculos abiertos se está mirando. Se conserva entre
 *  repintados para que guardar una ficha no devuelva a nadie a la otra. */
let pestana = 'extendida';
let consulta = '';
/** Si se mira la gente una a una o por familias (specs/familias.md §3). */
let modo = 'personas';
/** Por qué columna se ordena la lista de personas: 'cumple' o 'nombre'. */
let orden = 'cumple';

/**
 * Cómo volver a pintar el cuerpo sin rehacer la pantalla.
 *
 * Lo necesita la cabecera que ordena, que vive dentro de la tabla y no alcanza
 * ni al `cuerpo` ni al `ctx`. El conmutador de círculos hace lo mismo con la
 * pareja que sí tiene a mano; esto es esa pareja, guardada.
 */
let repintar = () => {};

export function reiniciarFamilia() {
  pestana = 'extendida';
  consulta = '';
  modo = 'personas';
}

const normalizar = (texto) =>
  String(texto || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

/** Busca por nombre, apellidos y parentesco: «abuel» tiene que dar con los dos
 *  abuelos aunque ninguno se llame así. */
function encaja(persona, texto) {
  const aguja = normalizar(texto).trim();
  if (!aguja) return true;
  return [persona.nombre, persona.apellidos, persona.parentesco]
    .some((parte) => normalizar(parte).includes(aguja));
}

/**
 * La pantalla de personas: el hogar arriba, siempre, y los otros dos círculos
 * por turnos debajo (specs/ux.md §7.1).
 *
 * El buscador no vive dentro de una pestaña sino encima de todo, y cuando algo
 * se escribe la pantalla deja de estar dividida: busca en los tres círculos a la
 * vez y enseña un único resultado. Es lo que evita el defecto del conmutador
 * —tener que acertar la pestaña antes de buscar— sin el truco de saltar de
 * pestaña por su cuenta, que se nota y desorienta.
 */
/** Lo que ofrece el «+» en Gente: solo a quien administra, que es quien puede. */
export const nuevoEnFamilia = (ctx) => (ctx.vista.esAdministrador()
  ? [
      { texto: 'Una persona', accion: () => abrirFormularioPersona(ctx, { circulo: pestana }) },
      { texto: 'Una familia', accion: () => abrirFormularioFamilia(ctx, { circulo: pestana }) },
      { texto: 'Pegar una lista de familias', accion: () => abrirPegarLista(ctx, { circulo: pestana }) },
    ] : []);

export function pintarFamilia(pantalla, subcabecera, ctx) {
  vaciar(subcabecera);
  vaciar(pantalla);

  const cuerpo = el('div', {});

  const buscador = entrada({
    type: 'search',
    value: consulta,
    placeholder: 'Buscar una persona',
    'aria-label': 'Buscar una persona',
  });
  // La aspa que borra. `type="search"` trae una del navegador, pero en la
  // cáscara de iOS no aparece, que es justo donde se usa esto.
  const aspa = el('button', {
    class: 'buscador-aspa', type: 'button', 'aria-label': 'Borrar la búsqueda',
    onclick: () => {
      buscador.value = '';
      consulta = '';
      componer(vaciar(cuerpo), ctx);
      ajustarAspa();
      buscador.focus();
    },
  }, ['×']);

  const ajustarAspa = () => { aspa.hidden = !buscador.value; };

  // Al escribir se repinta solo el cuerpo y no la pantalla entera: repintarla
  // rehace el campo y se pierde el foco entre letra y letra.
  buscador.addEventListener('input', () => {
    consulta = buscador.value;
    componer(vaciar(cuerpo), ctx);
    ajustarAspa();
  });
  ajustarAspa();
  subcabecera.append(el('div', { class: 'campo crecer buscador' }, [buscador, aspa]));

  componer(cuerpo, ctx);
  pantalla.append(cuerpo);
}

function componer(cuerpo, ctx) {
  // Repintar es volver a componer sobre el mismo nodo: así el texto del
  // buscador y su foco siguen donde estaban, que es la razón por la que el
  // conmutador de círculos ya lo hacía así.
  repintar = () => componer(vaciar(cuerpo), ctx);

  if (consulta.trim()) {
    const familias = familiasQueEncajan(consulta, ctx);
    if (familias) cuerpo.append(familias);
    if (!familias || ctx.vista.personas().some((p) => encaja(p, consulta))) cuerpo.append(resultadosDeBusqueda(ctx));
  } else {
    cuerpo.append(
      el('div', { class: 'grupo' }, [segmentado('Cómo se mira', { personas: 'Personas', familias: 'Familias' }, modo, (clave) => { modo = clave; })]),
      ...(modo === 'familias' ? porFamilias(ctx) : circulosPorSeparado(ctx)),
    );
  }

  if (ctx.vista.esAdministrador()) {
    const esperando = bloqueDeSolicitudes(ctx);
    if (esperando) cuerpo.append(esperando);
  }
}

/** Un conmutador que repinta el cuerpo y no la pantalla: así el texto que
 *  hubiera en el buscador y su foco siguen donde estaban. */
const segmentado = (etiqueta, opciones, elegida, elegir) =>
  el('div', { class: 'seg', role: 'group', 'aria-label': etiqueta }, Object.entries(opciones).map(([clave, texto]) =>
    el('button', {
      type: 'button', 'aria-pressed': elegida === clave ? 'true' : 'false',
      onclick: () => { elegir(clave); repintar(); },
    }, [texto])));

function porFamilias(ctx) {
  return [
    el('div', { class: 'grupo' }, [
      segmentado('Qué círculo se mira', { extendida: CIRCULOS.extendida, amigos: CIRCULOS.amigos }, pestana, (clave) => { pestana = clave; }),
    ]),
    ...listaDeFamilias(pestana, ctx),
  ];
}

function circulosPorSeparado(ctx) {
  const familia = el('div', { class: 'grupo' }, [
    el('p', { class: 'grupo-titulo', texto: CIRCULOS.familia }),
    rejilla(ctx.vista.personasDe('familia'), ctx, { columnas: TAMANO_FAMILIA }),
  ]);

  // El conmutador va aquí y no en la subcabecera, donde lo pone el resto de la
  // aplicación: manda sobre la mitad de abajo, no sobre la pantalla, y puesto
  // arriba parecería gobernar también la fila de la familia.
  const abiertos = el('div', { class: 'grupo' }, [
    segmentado('Qué círculo se mira', Object.fromEntries(['extendida', 'amigos'].map((clave) =>
      [clave, `${CIRCULOS[clave]} · ${ctx.vista.personasDe(clave).length}`])), pestana, (clave) => { pestana = clave; }),
    // Los dos círculos abiertos van en lista y no en rejilla. La rejilla es
    // para la familia, que son cuatro y se reconocen por el hueco que ocupan;
    // aquí la gente crece y con ella los nombres largos, los parentescos que no
    // caben en una celda y las dos Marías que solo distingue el apellido.
    tablaDePersonas(ctx.vista.personasDe(pestana), ctx),
  ]);

  return [familia, abiertos];
}

/**
 * La lista de un círculo, una fila por persona: quién es, de quién y cuándo
 * cumple. Es la misma lista agrupada del resto de la aplicación
 * (specs/aplicacion-nativa.md §7), y el orden se cambia tocando su rótulo.
 */
export function tablaDePersonas(personas, ctx) {
  if (!personas.length) return el('p', { class: 'vacio', texto: 'Aquí no hay nadie todavía.' });

  return el('div', { class: 'grupo' }, [
    el('button', {
      class: 'orden-de-lista', type: 'button',
      'aria-label': `Ordenadas por ${orden === 'cumple' ? 'cumpleaños' : 'nombre'}. Cambiar el orden.`,
      onclick: () => { orden = orden === 'cumple' ? 'nombre' : 'cumple'; repintar(); },
    }, [orden === 'cumple' ? 'Por cumpleaños' : 'Por nombre', el('span', { 'aria-hidden': 'true', texto: ' ⇅' })]),
    ...ordenar(personas).map((persona) => el('button', {
      class: 'tarjeta fila-persona', type: 'button', onclick: () => abrirFicha(persona.id, ctx),
    }, [
      el('div', { class: 'tarjeta-fila' }, [
        el('h3', { texto: nombreCompleto(persona) }),
        el('span', { class: 'empujar' }, [celdaDeCumple(persona)]),
      ]),
      el('p', { texto: deQuienEs(persona, ctx) }),
    ])),
  ]);
}

function resultadosDeBusqueda(ctx) {
  const encontradas = ctx.vista.personas().filter((p) => encaja(p, consulta));

  if (!encontradas.length) {
    return el('div', { class: 'grupo' }, [
      el('p', { class: 'vacio', texto: 'Nadie con ese nombre.' }),
    ]);
  }

  return el('div', { class: 'grupo' }, [
    el('p', {
      class: 'grupo-titulo',
      texto: encontradas.length === 1 ? '1 persona' : `${encontradas.length} personas`,
    }),
    tablaDePersonas(encontradas, ctx),
  ]);
}

export function celdaDeCumple(persona) {
  if (!persona.fecha_nacimiento) {
    return el('span', { class: 'persona-nota', 'data-falta': 'si', texto: 'sin fecha' });
  }
  const nacimiento = parsearMomento(persona.fecha_nacimiento);
  const dias = diasHastaElCumple(persona);
  const anos = aniosQueCumple(persona);
  return el('span', { class: 'persona-nota', 'data-pronto': dias <= 30 ? 'si' : null }, [
    document.createTextNode(
      `${nacimiento.getDate()} ${MESES_LARGOS[nacimiento.getMonth()].slice(0, 3)}`,
    ),
    anos ? el('span', { class: 'persona-anos', texto: ` (${anos})` }) : null,
  ]);
}

/**
 * La rejilla, que ya solo dibuja a los de casa.
 *
 * Son cuatro y se reconocen por el hueco que ocupan, así que aquí la forma
 * ahorra leer. Sin «+»: Familia es un conjunto cerrado, y el que había dentro
 * sobraba en cuanto los otros dos círculos pasaron a lista.
 *
 * Sin avatares tampoco: el nombre va justo debajo y las iniciales sobre un
 * color inventado no decían nada que no dijera él.
 */
function rejilla(personas, ctx, { columnas = 0 } = {}) {
  return el('div', {
    class: 'personas',
    style: columnas ? `grid-template-columns: repeat(${columnas}, 1fr)` : null,
  }, ordenar(personas).map((persona) =>
    el('button', { class: 'persona', type: 'button', onclick: () => abrirFicha(persona.id, ctx) }, [
      el('span', { class: 'persona-nombre', texto: persona.nombre }),
      el('span', { class: 'persona-quien', texto: comoSeLlama(persona, ctx) }),
      notaDeCumple(persona),
    ]),
  ));
}

/** Lo que cumple antes, primero; y al final quien no tiene fecha, junto. */
/**
 * Por el cumpleaños que viene antes, o por el nombre.
 *
 * El de origen es el cumpleaños, que es a lo que se entra: la lista contesta
 * «a quién le toca pronto». Por nombre hace falta para lo otro que se hace
 * aquí, que es buscar a alguien concreto en una lista de veinte —y ahí un orden
 * por fecha es un orden al azar—.
 */
function ordenar(personas) {
  if (orden === 'nombre') {
    return [...personas].sort((a, b) => nombreCompleto(a).localeCompare(nombreCompleto(b), 'es'));
  }
  return [...personas].sort((a, b) => diasHastaElCumple(a) - diasHastaElCumple(b));
}

// ------------------------------------------------------- Quién es cada uno --

/**
 * Los papeles de casa, tal como los escribe quien da de alta a alguien.
 *
 * De cada uno se guardan dos cosas: en qué generación está, y cómo lo llama
 * quien mira desde la de abajo —los mayores son «mamá» y «papá»; los pequeños,
 * entre ellos, «hermana» y «hermano»—.
 *
 * El parentesco es texto libre, así que aquí solo se reconocen las formas que
 * se usan de verdad. Lo que no encaje no se fuerza: se deja lo escrito, que
 * será menos útil pero nunca falso.
 */
const PAPELES = {
  madre: { generacion: 'mayor', genero: 'f' },
  mama: { generacion: 'mayor', genero: 'f' },
  padre: { generacion: 'mayor', genero: 'm' },
  papa: { generacion: 'mayor', genero: 'm' },
  hija: { generacion: 'menor', genero: 'f' },
  hijo: { generacion: 'menor', genero: 'm' },
  // «Lóver» dice la relación pero no el género, que es justo el caso para el
  // que existe el campo: sin él no habría manera de saber si quien mira desde
  // abajo tiene que leer «mamá» o «papá».
  lover: { generacion: 'mayor', genero: null },
};

const papel = (persona) => PAPELES[normalizar(persona?.parentesco)] || null;

/**
 * Si es «ella» o «él», para elegir la palabra.
 *
 * Manda lo que se haya puesto en la ficha; si está en blanco, se deduce de la
 * propia palabra del parentesco, que en castellano casi siempre lo lleva
 * dentro. Y si tampoco, se cae del lado femenino sin más razón que tener que
 * elegir una: es una etiqueta de dos palabras bajo un nombre, no un juicio.
 */
function generoDe(persona) {
  if (persona?.genero === 'f' || persona?.genero === 'm') return persona.genero;
  return papel(persona)?.genero || 'f';
}

const enGenero = (persona, femenino, masculino) =>
  (generoDe(persona) === 'm' ? masculino : femenino);

/**
 * De quién es esta persona, en una palabra, para escribirlo bajo su nombre.
 *
 * El círculo no entra: a la rejilla y a la ficha se llega desde él, y en la
 * tabla de resultados ocupaba media columna para repetir lo que el parentesco ya
 * dice mejor —«tía» sitúa a alguien más deprisa que «Familia Extendida»—. Lo que
 * hay es el parentesco; si no hay ninguno escrito, su familia; y si tampoco, «amiga» o «amigo»,
 * que es lo que queda por decir de alguien de quien no se ha dicho nada.
 */
const deQuienEs = (persona, ctx) =>
  comoSeLlama(persona, ctx) || familiasDePersona(ctx.vista.datos, persona.id)[0]?.familia.nombre || enGenero(persona, 'amiga', 'amigo');

/**
 * Qué es esta persona **para quien está mirando**.
 *
 * El parentesco de la ficha lo escribió quien la creó, y es el papel que ocupa
 * en la casa: «madre», «padre», «hija». Puesto tal cual bajo el nombre no dice
 * nada de nadie —Marta leía «madre» junto a Ana, que no es la madre de nadie en
 * abstracto sino la suya—, así que dentro del círculo de casa se traduce: quien
 * mira desde abajo ve «mamá», «papá» y «hermana»; quien mira desde arriba ve
 * «hija» e «hijo».
 *
 * Fuera de ese círculo no hay nada que inferir —la tía es la tía mire quien
 * mire— y se deja lo escrito. Tampoco se infiere cuando quien mira no es de
 * casa: para alguien de fuera, «madre» y «padre» sí describen la casa.
 */
function comoSeLlama(persona, ctx) {
  if (persona.circulo !== 'familia') return persona.parentesco;
  if (persona.id === ctx.vista.yo?.id) return 'yo';

  const suyo = papel(persona);
  const mio = papel(ctx.vista.persona(ctx.vista.yo?.id));
  if (!suyo || !mio) return persona.parentesco;

  if (mio.generacion === 'menor') {
    return suyo.generacion === 'mayor'
      ? enGenero(persona, 'mamá', 'papá')
      : enGenero(persona, 'hermana', 'hermano');
  }
  if (suyo.generacion === 'menor') return enGenero(persona, 'hija', 'hijo');
  // Los dos adultos de una casa de cuatro. Es la única inferencia que da un
  // paso más allá del dato: nadie ha escrito que sean pareja, se deduce de que
  // comparten el hogar y la generación. Si alguna vez no fuera cierto, es esta
  // línea la que hay que quitar.
  return 'pareja';
}

function notaDeCumple(persona) {
  if (!persona.fecha_nacimiento) {
    // Un hueco en blanco no se ve; escrito, es un cumpleaños del que la agenda
    // no va a avisar y una ficha que pide que la abran.
    return el('span', { class: 'persona-nota', 'data-falta': 'si', texto: 'sin fecha' });
  }
  const dias = diasHastaElCumple(persona);
  const anos = aniosQueCumple(persona);
  return el('span', { class: 'persona-nota', 'data-pronto': dias <= 30 ? 'si' : null }, [
    document.createTextNode(proximoCumple(persona)),
    // Los años que hará, no los que tiene: es la cifra que se está buscando
    // cuando uno mira esta línea, que es para decidir un regalo.
    anos ? el('span', { class: 'persona-anos', texto: ` (${anos})` }) : null,
  ]);
}

function proximoCumple(persona) {
  if (!persona.fecha_nacimiento) return '';
  const proximo = proximoAniversario(persona);
  const dias = diasHastaElCumple(persona);
  if (dias === 0) return 'hoy 🎂';
  if (dias <= 30) return `en ${dias} d`;
  return `${proximo.getDate()} ${MESES_LARGOS[proximo.getMonth()].slice(0, 3)}`;
}

/** «Cumple el 1 de agosto, y hará 16». La edad detrás, que es lo que se
 *  pregunta justo después de la fecha. */
function textoDeCumpleanos(persona) {
  const nacimiento = parsearMomento(persona.fecha_nacimiento);
  const cuando = `Cumple el ${nacimiento.getDate()} de ${MESES_LARGOS[nacimiento.getMonth()].toLowerCase()}`;
  const anios = aniosQueCumple(persona);
  return anios ? `${cuando}, y hará ${anios}` : cuando;
}

// ------------------------------------------------------------------ Ficha --

export function abrirFicha(personaId, ctx) {
  const persona = ctx.vista.persona(personaId);
  if (!persona || !estaActivo(persona, 'activa')) return;
  const esMia = personaId === ctx.vista.yo.id;

  abrirPantalla(persona.nombre, (cuerpo) => {
    cuerpo.append(el('div', { class: 'tarjeta-fila' }, [
      avatar(persona),
      el('div', {}, [
        el('p', {
          texto: [
            // El círculo no se dice: en la rejilla ya se venía de él, y aquí
            // solo repetía lo que la pantalla anterior acababa de enseñar. Lo
            // que hace falta es de quién es esta persona, que es el parentesco
            // —el mismo «para quién» que en la rejilla, para que lo que allí
            // ponía «mamá» no ponga «madre» al abrirse—. Y cuando no hay
            // parentesco escrito, el círculo vuelve como último recurso, que es
            // lo que deja «Amigos» bajo el nombre de un amigo sin más dato.
            esMia ? null : deQuienEs(persona, ctx),
            persona.tiene_cuenta ? persona.rol : 'sin cuenta',
          ].filter(Boolean).join(' · '),
        }),
        persona.fecha_nacimiento
          ? el('p', { class: 'pista', texto: textoDeCumpleanos(persona) })
          : null,
        persona.santo
          ? el('p', { class: 'pista', texto: textoDelSanto(persona) })
          : null,
      ]),
    ]));

    const familias = bloqueDeFamilias(persona, ctx);
    if (familias) cuerpo.append(familias);

    // Quien no está unos días, y a quién le pasan sus turnos de Lío mientras.
    // Solo para los de casa: es la versión del cuadro con fecha de fin que Lío
    // no tenía (`specs/propuesta-plugins-hojas.html`, A3), y de aquí sale
    // también la banda «Marta fuera» de la semana.
    if (persona.circulo === 'familia' && persona.tiene_cuenta) cuerpo.append(bloqueDeAusencias(persona, ctx));

    // Lo que gana valor con el tiempo: tallas, alergias, aficiones.
    const atributos = ctx.vista.atributosDe(personaId);
    cuerpo.append(el('div', { class: 'grupo' }, [
      el('p', { class: 'grupo-titulo', texto: 'Lo que conviene recordar' }),
      atributos.length
        // `pre-wrap` porque ahora el dato puede traer saltos de línea dentro.
        ? el('div', { class: 'lista' }, atributos.map((atributo) =>
            el('p', { class: 'dato', texto: textoDelDato(atributo) })))
        : el('p', { class: 'vacio', texto: 'Nada apuntado todavía.' }),
      el('button', {
        class: 'enlace-discreto', type: 'button',
        onclick: () => abrirFormularioAtributo(personaId, ctx),
      }, ['Añadir un dato']),
    ]));

    // La lista de deseos no se oculta nunca a quien la escribe.
    const deseos = ctx.vista.deseosDe(personaId);
    cuerpo.append(el('div', { class: 'grupo' }, [
      el('p', { class: 'grupo-titulo', texto: esMia ? 'Lo que pides' : `Lo que pide ${persona.nombre}` }),
      deseos.length
        ? el('div', { class: 'lista' }, deseos.map((idea) =>
            el('button', { class: 'tarjeta', type: 'button', onclick: () => abrirDetalleIdea(idea.id, ctx) }, [
              el('h3', { texto: idea.titulo }),
            ])))
        : el('p', { class: 'vacio', texto: 'Nada por ahora.' }),
      esMia
        ? el('button', {
            class: 'enlace-discreto', type: 'button',
            onclick: () => abrirFormularioIdea(ctx, { paraPersona: ctx.vista.yo.id }),
          }, ['Pedir algo'])
        : null,
    ]));

    if (esMia) {
      // Sobre el contenido propio, un panel siempre presente. Al ser constante,
      // no informa de nada: ni su aparición ni su desaparición pueden
      // interpretarse (specs/ux.md §3).
      cuerpo.append(el('div', { class: 'sello' }, [
        el('strong', { texto: 'Por aquí no se mira' }),
        el('span', { texto: 'Lo que otros hayan pensado para ti no se enseña aquí.' }),
      ]));
    } else {
      const ideas = ctx.vista.ideasPara(personaId);
      cuerpo.append(el('div', { class: 'grupo' }, [
        el('p', { class: 'grupo-titulo', texto: 'Ideas para regalarle' }),
        ideas.length
          ? el('div', { class: 'lista' }, ideas.map((idea) =>
              el('button', { class: 'tarjeta', type: 'button', onclick: () => abrirDetalleIdea(idea.id, ctx) }, [
                // El mismo visto que en la lista de ideas, y por el mismo
                // motivo: decir que ya está cogida sin gastar una palabra.
                // Antes iba pegado al autor —«de Ana · en curso»—, que es el
                // sitio donde menos se lee.
                el('div', { class: 'tarjeta-fila' }, [
                  el('h3', { texto: idea.titulo }),
                  marcaDeSeleccionada(idea, ctx),
                ]),
                el('p', { texto: `de ${ctx.vista.nombre(idea.autor_id)}` }),
              ])))
          : el('p', { class: 'vacio', texto: 'Ninguna todavía.' }),
        el('button', {
          class: 'enlace-discreto', type: 'button',
          onclick: () => abrirFormularioIdea(ctx, { paraPersona: personaId }),
        }, [`Apuntar una idea para ${persona.nombre}`]),
      ]));

      const historico = ctx.vista.historicoDe(personaId);
      cuerpo.append(el('div', { class: 'grupo' }, [
        el('p', { class: 'grupo-titulo', texto: 'Lo que ya recibió' }),
        historico.length
          ? el('div', { class: 'lista' }, historico.map((regalo) => {
              const ocasion = ctx.vista.ocasion(regalo.ocasion_id);
              const idea = regalo.idea_id ? ctx.vista.idea(regalo.idea_id) : null;
              return el('button', { class: 'tarjeta', type: 'button', onclick: () => abrirDetalleRegalo(regalo.id, ctx) }, [
                el('h3', { texto: idea?.titulo || 'Regalo' }),
                el('p', { texto: [ocasion?.nombre, formatearImporte(regalo.coste_real)].filter(Boolean).join(' · ') }),
              ]);
            }))
          : el('p', { class: 'vacio', texto: 'Sin ocasiones cerradas todavía.' }),
      ]));
    }

    // Editar no vive al pie: va arriba, junto al título, igual que en el
    // detalle de un evento (specs/ux.md §7.1).
  }, [
    ctx.vista.esAdministrador()
      ? botonIcono('editar', {
          etiqueta: 'Editar la ficha',
          onclick: () => abrirFormularioPersona(ctx, { id: personaId }),
        })
      : null,
    botonIcono('compartir', {
      etiqueta: `Compartir los datos de ${persona.nombre}`,
      tono: 'discreto',
      onclick: async () => {
        toque();
        const enviado = await compartir({
          titulo: persona.nombre,
          texto: textoDeLaPersona(persona, ctx),
        });
        if (!enviado) avisar('No he podido compartirlo');
      },
    }),
  ], { clave: `ficha:${personaId}`, otraVez: () => abrirFicha(personaId, ctx) });
}

/**
 * Lo que sale al compartir una persona.
 *
 * Va la cara pública y nada más: cómo se llama, de quién es, cuándo cumple y lo
 * que conviene recordar de ella —las tallas, las alergias—, que es justo lo que
 * se le manda a quien pregunta qué comprarle. **Ni una palabra de la dimensión
 * de regalos**: ni deseos, ni ideas apuntadas, ni histórico. Es la misma regla
 * que en el evento, y aquí importa más, porque este texto sale del hogar.
 *
 * Sin redacción por IA: los datos de una persona son cuatro líneas de hechos y
 * contarlos «en dos frases» solo podría estropearlos.
 */
function textoDeLaPersona(persona, ctx) {
  const quien = persona.id === ctx.vista.yo?.id
    ? null
    : deQuienEs(persona, ctx);

  const lineas = [
    nombreCompleto(persona),
    quien,
    persona.fecha_nacimiento ? textoDeCumpleanos(persona) : null,
  ].filter(Boolean);

  const atributos = ctx.vista.atributosDe(persona.id);
  if (atributos.length) {
    lineas.push('', ...atributos.map(textoDelDato));
  }

  return lineas.join('\n');
}

/**
 * Un dato es una casilla y no dos.
 *
 * Eran «qué dato» y «cuál es», que obliga a partir en dos algo que se piensa de
 * una pieza. Casi nada de lo que conviene recordar de alguien tiene esa forma:
 * «le da vergüenza que le canten el cumpleaños» no es una clave con su valor, y
 * meterlo a la fuerza salía como «vergüenza: que le canten». Así que se escribe
 * de corrido, y en varias líneas si hacen falta.
 *
 * Por debajo sigue siendo la misma fila —`clave` y `valor` de
 * `atributo_persona`—, con la clave en blanco: cambiar el esquema por esto
 * costaría una migración y dejaría atrás lo ya escrito. Lo de antes se sigue
 * leyendo, con su «clave: valor» delante.
 */
function abrirFormularioAtributo(personaId, ctx) {
  abrirFormulario('Añadir un dato', (cuerpo) => {
    const texto = el('textarea', {
      rows: '4',
      placeholder: 'Talla de calzado 39. Le tiran los libros de cocina y no come frutos secos.',
    });
    cuerpo.append(campo('Qué conviene recordar', texto,
      'Lo que sirva para acertar con ella: tallas, alergias, aficiones, manías.'));
    cuerpo.append(el('div', { class: 'acciones' }, [
      el('button', {
        class: 'boton crecer', type: 'button',
        onclick: async () => {
          if (!texto.value.trim()) return;
          await guardar('atributo_persona', nuevoId(), {
            persona_id: personaId, clave: '', valor: texto.value.trim(), activo: 1,
          });
          cerrarFormulario(); ctx.refrescar();
        },
      }, ['Añadir']),
    ]));
  });
}

/** Lo escrito de corrido va tal cual; lo de antes conserva su «clave: valor». */
const textoDelDato = (atributo) =>
  (atributo.clave ? `${atributo.clave}: ${atributo.valor}` : atributo.valor);

/**
 * La fecha de nacimiento, con dos maneras de ponerla.
 *
 * El selector del sistema es cómodo para lo cercano y penoso para lo lejano:
 * poner 1947 exige recorrer setenta y nueve pantallas de calendario, y las
 * fechas que se meten aquí son sobre todo de gente mayor. Así que al lado va
 * una casilla de texto en `dd/mm/aaaa`, que es como se dice una fecha en voz
 * alta y se escribe de un tirón.
 *
 * Las dos escriben sobre el mismo valor y se copian la una a la otra. La de
 * texto solo se cree lo que sea una fecha entera y válida; mientras se escribe
 * no borra nada ni protesta, y al salir del campo se corrige sola a lo que haya
 * guardado. `control.value` es siempre el ISO que se guarda, o cadena vacía.
 */
function campoDeFecha(valorInicial) {
  // El calendario propio y no el del sistema (D1): la casilla de texto sigue
  // al lado para las fechas de hace setenta años, que en un calendario son
  // ochocientos meses de flechas.
  const selector = selectorDeFecha({ valor: valorInicial || '', vacio: 'Sin fecha', alCambiar: (iso) => { texto.value = aTextoDeFecha(iso); } });
  const control = { get value() { return selector.valor; }, set value(iso) { selector.valor = iso || ''; } };
  const texto = entrada({
    inputmode: 'numeric', placeholder: 'dd/mm/aaaa', 'aria-label': 'Fecha de nacimiento escrita',
    maxlength: '10', autocomplete: 'off',
    value: aTextoDeFecha(valorInicial),
  });

  /**
   * La salida del teclado numérico.
   *
   * El de iPhone no trae tecla de retorno —son diez cifras y poco más—, así que
   * de este campo no se sale escribiendo: hay que tocar fuera, y encima el
   * teclado tapa media hoja. Este botón es la salida, y solo está mientras el
   * campo tiene el foco: fuera de ahí no serviría para nada.
   *
   * Va con `pointerdown` y no con `click`. Tocarlo quita el foco antes de que
   * llegue el `click`, con lo que el botón se escondería y el toque acabaría
   * sobre lo que hubiera debajo; frenando el `pointerdown` el foco no se mueve y
   * el cierre lo hace este código, cuando quiere.
   */
  const listo = el('button', {
    class: 'fecha-listo', type: 'button', hidden: true,
    onpointerdown: (evento) => { evento.preventDefault(); texto.blur(); },
  }, ['Listo']);

  texto.addEventListener('focus', () => { listo.hidden = false; });
  texto.addEventListener('input', () => {
    aplicarMascara(texto);
    const iso = deTextoDeFecha(texto.value);
    if (iso === null) return;
    control.value = iso;
    // Con la fecha entera y buena no queda nada que teclear: el teclado se
    // retira solo y no hay que ir a buscar por dónde salir. Si los ocho dígitos
    // no forman una fecha —un 31 de febrero—, se queda abierto a propósito: que
    // siga ahí es el aviso de que algo no cuadra.
    if (texto.value.length === 10) texto.blur();
  });
  texto.addEventListener('blur', () => {
    listo.hidden = true;
    texto.value = aTextoDeFecha(control.value);
  });

  return {
    control,
    // Escrita a la derecha, y el calendario como un icono al lado: con la fecha
    // en palabras además, la misma respuesta salía dos veces en la fila.
    campo: el('div', { class: 'campo campo-fila campo-nacimiento' }, [
      el('label', { texto: 'Nacimiento' }),
      el('div', { class: 'fecha-escrita' }, [texto, listo]),
      selector.nodo,
    ]),
  };
}

/**
 * Las barras las pone la casilla, no quien escribe.
 *
 * Se teclea `01121974` y se lee `01/12/1974`. Una fecha se dice de corrido —«uno
 * doce setenta y cuatro»— y obligar a intercalar dos barras rompe ese tirón
 * justo en el campo que existe para escribir deprisa; en un teclado numérico,
 * además, la barra ni siquiera está a la vista.
 *
 * Solo separa lo que ya se ha escrito: `011` da `01/1` y nunca `01/1/`. Así el
 * borrado no tiene nada especial que hacer —al quitar el último dígito la barra
 * que lo precedía desaparece sola— y no hace falta interceptar la tecla.
 */
const conBarras = (digitos) => {
  const d = digitos.slice(0, 8);
  return [d.slice(0, 2), d.slice(2, 4), d.slice(4, 8)].filter(Boolean).join('/');
};

/**
 * Reescribe la casilla con la máscara, dejando el cursor donde estaba.
 *
 * El sitio se cuenta en dígitos y no en caracteres: si se contara en caracteres,
 * cada barra que aparece al escribir empujaría el cursor un puesto atrás y las
 * cifras acabarían saliendo desordenadas al corregir en medio.
 */
function aplicarMascara(casilla) {
  const antes = casilla.value;
  const cursor = casilla.selectionStart ?? antes.length;
  const digitosAntesDelCursor = antes.slice(0, cursor).replace(/\D/g, '').length;

  const despues = conBarras(antes.replace(/\D/g, ''));
  if (despues === antes) return;
  casilla.value = despues;

  let sitio = 0;
  for (let vistos = 0; sitio < despues.length && vistos < digitosAntesDelCursor; sitio += 1) {
    if (/\d/.test(despues[sitio])) vistos += 1;
  }
  casilla.setSelectionRange(sitio, sitio);
}

const aTextoDeFecha = (iso) => {
  if (!iso) return '';
  const [a, m, d] = iso.split('-');
  return a && m && d ? `${d}/${m}/${a}` : '';
};

/** El ISO correspondiente, o `null` si lo escrito todavía no es una fecha. */
function deTextoDeFecha(texto) {
  const partes = String(texto).trim().match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (!partes) return null;
  const [, d, m, a] = partes.map(Number);
  // El redondeo de JavaScript convierte el 31 de febrero en el 3 de marzo sin
  // decir nada; se comprueba que la fecha construida sea la que se pidió.
  const fecha = new Date(a, m - 1, d);
  if (fecha.getFullYear() !== a || fecha.getMonth() !== m - 1 || fecha.getDate() !== d) return null;
  return `${a}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

/** «Santo el 13 de diciembre». */
function textoDelSanto(persona) {
  const partes = String(persona.santo || '').match(/^(\d{2})-(\d{2})$/);
  if (!partes) return '';
  return `Santo el ${Number(partes[2])} de ${MESES_LARGOS[Number(partes[1]) - 1].toLowerCase()}`;
}

/**
 * El día del santo, escrito como «dd/mm», con un destello al lado que se lo
 * pregunta a un modelo (`specs/propuesta-plugins-hojas.html`, E1 y su nota).
 *
 * El modelo propone y la persona confirma: lo que vuelve se escribe en la
 * casilla y no se guarda hasta que se guarde la ficha, porque un santo
 * inventado saldría en la agenda de toda la casa como si fuera verdad. Vacío
 * es no tener santo que celebrar.
 */
function campoDeSanto(valorInicial, nombreActual, ctx) {
  const texto = entrada({
    inputmode: 'numeric', placeholder: 'dd/mm', maxlength: '5', autocomplete: 'off',
    value: aTextoDeSanto(valorInicial),
  });
  texto.addEventListener('input', () => {
    const digitos = texto.value.replace(/\D/g, '').slice(0, 4);
    texto.value = digitos.length > 2 ? `${digitos.slice(0, 2)}/${digitos.slice(2)}` : digitos;
  });

  const nodo = el('div', { class: 'campo campo-fila', 'data-con-destello': redaccionDisponible(ctx.vista.datos) ? 'si' : null }, [
    el('label', { texto: 'Santo' }),
    texto,
  ]);

  if (redaccionDisponible(ctx.vista.datos)) {
    const destello = el('button', {
      class: 'destello-campo', type: 'button', title: 'Buscar el santo de este nombre',
      'aria-label': 'Buscar el santo de este nombre',
      onclick: async () => {
        const nombre = String(nombreActual() || '').trim();
        if (!nombre) { avisar('Escribe el nombre primero'); return; }
        destello.disabled = true;
        try {
          const santo = await buscarSanto(nombre);
          if (!santo) { avisar(`No sé cuándo es el santo de ${nombre}`); return; }
          texto.value = aTextoDeSanto(santo);
          avisar('Propuesto: compruébalo antes de guardar');
        } catch (error) {
          avisar(error.message || 'No he podido preguntarlo');
        } finally {
          destello.disabled = false;
        }
      },
    }, [icono('destello')]);
    nodo.append(destello);
  }

  return {
    campo: nodo,
    /** «MM-DD», o `null` si no hay fecha entera y buena. */
    leer: () => {
      const partes = texto.value.match(/^(\d{1,2})\/(\d{1,2})$/);
      if (!partes) return null;
      const dia = Number(partes[1]);
      const mes = Number(partes[2]);
      const tope = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][mes - 1];
      if (!tope || dia < 1 || dia > tope) return null;
      return `${String(mes).padStart(2, '0')}-${String(dia).padStart(2, '0')}`;
    },
  };
}

const aTextoDeSanto = (mmdd) => {
  const partes = String(mmdd || '').match(/^(\d{2})-(\d{2})$/);
  return partes ? `${partes[2]}/${partes[1]}` : '';
};

/**
 * Las ausencias de alguien de casa: cuándo no está y a quién le pasan sus
 * turnos de Lío. Se escriben aquí, en la ficha, porque una ausencia es de la
 * persona y no del perro; Lío la lee.
 */
function bloqueDeAusencias(persona, ctx) {
  const ayer = iso(sumarDias(hoy(), -1));
  const ausencias = (ctx.vista.datos.ausencias || [])
    .filter((a) => estaActivo(a) && a.persona_id === persona.id && (a.hasta || a.desde) >= ayer)
    .sort((a, b) => String(a.desde).localeCompare(String(b.desde)));
  const enPalabras = (a) => {
    const desde = parsearMomento(a.desde);
    const hasta = parsearMomento(a.hasta || a.desde);
    return iso(desde) === iso(hasta)
      ? formatearFechaLarga(desde)
      : `${formatearFechaLarga(desde)} – ${formatearFechaLarga(hasta)}`;
  };

  return el('div', { class: 'grupo' }, [
    el('p', { class: 'grupo-titulo', texto: 'Fuera de casa' }),
    ausencias.length
      ? el('div', { class: 'lista' }, ausencias.map((ausencia) => el('div', { class: 'tarjeta ausencia' }, [
          el('div', { class: 'tarjeta-fila' }, [
            el('h3', { texto: enPalabras(ausencia) }),
            el('button', {
              class: 'enlace-discreto empujar', type: 'button',
              onclick: async () => {
                await retirar('ausencia', ausencia.id);
                avisar('Ausencia quitada');
                ctx.refrescar();
              },
            }, ['Quitar']),
          ]),
          el('p', {
            texto: [
              ausencia.motivo || null,
              `🐾 sus turnos: ${ausencia.cubre_id ? ctx.vista.nombre(ausencia.cubre_id) : 'nadie'}`,
            ].filter(Boolean).join(' · '),
          }),
        ])))
      : el('p', { class: 'vacio', texto: 'Ninguna a la vista.' }),
    el('button', {
      class: 'enlace-discreto', type: 'button',
      onclick: () => abrirFormularioAusencia(persona, ctx),
    }, ['Añadir una ausencia']),
  ]);
}

function abrirFormularioAusencia(persona, ctx) {
  const otros = genteDeCasa(ctx.vista).filter((p) => p.id !== persona.id);
  let cubre = null;

  abrirFormulario(`${persona.nombre}, fuera de casa`, (cuerpo) => {
    const desde = selectorDeFecha({ valor: iso(hoy()) });
    const hasta = selectorDeFecha({ valor: iso(hoy()), min: iso(hoy()) });
    desde.nodo.addEventListener('click', () => { hasta.min = desde.valor; if (hasta.valor < desde.valor) hasta.valor = desde.valor; });
    const motivo = entrada({ placeholder: 'Viaje de trabajo, campamento…' });

    const seg = el('div', { class: 'seg', role: 'group', 'aria-label': 'Sus turnos de Lío' });
    for (const opcion of [{ id: null, nombre: 'Nadie' }, ...otros]) {
      seg.append(el('button', {
        type: 'button', 'aria-pressed': cubre === opcion.id ? 'true' : 'false',
        onclick: (evento) => {
          cubre = opcion.id;
          for (const otro of seg.children) otro.setAttribute('aria-pressed', 'false');
          evento.currentTarget.setAttribute('aria-pressed', 'true');
        },
      }, [opcion.nombre]));
    }

    cuerpo.append(
      campo('Desde', desde.nodo),
      campo('Hasta', hasta.nodo, 'El último día fuera, incluido.'),
      campo('Por qué', motivo, 'Opcional. Sale en la banda de la semana.'),
      campo('🐾 Sus turnos, mientras', seg, 'A quién le pasan los turnos de Lío que le tocaban.'),
      el('div', { class: 'acciones' }, [
        el('button', {
          class: 'boton crecer', type: 'button',
          onclick: async () => {
            if (!desde.valor || !hasta.valor) { avisar('Faltan las fechas'); return; }
            if (hasta.valor < desde.valor) { avisar('«Hasta» no puede ir antes que «Desde»'); return; }
            await guardar('ausencia', nuevoId(), {
              persona_id: persona.id,
              desde: desde.valor,
              hasta: hasta.valor,
              cubre_id: cubre,
              motivo: motivo.value.trim(),
              autor_id: ctx.vista.yo.id,
              activo: 1,
            });
            toque('media');
            cerrarFormulario();
            avisar('Ausencia apuntada');
            ctx.refrescar();
          },
        }, ['Apuntar']),
      ]),
    );
  });
}

/**
 * Alta y edición de personas, reservada a los administradores. La carga inicial
 * del registro es manual a propósito: una importación desde los contactos del
 * teléfono arrastraría duplicados y datos irrelevantes (spec funcional §2).
 */
/**
 * El formulario de una persona.
 */
export function abrirFormularioPersona(ctx, { id = null, circulo = 'extendida' } = {}) {
  const persona = id ? ctx.vista.persona(id) : null;
  const deCasa = ctx.vista.personasDe('familia');

  abrirFormulario(persona ? `Ficha de ${persona.nombre}` : 'Nueva persona', (cuerpo) => {
    const nombre = entrada({ value: persona?.nombre || '', placeholder: 'Nombre' });
    const apellidos = entrada({ value: persona?.apellidos || '', placeholder: 'Apellidos' });
    const apodo = entrada({ value: persona?.apodo || '', placeholder: 'Falu', autocomplete: 'off' });
    const { control: nacimiento, campo: campoNacimiento } = campoDeFecha(persona?.fecha_nacimiento);
    const { leer: leerSanto, campo: campoSanto } = campoDeSanto(persona?.santo, () => nombre.value, ctx);
    const genero = seleccion(
      [{ valor: '', texto: 'Sin decir' }, ...Object.entries(GENEROS).map(([valor, texto]) => ({ valor, texto }))],
      persona?.genero || '',
      { 'aria-label': 'Género' },
    );
    const rol = seleccion(
      [{ valor: '', texto: 'Sin cuenta' }, { valor: 'miembro', texto: 'Miembro' }, { valor: 'administrador', texto: 'Administrador' }],
      persona?.tiene_cuenta ? persona.rol : '',
    );

    // Familia sólo se ofrece si queda sitio, o si esa persona ya está dentro:
    // de otro modo la opción existiría para no poder elegirse (specs/ux.md §7.1).
    const hayHueco = deCasa.length < TAMANO_FAMILIA || persona?.circulo === 'familia';
    const grupo = seleccion(
      [
        hayHueco ? { valor: 'familia', texto: CIRCULOS.familia } : null,
        { valor: 'extendida', texto: CIRCULOS.extendida },
        { valor: 'amigos', texto: CIRCULOS.amigos },
      ].filter(Boolean),
      persona?.circulo || circulo,
    );

    // El parentesco depende del círculo, así que el círculo se pregunta antes.
    const parentesco = el('select', { 'aria-label': 'Parentesco' });
    const otro = entrada({ value: '', placeholder: 'el marido de mi prima…' });
    const campoOtro = campo('Y cuál es', otro, 'Se guarda tal cual, y así aparece bajo su nombre.');

    // Dentro de casa el parentesco no es descriptivo: de él sale lo que los
    // otros tres leen. Conviene decirlo donde se elige, y solo ahí.
    const pista = el('p', { class: 'pista' });

    const ajustarOtro = () => { campoOtro.hidden = parentesco.value !== PARENTESCO_OTRO; };

    /** Rehace la lista al cambiar de círculo, conservando lo elegido si sigue. */
    const poblar = (elegido) => {
      const opciones = PARENTESCOS[grupo.value] || PARENTESCOS.extendida;
      vaciar(parentesco).append(
        el('option', { value: '' }, ['Sin decir']),
        ...opciones.map((valor) => el('option', { value: valor }, [valor])),
        el('option', { value: PARENTESCO_OTRO }, ['Otro…']),
      );
      parentesco.value = opciones.includes(elegido) || elegido === PARENTESCO_OTRO ? elegido : '';
      pista.textContent = grupo.value === 'familia'
        ? 'De aquí sale lo que cada uno lee bajo el nombre de los demás.'
        : '';
      pista.hidden = !pista.textContent;
      ajustarOtro();
    };

    // Lo que ya estuviera escrito y no figure en la lista —de antes de que
    // hubiera lista, o de otro círculo— no se pierde: cae en «Otro» con su
    // texto puesto.
    const escrito = persona?.parentesco || '';
    const enLaLista = (PARENTESCOS[persona?.circulo || circulo] || []).includes(escrito);
    if (escrito && !enLaLista) otro.value = escrito;
    poblar(escrito && !enLaLista ? PARENTESCO_OTRO : escrito);

    parentesco.addEventListener('change', ajustarOtro);
    grupo.addEventListener('change', () => {
      poblar(parentesco.value === PARENTESCO_OTRO ? PARENTESCO_OTRO : parentesco.value);
    });

    // Lo esencial arriba —quién es y de qué círculo— y lo demás detrás de «Más»
    // (`specs/propuesta-formularios-fechas-regalos.html`, A1).
    const edad = seleccion(
      [{ valor: '', texto: 'Lo que diga su fecha, o adulto' }, { valor: 'adulto', texto: 'Adulto' }, { valor: 'adolescente', texto: 'Adolescente, de 12 a 17' }, { valor: 'nino', texto: 'Niño, hasta 11 años' }],
      persona?.edad || '',
      { 'aria-label': 'Come como' },
    );
    const mas = masOpciones('cómo la llamáis, nacimiento, santo, género, acceso', { abierto: Boolean(persona) });
    mas.cuerpo.append(
      campo('Cómo la llamáis', apodo, 'El apodo que sale en la semana, en Lío y en lo que redacta la IA.'),
      campoNacimiento,
      campo('Come como', edad, 'Para la compra de una comida con invitados. Lo elegido aquí manda sobre la fecha de nacimiento.'),
      campoSanto,
      campo('Género', genero, 'Solo para nombrar bien: «mamá» o «papá».'),
    );
    cuerpo.append(
      campo('Nombre', nombre),
      campo('Apellidos', apellidos),
      campo('Círculo', grupo, hayHueco
        ? null
        : `${CIRCULOS.familia} ya está completa con ${TAMANO_FAMILIA}. Para cambiar a alguien de sitio, hazlo primero en su ficha.`),
      el('div', { class: 'campo campo-fila' }, [
        el('label', { texto: 'Parentesco' }), parentesco, pista,
      ]),
      campoOtro,
      mas.boton,
      mas.cuerpo,
    );
    mas.cuerpo.append(campo('Acceso', rol,
      persona?.tiene_cuenta
        ? null
        : 'La cuenta se enlaza con Apple al aprobar su solicitud.'));

    // Quitarle la cuenta a alguien no puede ser un desliz del desplegable: es
    // la misma operación que la baja voluntaria —que confirma con una hoja de
    // tres párrafos— hecha por otra mano. El primer toque avisa aquí mismo, con
    // el daño escrito, y el segundo guarda; y si con esa cuenta se va la última
    // administradora, se dice, porque después no queda nadie que pueda aprobar
    // solicitudes desde la aplicación.
    const avisoDeExpulsion = el('p', { class: 'pista', hidden: true });
    let expulsionAvisada = false;
    rol.addEventListener('change', () => {
      expulsionAvisada = false;
      avisoDeExpulsion.hidden = true;
      guardarBoton.textContent = 'Guardar';
      delete guardarBoton.dataset.tono;
    });

    const guardarBoton = el('button', {
        class: 'boton crecer', type: 'button',
        onclick: async () => {
          if (!nombre.value.trim()) { avisar('Falta el nombre'); return; }

          const expulsa = Boolean(persona?.tiene_cuenta) && !rol.value;
          if (expulsa && !expulsionAvisada) {
            expulsionAvisada = true;
            const quedanAdministradores = ctx.vista.personas().some((p) =>
              p.id !== persona.id && p.tiene_cuenta && p.rol === 'administrador');
            avisoDeExpulsion.textContent = `Vas a quitarle la cuenta a ${persona.nombre}: se deshace su vínculo con Apple y sus avisos, y para volver a entrar tendría que solicitarlo y que alguien lo aprobara.`
              + (quedanAdministradores ? '' : ' Y es la última cuenta administradora: no quedará nadie que pueda aprobar solicitudes desde la aplicación.');
            avisoDeExpulsion.hidden = false;
            guardarBoton.textContent = 'Quitarle la cuenta';
            guardarBoton.dataset.tono = 'peligro';
            return;
          }

          await guardar('persona', persona ? persona.id : nuevoId(), {
            nombre: nombre.value.trim(),
            apellidos: apellidos.value.trim(),
            apodo: apodo.value.trim() || null,
            fecha_nacimiento: nacimiento.value || null,
            santo: leerSanto(),
            parentesco: parentesco.value === PARENTESCO_OTRO
              ? otro.value.trim()
              : parentesco.value,
            genero: genero.value || null,
            edad: edad.value || null,
            circulo: grupo.value,
            tiene_cuenta: rol.value ? 1 : 0,
            rol: rol.value || null,
            // Dejar a alguien sin cuenta deshace su vínculo con Apple, igual que
            // hace la baja. Conservarlo dejaría un identificador huérfano que no
            // abre nada y que, en cambio, impediría aprobar la solicitud de esa
            // misma persona cuando volviera a pedirlo.
            ...(rol.value ? {} : { identificador_apple: null }),
            activa: 1,
          });
          cerrarFormulario(); avisar('Ficha guardada'); ctx.refrescar();
        },
      }, [persona ? 'Guardar' : 'Crear']);

    if (persona && persona.circulo !== 'familia' && !persona.tiene_cuenta) {
      cuerpo.append(el('button', { class: 'enlace-discreto', type: 'button', onclick: () => confirmarQuitarPersona(persona, ctx) }, ['Quitar de Gente']));
    }

    cuerpo.append(avisoDeExpulsion, el('div', { class: 'acciones' }, [
      guardarBoton,
    ]));
  });
}

function confirmarQuitarPersona(persona, ctx) {
  const porque = porQueNoSeQuita(ctx.vista.datos, persona);
  if (porque) { avisar(`No se puede quitar: ${porque}`); return; }
  abrirHoja(`Quitar a ${nombreCompleto(persona)}`, (cuerpo) => {
    cuerpo.append(
      el('p', { class: 'pista', texto: 'Deja de salir en Gente, en sus familias y en los cumpleaños, para todos los de casa.' }),
      el('div', { class: 'acciones' }, [
        el('button', {
          class: 'boton crecer', 'data-tono': 'peligro', type: 'button',
          onclick: async () => { await guardar('persona', persona.id, { activa: 0 }); cerrarHoja(); cerrarFormulario(); avisar('Quitada de Gente'); ctx.refrescar(); },
        }, ['Quitar']),
        el('button', { class: 'boton', 'data-tono': 'discreto', type: 'button', onclick: cerrarHoja }, ['Cancelar']),
      ]),
    );
  });
}
