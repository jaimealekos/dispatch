// Pruebas del contexto del shotlist alrededor del plano actual.
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { createShots, setInterview, updateShot } from '../core/shot-model.js';
import { buildShotlist } from '../core/shotlist-format.js';
import { contextLines } from '../renderer/shot-context.js';

const HEADER = { location: 'MADRID, SPAIN', date: 'MARCH 11, 2026', source: 'AFPTV' };

function linesAt(shots, number) {
  return contextLines(buildShotlist({ header: HEADER, shots, fps: 25 }, { strict: false }), shots, number);
}

function textOf(line) {
  return line.segments.map((segment) => segment.text).join('').trim();
}

function fourShots() {
  const cuts = [0, 100, 200, 300].map((startFrame) => ({ startFrame, endFrame: startFrame + 100 }));
  return updateShot(createShots(cuts), 2, { size: 'Wide shot', description: 'Police' });
}

test('da el anterior, el actual y el siguiente tal como salen en el fichero', () => {
  const lines = linesAt(fourShots(), 2);
  assert.deepEqual(lines.map((line) => line.number), [1, 2, 3]);
  assert.deepEqual(lines.map((line) => line.current), [false, true, false]);
  assert.equal(textOf(lines[1]), 'Wide shot - Police');
});

test('un plano sin nada escrito queda pendiente; a medias, marca lo que falta', () => {
  const lines = linesAt(updateShot(fourShots(), 1, { size: 'Mid shot' }), 2);
  assert.equal(textOf(lines[0]), 'Mid shot - [DESCRIPTION]');
  assert.equal(lines[0].segments.some((segment) => segment.missing), true);
  assert.equal(lines[2].segments, null);
});

test('en los extremos y junto a las entrevistas hay menos líneas', () => {
  const shots = setInterview(fourShots(), 3, true);
  assert.deepEqual(linesAt(shots, 1).map((line) => line.number), [1, 2]);
  assert.deepEqual(linesAt(shots, 2).map((line) => line.number), [1, 2]);
});

test('un plano con solo el movimiento no está pendiente', () => {
  const lines = linesAt(updateShot(fourShots(), 1, { movement: 'Pan left' }), 2);
  assert.match(textOf(lines[0]), /pan left/);
});
