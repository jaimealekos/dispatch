// Pruebas del módulo filmstrip: funciones puras y marca de plano en proceso.
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { createShots, setInterview, updateShot } from '../core/shot-model.js';
import { cardAriaLabel, nextIndexForKey, speakerLabel, textLines, mount as mountFilmstrip } from '../renderer/filmstrip.js';

// Plano mínimo con los campos que usa cardAriaLabel.
function makeShot(overrides = {}) {
  return { number: 1, startFrame: 0, endFrame: 100, interview: false, ...overrides };
}

test('cardAriaLabel describe un plano con la duración en segundos y un decimal', () => {
  const shot = makeShot({ number: 12, startFrame: 0, endFrame: 105 });
  assert.equal(cardAriaLabel(shot, 25, false, 0), 'Shot 12, 4.2 seconds, incomplete');
});

test('cardAriaLabel describe una entrevista con soundbite y segundos redondeados', () => {
  const shot = makeShot({ number: 24, startFrame: 100, endFrame: 684, interview: true });
  assert.equal(cardAriaLabel(shot, 25, true, 1), 'Shot 24, soundbite 1, 23 seconds, complete');
});

test('nextIndexForKey respeta los topes en 0 y n-1', () => {
  assert.equal(nextIndexForKey('ArrowRight', 0, 3), 1);
  assert.equal(nextIndexForKey('ArrowRight', 2, 3), 2);
  assert.equal(nextIndexForKey('ArrowLeft', 0, 3), 0);
  assert.equal(nextIndexForKey('ArrowLeft', 2, 3), 1);
});

test('nextIndexForKey salta al primero y al último con Home y End', () => {
  assert.equal(nextIndexForKey('Home', 2, 5), 0);
  assert.equal(nextIndexForKey('End', 1, 5), 4);
});

test('nextIndexForKey devuelve null si la tecla no navega o no hay planos', () => {
  assert.equal(nextIndexForKey('a', 1, 5), null);
  assert.equal(nextIndexForKey('Enter', 0, 3), null);
  assert.equal(nextIndexForKey('ArrowRight', 0, 0), null);
  assert.equal(nextIndexForKey('Home', 0, 0), null);
});

test('el módulo se importa en Node sin lanzar', () => {
  assert.equal(typeof cardAriaLabel, 'function');
  assert.equal(typeof nextIndexForKey, 'function');
});

// --- Marca de plano en proceso (15.2.3), con un DOM mínimo ----------------

class Node {
  constructor(tag) {
    this.tag = tag;
    this.children = [];
    this.attributes = new Map();
    this._classes = new Set();
    this._listeners = new Map();
    this.hidden = false;
    this.value = '';
    this.style = {};
    const classes = this._classes;
    this.classList = {
      add: (name) => classes.add(name),
      remove: (name) => classes.delete(name),
      toggle: (name, force) => {
        const on = force === undefined ? !classes.has(name) : Boolean(force);
        if (on) classes.add(name);
        else classes.delete(name);
        return on;
      },
      contains: (name) => classes.has(name),
    };
  }

  set className(value) {
    this._classes.clear();
    for (const name of String(value).split(/\s+/).filter(Boolean)) this._classes.add(name);
  }

  get className() {
    return [...this._classes].join(' ');
  }

  set textContent(value) {
    this.children = [];
    this._text = String(value);
  }

  get textContent() {
    return this._text ?? '';
  }

  append(...nodes) {
    this.children.push(...nodes);
  }

  appendChild(node) {
    this.children.push(node);
    return node;
  }

  insertBefore(node, reference) {
    const index = this.children.indexOf(reference);
    if (index < 0) this.children.push(node);
    else this.children.splice(index, 0, node);
    return node;
  }

  setAttribute(name, value) {
    this.attributes.set(name, String(value));
    if (name === 'class') this.className = value;
    if (name === 'id') this.id = String(value);
  }

  getAttribute(name) {
    return this.attributes.get(name) ?? null;
  }

  removeAttribute(name) {
    this.attributes.delete(name);
  }

  addEventListener(type, handler) {
    if (!this._listeners.has(type)) this._listeners.set(type, new Set());
    this._listeners.get(type).add(handler);
  }

  removeEventListener(type, handler) {
    this._listeners.get(type)?.delete(handler);
  }

  remove() {}

  focus() {}

  scrollIntoView() {}

  querySelector() {
    return null;
  }
}

