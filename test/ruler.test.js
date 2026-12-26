// Pruebas de la regla de tiempo.
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { rulerLabel, rulerTicks } from '../core/ruler.js';

test('rulerLabel escribe minutos y segundos, y horas solo si las hay', () => {
  assert.equal(rulerLabel(0), '0:00');
  assert.equal(rulerLabel(90), '1:30');
  assert.equal(rulerLabel(3700), '1:01:40');
});

test('rulerTicks elige un paso con doce rótulos como mucho', () => {
  const labels = rulerTicks(286).filter((tick) => tick.label !== null);
  assert.deepEqual(labels.slice(0, 3).map((tick) => tick.label), ['0:00', '0:30', '1:00']);
  assert.ok(labels.length <= 12);
});

test('rulerTicks intercala cuatro marcas menores y no pasa del final', () => {
  const ticks = rulerTicks(286);
  assert.equal(ticks.findIndex((tick, index) => index > 0 && tick.label !== null), 5);
  assert.ok(ticks.every((tick) => tick.seconds < 286));
});

test('una regla más ancha que la ventana lleva más rótulos', () => {
  const count = (spread) => rulerTicks(600, spread).filter((tick) => tick.label !== null).length;
  assert.ok(count(3) > count(1));
});

test('sin duración no hay marcas', () => {
  assert.deepEqual(rulerTicks(0), []);
  assert.deepEqual(rulerTicks(Number.NaN), []);
});
