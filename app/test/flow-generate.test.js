// Pruebas del flujo de guardado: autoguardado, avisos y Generate con dependencias falsas.
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { createShots, updateShot } from '../core/shot-model.js';
import { createGenerateFlow } from '../renderer/flow-generate.js';

const HEADER = { location: 'MADRID, SPAIN', date: 'November 7, 2023', source: 'JAIME' };

function harness({ saveDraft = async () => {}, exists = async () => false, write } = {}) {
  const shots = updateShot(createShots([{ startFrame: 0, endFrame: 50 }]), 1, {
    size: 'Wide shot',
    description: 'People march',
  });
  const state = {
    shots,
    selected: 1,
    showErrors: false,
    header: { ...HEADER },
    video: { path: 'C:\\v\\a.mp4', name: 'a.mp4' },
    xml: { path: 'a.xml', parsed: { fps: 25 } },
    loadId: 1,
  };
  const saved = [];
  const written = [];
  const toasts = [];
  let shown = null;
  const flow = createGenerateFlow({
    state,
    dsw: {
      saveDraft: async (path, draft) => {
        saved.push([path, draft]);
        return saveDraft();
      },
      shotlistExists: () => exists(state),
      writeShotlist: async (path, text) => {
        if (write) await write();
        written.push([path, text]);
        return path;
      },
    },
    banner: {
      showWarning: (o) => { shown = o.title; },
      showError: (o) => { shown = o.title; },
      clear: () => { shown = null; },
    },
    bannerRegion: { querySelector: () => (shown === null ? null : { textContent: shown }) },
    toasts: { show: (o) => toasts.push(o) },
    progressPanel: { setBusy() {} },
    refreshAll() {},
    fps: () => 25,
    buildDraft: () => ({ shots: state.shots.length }),
    autosaveDelay: 60000,
  });
  return { flow, state, saved, written, toasts, shown: () => shown, dismiss: () => { shown = null; } };
}

const settle = () => new Promise((resolve) => setImmediate(resolve));

test('flushAutosave guarda ya lo pendiente, una sola vez, y nada si no hay cambios', async () => {
  const h = harness();
  h.flow.flushAutosave();
  assert.equal(h.saved.length, 0);
  h.flow.scheduleAutosave();
  h.flow.flushAutosave();
  h.flow.flushAutosave();
  assert.deepEqual(h.saved, [['C:\\v\\a.mp4', { shots: 1 }]]);
});

test('sin planos no se programa el autoguardado: borraría las anotaciones', () => {
  const h = harness();
  h.state.shots = [];
  h.flow.scheduleAutosave();
  h.flow.flushAutosave();
  assert.equal(h.saved.length, 0);
});

test('un autoguardado fallido avisa y el siguiente correcto retira el aviso', async () => {
  let fail = true;
  const h = harness({
    saveDraft: async () => {
      if (fail) throw new Error('Disk full.');
    },
  });
  h.flow.scheduleAutosave();
  h.flow.flushAutosave();
  await settle();
  assert.equal(h.shown(), "Couldn't save your annotations.");
  fail = false;
  h.flow.scheduleAutosave();
  h.flow.flushAutosave();
  await settle();
  assert.equal(h.shown(), null);
});

test('generate: si se carga otro vídeo a mitad no escribe nada', async () => {
  const h = harness({
    exists: async (state) => {
      state.loadId += 1;
      return false;
    },
  });
  await h.flow.generate();
  assert.equal(h.written.length, 0);
  assert.equal(h.toasts.length, 0);
});

test('generate: guardar bien retira el error del intento anterior', async () => {
  let fail = true;
  const h = harness({
    write: async () => {
      if (fail) throw new Error('Access denied.');
    },
  });
  await h.flow.generate();
  assert.match(h.shown(), /Couldn't save "a\.txt"/);
  fail = false;
  await h.flow.generate();
  assert.equal(h.shown(), null);
  assert.equal(h.written.length, 1);
});

test('si el aviso de guardado se cerró, otro fallo lo vuelve a mostrar', async () => {
  const h = harness({ saveDraft: async () => { throw new Error('disk full'); } });
  h.flow.scheduleAutosave();
  h.flow.flushAutosave();
  await settle();
  const title = h.shown();
  assert.notEqual(title, null);
  h.dismiss();
  h.flow.scheduleAutosave();
  h.flow.flushAutosave();
  await settle();
  assert.equal(h.shown(), title);
});