function fakeDocument() {
  return {
    body: new Node('body'),
    activeElement: null,
    createElement: (tag) => new Node(tag),
    createElementNS: (_ns, tag) => new Node(tag),
    createTextNode: (text) => ({ textContent: String(text) }),
    addEventListener() {},
    removeEventListener() {},
  };
}

// Nodos con la clase indicada, en orden de aparición.
function collectByClass(node, className, found = []) {
  if (node._classes?.has(className)) found.push(node);
  for (const child of node.children ?? []) collectByClass(child, className, found);
  return found;
}

test('cardAriaLabel añade el sufijo del plano en proceso', () => {
  const shot = makeShot({ number: 24, startFrame: 100, endFrame: 684, interview: true });
  assert.equal(
    cardAriaLabel(shot, 25, true, 1, 'translating'),
    'Shot 24, soundbite 1, 23 seconds, complete, translating',
  );
});

test('cardAriaLabel añade el sufijo de entrevista sin transcribir', () => {
  const shot = makeShot({ number: 28, startFrame: 100, endFrame: 625, interview: true });
  assert.equal(
    cardAriaLabel(shot, 25, false, 1, null, true),
    'Shot 28, soundbite 1, 21 seconds, incomplete, not transcribed',
  );
});

test('setProcessing pone y quita is-processing y el sufijo del aria-label', () => {
  globalThis.document = fakeDocument();
  const root = new Node('div');
  const filmstrip = mountFilmstrip(root, { onSelect: () => {} });
  filmstrip.setShots(
    createShots([
      { startFrame: 0, endFrame: 100 },
      { startFrame: 100, endFrame: 200 },
      { startFrame: 200, endFrame: 300 },
      { startFrame: 300, endFrame: 350 },
    ]),
    25,
    350,
  );

  const cards = collectByClass(root, 'shot-card');
  assert.equal(cards.length, 4);
  const card = cards[3];
  assert.equal(collectByClass(card, 'shot-card__spinner').length, 1);

  filmstrip.setProcessing(4, 'transcribing');
  assert.equal(card.classList.contains('is-processing'), true);
  assert.equal(card.getAttribute('aria-label'), 'Shot 4, 2.0 seconds, incomplete, transcribing');

  filmstrip.setProcessing(4, 'translating');
  assert.equal(card.getAttribute('aria-label'), 'Shot 4, 2.0 seconds, incomplete, translating');
  assert.equal(cards[0].classList.contains('is-processing'), false);

  filmstrip.setProcessing(null, null);
  assert.equal(card.classList.contains('is-processing'), false);
  assert.equal(card.getAttribute('aria-label'), 'Shot 4, 2.0 seconds, incomplete');
});

// --- Marca is-untranscribed (17.11) y miniaturas para el selector (17.5) ---

function untranscribedShots() {
  const shots = createShots([
    { startFrame: 0, endFrame: 100 },
    { startFrame: 100, endFrame: 200 },
    { startFrame: 200, endFrame: 300 },
    { startFrame: 300, endFrame: 400 },
  ]);
  return setInterview(shots, 3, true);
}

test('una entrevista sin Original lleva is-untranscribed y el sufijo del aria-label', () => {
  globalThis.document = fakeDocument();
  const root = new Node('div');
  const filmstrip = mountFilmstrip(root, { onSelect: () => {} });
  filmstrip.setShots(untranscribedShots(), 25, 400);

  const cards = collectByClass(root, 'shot-card');
  assert.equal(cards[2].classList.contains('is-untranscribed'), true);
  assert.equal(cards[1].classList.contains('is-untranscribed'), false);
  assert.equal(
    cards[2].getAttribute('aria-label'),
    'Shot 3, soundbite 1, 4 seconds, incomplete, not transcribed',
  );
});

test('con Original, en proceso o en espera desaparece is-untranscribed', () => {
  globalThis.document = fakeDocument();
  const root = new Node('div');
  const filmstrip = mountFilmstrip(root, { onSelect: () => {} });
  let shots = untranscribedShots();
  filmstrip.setShots(shots, 25, 400);
  const card = collectByClass(root, 'shot-card')[2];

  filmstrip.setProcessing(3, 'transcribing');
  assert.equal(card.classList.contains('is-untranscribed'), false);
  filmstrip.setProcessing(null, null);
  assert.equal(card.classList.contains('is-untranscribed'), true);

  filmstrip.setQueued([3]);
  assert.equal(card.classList.contains('is-untranscribed'), false);
  filmstrip.setQueued([]);
  assert.equal(card.classList.contains('is-untranscribed'), true);

  shots = updateShot(shots, 3, { soundbite: { original: 'Hola' } });
  filmstrip.refreshStatus(shots);
  assert.equal(card.classList.contains('is-untranscribed'), false);
  assert.equal(
    card.getAttribute('aria-label'),
    'Shot 3, soundbite 1, 4 seconds, incomplete',
  );
});

