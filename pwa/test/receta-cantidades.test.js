import test from 'node:test';
import assert from 'node:assert/strict';
import { cantidadEnProporcion, ingredientesEnProporcion, lineaEnProporcion, notaConCuando } from '../publico/js/receta-cantidades.js';

test('la cantidad de un ingrediente cambia esté donde esté, y lo demás se queda', () => {
  const casos = [
    ['Patatas, 5 kg (peladas; 1 kg por cada 8 personas)', 'Patatas, 2,5 kg (peladas; 1 kg por cada 8 personas)'],
    ['Leche entera, 1,5 l', 'Leche entera, 750 ml'],
    ['Nata para cocinar 35 % MG, 750 ml', 'Nata para cocinar 35 % MG, 375 ml'],
    ['Ajo, 6 dientes (chafados)', 'Ajo, 3 dientes (chafados)'],
    ['Sal fina, 5 cdtas', 'Sal fina, 2,5 cdtas'],
    ['Pimienta, 2 cdtas', 'Pimienta, 1 cdta'],
    ['Nuez moscada (rallada)', 'Nuez moscada (rallada)'],
    ['600 g de pechuga', '300 g de pechuga'],
    ['600g de pechuga', '300g de pechuga'],
    ['1 calabaza mediana', '1/2 calabaza mediana'],
    ['Harina 200 g', 'Harina 100 g'],
    ['2 a 3 litros de caldo', '1 a 1,5 litros de caldo'],
    ['Aceite, sal y pimienta', 'Aceite, sal y pimienta'],
    ['Ramitas de tomillo, 15', 'Ramitas de tomillo, 8'],
  ];
  for (const [antes, despues] of casos) assert.equal(lineaEnProporcion(antes, 0.5), despues);
  assert.equal(lineaEnProporcion('1 cebolla', 3), '3 cebollas');
  assert.equal(lineaEnProporcion('1/2 limón', 2), '1 limón');
  assert.equal(lineaEnProporcion('Nata, 750 ml', 2), 'Nata, 1,5 l');
  assert.equal(ingredientesEnProporcion('6 huevos\n\nSal', 1.5), '9 huevos\n\nSal');
  assert.equal(ingredientesEnProporcion('0,333 kg', 1), '0,333 kg');
});

test('lo del menú se ajusta por partes, y los recipientes van enteros', () => {
  assert.equal(cantidadEnProporcion('5 kg de patata, 2 fuentes', 0.5), '2,5 kg de patata, 1 fuente');
  assert.equal(cantidadEnProporcion('5 kg de patata, 2 fuentes', 0.75), '3,75 kg de patata, 2 fuentes');
  assert.equal(cantidadEnProporcion('9 a 10 litros', 0.5), '4,5 a 5 litros');
  assert.equal(cantidadEnProporcion('1 fuente', 1.5), '2 fuentes');
  assert.equal(cantidadEnProporcion('Orientativo', 0.5), 'Orientativo');
  assert.equal(cantidadEnProporcion('', 2), '');
});

test('cuándo se hace va a la nota del plato una sola vez', () => {
  assert.equal(notaConCuando('', '', 'La víspera'), 'La víspera');
  assert.equal(notaConCuando('La víspera. En la fuente grande', 'La víspera', 'Dos días antes'), 'Dos días antes. En la fuente grande');
  assert.equal(notaConCuando('En la fuente grande', '', 'La víspera.'), 'La víspera. En la fuente grande');
  assert.equal(notaConCuando('Dejarlo la víspera', 'x', ''), 'Dejarlo la víspera');
  assert.equal(notaConCuando('Es para la víspera', '', 'la víspera'), 'Es para la víspera');
});
