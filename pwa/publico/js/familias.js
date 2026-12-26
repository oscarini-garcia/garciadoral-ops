/**
 * Las reglas de las familias de Gente: quién está en cada una, con qué
 * relación, y cómo se lee una lista pegada (specs/familias.md §2 y §4).
 */
import { estaActivo, nombreCompleto, normalizar } from './modelo.js';

/** En el orden en que se enseñan dentro de una familia. */
export const RELACIONES = [
  { id: 'padre', nombre: 'Padre' },
  { id: 'madre', nombre: 'Madre' },
  { id: 'pareja', nombre: 'Pareja' },
  { id: 'hijo', nombre: 'Hijo/a' },
  { id: 'otro', nombre: 'Otro' },
];
export const TOPE_DE_FAMILIA = 80;
const ENCABEZAN = ['padre', 'madre', 'pareja'];
const orden = (relacion) => RELACIONES.findIndex((r) => r.id === relacion);

/** La relación en una palabra. El género solo se dice si consta en la ficha. */
export function palabraDeRelacion(relacion, persona) {
  if (relacion === 'hijo') return { f: 'hija', m: 'hijo' }[persona?.genero] || 'hijo/a';
  return relacion === 'otro' ? '' : relacion;
}

export const idDeMiembro = (familiaId, personaId) => `miembro:${familiaId}:${personaId}`;
export const encabezan = (familia) => familia.miembros.filter((m) => ENCABEZAN.includes(m.relacion));

/** Las familias con su gente dentro, por nombre. Quien ya no está no cuenta. */
export function familiasDe(datos) {
  const personas = new Map((datos.personas || []).filter((p) => estaActivo(p, 'activa')).map((p) => [p.id, p]));
  return (datos.familias || []).filter((f) => estaActivo(f)).map((familia) => ({
    ...familia,
    miembros: (datos.familia_miembros || [])
      .filter((m) => estaActivo(m) && m.familia_id === familia.id && personas.has(m.persona_id))
      .map((m) => ({ ...m, persona: personas.get(m.persona_id) }))
      .sort((a, b) => orden(a.relacion) - orden(b.relacion) || a.persona.nombre.localeCompare(b.persona.nombre, 'es')),
  })).sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
}

/** En qué familias está alguien: la que encabeza, primero. */
export function familiasDePersona(datos, personaId) {
  return familiasDe(datos)
    .map((familia) => ({ familia, relacion: familia.miembros.find((m) => m.persona_id === personaId)?.relacion }))
    .filter((x) => x.relacion)
    .sort((a, b) => ENCABEZAN.includes(b.relacion) - ENCABEZAN.includes(a.relacion));
}

/** Por qué no se puede quitar a alguien de Gente, o `null` si se puede. Quien
 *  tiene cuenta o es de casa no se quita, ni quien sale en algo que perdería su
 *  nombre: un regalo, una idea o un evento (`specs/familias.md` §3). */
export function porQueNoSeQuita(datos, persona) {
  if (persona.circulo === 'familia') return 'es de casa';
  if (persona.tiene_cuenta) return 'tiene cuenta';
  const id = persona.id;
  const sale = (lista) => (lista || []).some((x) => (x?.persona_id ?? x) === id);
  const hay = (clave, mira, campo) => (datos[clave] || []).some((x) => estaActivo(x, campo) && mira(x));
  if (hay('regalos', (r) => r.destinatario_principal_id === id || sale(r.codestinatarios))) return 'tiene regalos apuntados';
  if (hay('ideas', (i) => sale(i.orientaciones), 'activa')) return 'tiene ideas apuntadas';
  if (hay('ocasiones', (o) => sale(o.participantes), 'activa')) return 'está en una ocasión';
  if (hay('eventos', (e) => sale(e.participantes))) return 'sale en la agenda';
  return null;
}

/** Al quitar una familia con su gente: quién se va y quién se queda, y por qué. */
export function repartoAlQuitar(datos, una) {
  const seVan = [];
  const seQuedan = [];
  for (const { persona } of una.miembros) {
    const porque = familiasDePersona(datos, persona.id).some((x) => x.familia.id !== una.id)
      ? 'está en otra familia' : porQueNoSeQuita(datos, persona);
    if (porque) seQuedan.push({ persona, porque }); else seVan.push(persona);
  }
  return { seVan, seQuedan };
}

/** Los apellidos que da el nombre de una familia: sin «?» ni lo que va entre
 *  paréntesis, y con el guion de «Pérez-Soler» como espacio. */
export const apellidosDeFamilia = (nombre) =>
  String(nombre || '').replace(/\([^)]*\)/g, ' ').replace(/[?\-–]/g, ' ').replace(/\s+/g, ' ').trim();

/** El nombre como se escribe en casa: «Pérez Soler» es «Pérez-Soler». Con más
 *  palabras, una partícula o un paréntesis se deja como venga. */