test('las miniaturas cargadas se leen y se anuncian a quien se suscribe', () => {
  globalThis.document = fakeDocument();
  const root = new Node('div');
  const filmstrip = mountFilmstrip(root, { onSelect: () => {} });
  filmstrip.setShots(untranscribedShots(), 25, 400);

  const seen = [];
  const unsubscribe = filmstrip.thumbnails.subscribe((number, url) => seen.push([number, url]));
  assert.equal(filmstrip.thumbnails.get(1), undefined);

  filmstrip.setThumbnail(1, 'data:image/png;base64,AAA');
  assert.equal(filmstrip.thumbnails.get(1), 'data:image/png;base64,AAA');
  assert.deepEqual(seen, [[1, 'data:image/png;base64,AAA']]);

  unsubscribe();
  filmstrip.setThumbnail(2, 'data:image/png;base64,BBB');
  assert.deepEqual(seen, [[1, 'data:image/png;base64,AAA']]);
  assert.equal(filmstrip.thumbnails.get(2), 'data:image/png;base64,BBB');
});

// --- Escala de tiempo y pista de texto (18.4) -----------------------------

test('cada plano ocupa su sitio y su ancho en el tiempo', () => {
  globalThis.document = fakeDocument();
  const root = new Node('div');
  const filmstrip = mountFilmstrip(root, { onSelect: () => {} });
  filmstrip.setShots(untranscribedShots(), 25, 800);

  const card = collectByClass(root, 'shot-card')[2];
  assert.equal(card.style.left, '25%');
  assert.equal(card.style.width, '12.5%');
});

test('textLines crece con lo escrito, con tope, y es 0 sin texto', () => {
  assert.equal(textLines(makeShot({ description: '  ' })), 0);
  assert.equal(textLines(makeShot({ description: 'Police' })), 1);
  assert.equal(textLines(makeShot({ description: 'x'.repeat(500) })), 5);
  const soundbite = { name: 'Ana', profession: '', translation: '', original: 'x'.repeat(20) };
  assert.equal(textLines(makeShot({ interview: true, soundbite })), 2);
});

test('speakerLabel une nombre y profesión, y calla en los planos de imagen', () => {
  const soundbite = { name: 'Ana', profession: 'Farmer' };
  assert.equal(speakerLabel(makeShot({ interview: true, soundbite })), 'Ana, Farmer');
  assert.equal(speakerLabel(makeShot({ interview: true, soundbite: { name: 'Ana' } })), 'Ana');
  assert.equal(speakerLabel(makeShot({ soundbite })), '');
});

test('la pista de texto se llena al anotar', () => {
  globalThis.document = fakeDocument();
  const root = new Node('div');
  const filmstrip = mountFilmstrip(root, { onSelect: () => {} });
  const shots = untranscribedShots();
  filmstrip.setShots(shots, 25, 400);
  const card = collectByClass(root, 'shot-card')[0];
  assert.equal(collectByClass(card, 'shot-card__line').length, 0);

  filmstrip.refreshStatus(updateShot(shots, 1, { description: 'Police officers block the street' }));
  assert.equal(collectByClass(card, 'shot-card__line').length, 2);
});

test('la flecha derecha pasa al plano siguiente, sin saltarse ninguno', () => {
  const selected = [];
  globalThis.document = fakeDocument();
  const root = new Node('div');
  const filmstrip = mountFilmstrip(root, { onSelect: (number) => selected.push(number) });
  filmstrip.setShots(untranscribedShots(), 25, 400);
  const [list] = collectByClass(root, 'filmstrip__list');
  for (const key of ['ArrowRight', 'ArrowRight', 'ArrowLeft']) {
    for (const handler of list._listeners.get('keydown')) handler({ key, preventDefault() {} });
  }
  assert.deepEqual(selected, [2, 3, 2]);
});
