// Flujo de guardado: autoguardado del borrador y Generate (validar, sobrescribir
// si hace falta, escribir el .txt y avisar).

import { buildShotlist } from '../core/shotlist-format.js';
import { nextPending, validateForExport } from '../core/shot-model.js';
import { headerErrors } from './setup-panel.js';
import { bannerCopy, confirmOverwrite } from './feedback.js';
import { textName, videoBase, folderOf, loadToken } from './state.js';

// Crea el flujo de guardado. `ctx` lo monta app.js.
export function createGenerateFlow(ctx) {
  const { state, dsw, banner, toasts, progressPanel } = ctx;
  let autosaveTimer = null;
  let busy = false;
  // Título del último aviso de guardado: solo ese se retira al guardar bien.
  let failureTitle = null;

  // Autoguardado del borrador con retardo tras el último cambio.
  function scheduleAutosave() {
    if (!state.video.path || state.shots.length === 0) return;
    if (autosaveTimer !== null) clearTimeout(autosaveTimer);
    autosaveTimer = setTimeout(() => {
      autosaveTimer = null;
      saveDraft();
    }, ctx.autosaveDelay);
  }

  // Guarda ya lo que esperaba al retardo: antes de otra carga y al cerrar.
  function flushAutosave() {
    if (autosaveTimer === null) return;
    clearTimeout(autosaveTimer);
    autosaveTimer = null;
    saveDraft();
  }

  async function saveDraft() {
    try {
      await dsw.saveDraft(state.video.path, ctx.buildDraft());
      clearFailure('draft-save-failed');
    } catch (error) {
      console.warn(`Could not save the draft: ${error.message}`);
      const copy = bannerCopy('draft-save-failed', { detail: error.message });
      if (isShowing(copy.title)) return;
      failureTitle = copy.title;
      banner.showWarning({ title: copy.title, detail: copy.detail });
    }
  }

  function isShowing(title) {
    return ctx.bannerRegion.querySelector('.banner__title')?.textContent === title;
  }

  // Retira el aviso de un fallo ya resuelto; los de otros flujos no se tocan. El de
  // borrador solo lo retira un borrador guardado; el de Generate, un shotlist guardado.
  function clearFailure(kind) {
    if (failureTitle === null) return;
    const isDraftFailure = failureTitle === bannerCopy('draft-save-failed').title;
    if (isDraftFailure !== (kind === 'draft-save-failed')) return;
    if (isShowing(failureTitle)) banner.clear();
    failureTitle = null;
  }

  function showGenerateError(copy) {
    failureTitle = copy.title;
    banner.showError({ ...copy, action: { label: 'Dismiss', onClick: () => banner.clear() } });
  }

  // Generate: si faltan datos, señala y enfoca; si no, escribe y ofrece la carpeta.
  async function generate() {
    if (busy || !state.video.path || !state.xml.parsed || state.shots.length === 0) return;

    const headerProblems = headerErrors(state.header);
    const validation = validateForExport(state.shots);
    if (!validation.ok || Object.keys(headerProblems).length > 0) {
      state.showErrors = true;
      ctx.refreshAll();
      focusFirstProblem(headerProblems, validation.problems);
      return;
    }

    // Si se carga otro vídeo a mitad, no se escribe nada en el nuevo.
    const token = loadToken(state);
    const { path: videoPath, name: videoName } = state.video;
    busy = true;
    progressPanel.setBusy(true);
    try {
      if (await dsw.shotlistExists(videoPath)) {
        if (loadToken(state) !== token) return;
        const replace = await confirmOverwrite(ctx.modalRoot, {
          fileName: textName(videoName),
          folder: folderOf(videoPath),
        });
        if (!replace) return;
      }
      if (loadToken(state) !== token) return;

      const text = buildShotlist(
        { header: state.header, shots: state.shots, fps: ctx.fps() },
        { strict: true },
      );
      const written = await dsw.writeShotlist(videoPath, text);
      clearFailure('save-failed');
      toasts.show({
        kind: 'success',
        title: 'Shotlist saved',
        detail: textName(videoName),
        action: { label: 'Show in folder', icon: 'folder', onClick: () => dsw.showInFolder(written) },
      });
    } catch (error) {
      showGenerateError(
        bannerCopy('save-failed', {
          name: videoBase(videoName),
          detail: error.message,
          folder: folderOf(videoPath),
        }),
      );
    } finally {
      busy = false;
      progressPanel.setBusy(false);
    }
  }

  // Primer plano pendiente; si no hay, el primer campo de cabecera vacío; y si tampoco,
  // un aviso con el motivo.
  function focusFirstProblem(headerProblems, problems) {
    const pending = nextPending(state.shots, state.selected);
    if (pending !== null) {
      state.selected = pending;
      ctx.player.selectShot(pending);
      ctx.refreshAll();
      ctx.editor.focusFirstMissing();
      return;
    }
    if (Object.keys(headerProblems).length > 0) {
      ctx.headerFields.focusFirstEmpty();
      return;
    }
    showGenerateError(bannerCopy('invalid-shotlist', { detail: problems.join(' ') }));
  }

  return { scheduleAutosave, flushAutosave, generate };
}