export function nombreDeFamilia(nombre) {
  const limpio = String(nombre || '').trim().replace(/\s+/g, ' ');
  return /^(?!(?:de|del|la) )[^\s\-()?]+ [^\s\-()?]+$/i.test(limpio) ? limpio.replace(' ', '-') : limpio;
}

// ------------------------------------------------------- Pegar una lista --

const PALABRAS = {
  padre: ['padre', 'm'], madre: ['madre', 'f'], pareja: ['pareja', null],
  hijo: ['hijo', 'm'], hija: ['hijo', 'f'], 'hijo/a': ['hijo', null], otro: ['otro', null], otra: ['otro', null],
};
const palabras = (texto) => normalizar(texto).split(/\s+/).filter(Boolean);

/** Dónde acaba el nombre y empiezan los apellidos: en el primero que es de la
 *  familia —«José María Rifá»—, y si no hay ninguno, tras la primera palabra. */
function partirNombre(completo, familia) {
  const trozos = completo.split(/\s+/);
  const suyos = new Set(palabras(apellidosDeFamilia(familia)));
  let corte = trozos.findIndex((t, i) => i > 0 && suyos.has(normalizar(t)));
  if (corte < 0) corte = 1;
  return { nombre: trozos.slice(0, corte).join(' '), apellidos: trozos.slice(corte).join(' ') };
}

/**
 * Una familia por línea: «Pérez Soler: Luis (padre), Marta Soler (madre), Nora
 * (hija)». Un hijo sin apellidos toma los de la familia. Lo que no se entiende
 * vuelve en `dudas`, y no se da por bueno.
 */
export function interpretarLista(texto) {
  const familias = [];
  const dudas = [];
  for (const linea of String(texto || '').split('\n').map((l) => l.trim()).filter(Boolean)) {
    const corte = linea.indexOf(':');
    const nombre = linea.slice(0, corte).trim();
    if (corte < 1 || !nombre || nombre.length > TOPE_DE_FAMILIA) { dudas.push(linea); continue; }
    const miembros = [];
    for (const trozo of linea.slice(corte + 1).split(',').map((t) => t.trim()).filter(Boolean)) {
      const [, quien, dicha] = trozo.match(/^([^()]+?)\s*(?:\(([^()]*)\))?$/) || [];
      const conocida = dicha === undefined ? PALABRAS.otro : PALABRAS[normalizar(dicha).trim()];
      if (!quien || !conocida) { dudas.push(trozo); continue; }
      const [relacion, genero] = conocida;
      const suyo = partirNombre(quien, nombre);
      if (!suyo.apellidos && relacion === 'hijo') suyo.apellidos = apellidosDeFamilia(nombre);
      miembros.push({ ...suyo, relacion, genero });
    }
    if (miembros.length) familias.push({ nombre, miembros });
    else dudas.push(linea);
  }
  return { familias, dudas };
}

const empieza = (corta, larga) => corta.length > 0 && corta.every((p, i) => larga[i] === p);

/**
 * Qué haría falta para guardar una lista: qué familias y personas ya están y
 * cuáles son nuevas. No escribe nada.
 *
 * Con apellidos, dos nombres iguales son la misma persona. Sin ellos no se
 * puede saber —hay dos Marcs en dos familias—, así que solo se reconoce a quien
 * ya esté en esa familia o a quien no esté en ninguna. Un nombre más corto o
 * más largo que el de la ficha («Ana Doral» y «Ana Doral Brun») se propone como
 * el mismo con `parecida`, para que se confirme.
 */
export function planDeLista(datos, familias, circulo) {
  const actuales = familiasDe(datos);
  const gente = (datos.personas || []).filter((p) => estaActivo(p, 'activa'));
  const enAlguna = new Set(actuales.flatMap((f) => f.miembros.map((m) => m.persona_id)));
  const clave = (p) => palabras(nombreCompleto(p)).join(' ');
  const nombradas = new Set(familias.flatMap((f) => f.miembros.map(clave)));
  const deAqui = (p) => ['familia', circulo].includes(p.circulo || 'extendida');
  const vistas = new Map();
  const unica = (lista) => (lista.length === 1 ? lista[0] : null);

  const buscar = (miembro, familia) => {
    const suya = clave(miembro);
    const dentro = (familia?.miembros || []).map((m) => m.persona);
    if (!miembro.apellidos) {
      const igual = unica(dentro.filter((p) => normalizar(p.nombre) === normalizar(miembro.nombre)))
        || unica(gente.filter((p) => deAqui(p) && !enAlguna.has(p.id) && clave(p) === suya));
      if (igual) return { persona: igual };
    } else {
      const igual = unica(gente.filter((p) => clave(p) === suya));
      if (igual) return { persona: igual };
    }
    const mias = suya.split(' ');
    const parecida = unica(gente.filter((p) => {
      if (!deAqui(p) || nombradas.has(clave(p))) return false;
      if (!(p.apellidos && miembro.apellidos) && enAlguna.has(p.id) && !dentro.includes(p)) return false;
      const otras = palabras(nombreCompleto(p));
      return empieza(mias, otras) || empieza(otras, mias);
    }));
    return parecida ? { persona: parecida, parecida: true } : { persona: null };
  };

  return familias.map((familia, i) => {
    const existente = actuales.find((f) => palabras(apellidosDeFamilia(f.nombre)).join(' ') === palabras(apellidosDeFamilia(familia.nombre)).join(' ')
      && normalizar(f.nombre.match(/\(([^)]*)\)/)?.[1]) === normalizar(familia.nombre.match(/\(([^)]*)\)/)?.[1]));
    return {
      nombre: existente?.nombre || nombreDeFamilia(familia.nombre),
      familia: existente || null,
      miembros: familia.miembros.map((miembro) => {
        // La misma persona en dos líneas es un solo hueco compartido: lo que se
        // decida de ella en una vale en la otra.
        const quien = miembro.apellidos ? clave(miembro) : `${i}:${clave(miembro)}`;
        if (!vistas.has(quien)) vistas.set(quien, { ...miembro, ...buscar(miembro, existente) });
        const hueco = vistas.get(quien);
        if (!hueco.genero) hueco.genero = miembro.genero;
        return { hueco, relacion: miembro.relacion };
      }),
    };
  });
}

