/** Esperar a la IA cambiando de aplicación por medio. */

import test from 'node:test';
import assert from 'node:assert/strict';

import { esperarEncargo } from '../publico/js/encargo.js';

const pantalla = () => {
  const documento = Object.assign(new EventTarget(), { visibilityState: 'visible' });
  const poner = (estado) => { documento.visibilityState = estado; documento.dispatchEvent(new Event('visibilitychange')); };
  return { documento, irse: () => poner('hidden'), volver: () => poner('visible') };
};
const unRato = () => new Promise((r) => setTimeout(r, 15));
const cortada = () => new TypeError('Load failed');

test('cortada al irse, al volver se pide con el mismo identificador hasta que esté', async () => {
  const { documento, irse, volver } = pantalla();
  const vistos = [];
  let cortar;
  const pedir = (id) => {
    vistos.push(id);
    if (vistos.length === 1) return new Promise((_, no) => { cortar = no; });
    return Promise.resolve(vistos.length < 4 ? { en_marcha: true } : { pasos: ['Uno'] });
  };
  const espera = esperarEncargo(pedir, { documento, pausa: 1, hayRed: () => true });
  irse();
  cortar(cortada());
  await unRato();
  assert.equal(vistos.length, 1, 'detrás no insiste');
  volver();
  assert.deepEqual(await espera, { pasos: ['Uno'] });
  assert.equal(new Set(vistos).size, 1);
});

test('si iOS deja la petición colgada, al volver también llega', async () => {
  const { documento, irse, volver } = pantalla();
  let veces = 0;
  const espera = esperarEncargo(() => (++veces === 1 ? new Promise(() => {}) : Promise.resolve({ pasos: [] })), { documento, pausa: 1 });
  irse();
  volver();
  assert.deepEqual(await espera, { pasos: [] });
});

test('un no del servidor termina, y sin red desde el principio también', async () => {
  const { documento } = pantalla();
  let veces = 0;
  const no = Object.assign(new Error('demasiadas'), { estado: 409 });
  await assert.rejects(esperarEncargo(async () => { veces += 1; throw no; }, { documento, pausa: 1 }), /demasiadas/);
  await assert.rejects(esperarEncargo(async () => { veces += 1; throw cortada(); }, { documento, pausa: 1, hayRed: () => false }), /Load/);
  assert.equal(veces, 2);
  await assert.rejects(esperarEncargo(async () => { veces += 1; throw cortada(); }, { documento, pausa: 1, hayRed: () => true }), /Load/);
  assert.equal(veces, 8, 'con red insiste cinco veces más');
});
