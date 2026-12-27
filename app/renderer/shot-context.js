// El shotlist tal como saldrá, alrededor del plano actual: el anterior, el actual y el siguiente.
// Ver docs/DISENO-GRAFICO.md 18.3.

import { el } from './ui-kit.js';
import { splitPreview } from './output-panel.js';

/**
 * Líneas del anterior, el actual y el siguiente, sin su número: `{ number, current, segments }`.
 * `segments` es null si el plano no tiene nada escrito. `text` es la salida de buildShotlist.
 */
export function contextLines(text, shots, number) {
  const index = shots.findIndex((shot) => shot.number === number);
  const near = shots.slice(Math.max(index - 1, 0), index + 2);
  const blocks = splitPreview(text, shots, number);
  return near
    .filter((shot) => !shot.interview)
    .map((shot) => {
      const written = shot.size !== '' || shot.movement !== '' || shot.description.trim() !== '';
      const block = blocks.find((item) => item.number === shot.number);
      const [first, ...rest] = block.segments;
      const body = { ...first, text: first.text.replace(/^\d+\. /, '') };
      return {
        number: shot.number,
        current: shot.number === number,
        segments: written ? [body, ...rest] : null,
      };
    });
}

export function mount(root, { onSelect }) {
  const list = el('ol', { class: 'shot-context__list', 'aria-label': 'Shotlist around this shot' });
  root.append(list);

  function renderLine(line) {
    const body = el('span', { class: 'shot-context__text' });
    if (line.segments === null) body.append('Pending');
    else {
      for (const segment of line.segments) {
        body.append(
          segment.missing
            ? el('span', { class: 'preview__missing', text: segment.text })
            : segment.text,
        );
      }
    }
    const item = el(
      line.current ? 'div' : 'button',
      line.current
        ? { class: 'shot-context__line', 'aria-current': 'true' }
        : { class: 'shot-context__line', type: 'button' },
      el('span', { class: 'shot-context__number', text: `${line.number}.` }),
      body,
    );
    item.classList.toggle('is-current', line.current);
    item.classList.toggle('is-pending', line.segments === null);
    if (!line.current) item.addEventListener('click', () => onSelect(line.number));
    return el('li', {}, item);
  }

  return {
    // Sin líneas en una entrevista: su sitio lo ocupan la traducción y el original.
    update({ text, shots, number }) {
      const current = shots.find((shot) => shot.number === number);
      root.hidden = current.interview;
      list.replaceChildren(
        ...(current.interview ? [] : contextLines(text, shots, number).map(renderLine)),
      );
    },
  };
}