/** El plan revisado, como cambios para guardar juntos: primero la gente y las
 *  familias, y al final quién está en cada una, que es lo que las necesita. */
export function cambiosDelPlan(plan, circulo, nuevoId) {
  const personas = new Map();
  const familias = [];
  const miembros = new Map();
  const idDe = (hueco) => {
    if (hueco.persona) return hueco.persona.id;
    if (!personas.has(hueco)) {
      personas.set(hueco, {
        tipo: 'persona', id: nuevoId(), campos: {
          nombre: hueco.nombre, apellidos: hueco.apellidos, genero: hueco.genero || null, circulo,
          parentesco: '', tiene_cuenta: 0, rol: null, activa: 1,
        },
      });
    }
    return personas.get(hueco).id;
  };
  for (const { nombre, familia, miembros: suyos } of plan) {
    const familiaId = familia?.id || nuevoId();
    if (!familia) familias.push({ tipo: 'familia', id: familiaId, campos: { nombre, circulo, activo: 1 } });
    for (const { hueco, relacion } of suyos) {
      const personaId = idDe(hueco);
      const id = idDeMiembro(familiaId, personaId);
      miembros.set(id, { tipo: 'familia_miembro', id, campos: { familia_id: familiaId, persona_id: personaId, relacion, activo: 1 } });
    }
  }
  return [...personas.values(), ...familias, ...miembros.values()];
}

/** Toda la gente en grupos para elegirla: cada familia y, al final, quien no
 *  está en ninguna. Primero casa, luego la extendida y los amigos. */
export function gruposDeGente(datos) {
  const circulos = ['familia', 'extendida', 'amigos'];
  const deCirculo = (c) => { const i = circulos.indexOf(c); return i < 0 ? 1 : i; };
  const familias = familiasDe(datos).filter((f) => f.miembros.length)
    .map((f) => ({ id: f.id, nombre: f.nombre, circulo: f.circulo, personas: f.miembros.map((m) => m.persona),
      encabezan: encabezan(f).map((m) => m.persona_id) }))
    .sort((a, b) => deCirculo(a.circulo) - deCirculo(b.circulo));
  const dentro = new Set(familias.flatMap((f) => f.personas.map((p) => p.id)));
  const sueltas = (datos.personas || []).filter((p) => estaActivo(p, 'activa') && !dentro.has(p.id))
    .sort((a, b) => nombreCompleto(a).localeCompare(nombreCompleto(b), 'es'));
  const rotulos = { familia: 'En casa', extendida: 'Familia, sin agrupar', amigos: 'Amigos, sin agrupar' };
  const grupo = (c) => {
    const personas = sueltas.filter((p) => circulos[deCirculo(p.circulo)] === c);
    return personas.length ? [{ id: `sueltas:${c}`, nombre: rotulos[c], circulo: c, personas }] : [];
  };
  return [...grupo('familia'), ...familias, ...grupo('extendida'), ...grupo('amigos')];
}

/** Los mismos grupos, con cada persona en uno solo: la familia que encabeza o,
 *  si no encabeza ninguna, la primera en la que esté. Un grupo puede quedarse
 *  sin nadie, y sigue: su familia se puede elegir entera. */
export function sinRepetirGente(grupos) {
  const sitio = new Map();
  for (const encabezando of [true, false]) {
    for (const g of grupos) {
      for (const { id } of g.personas) {
        if (!sitio.has(id) && (!encabezando || g.encabezan?.includes(id))) sitio.set(id, g.id);
      }
    }
  }
  return grupos.map((g) => ({ ...g, personas: g.personas.filter((p) => sitio.get(p.id) === g.id) }));
}
