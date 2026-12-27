// Letrero de la cabecera: animación al pasar por él y ventana «Acerca de».
// Ver docs/DISENO-GRAFICO.md 18.6.

import { ABOUT, APP_NAME, REPOSITORY_URL, SINOPSIS_PROGRAMA } from '../core/config.js';
import { el } from './ui-kit.js';

const PLAYING = 'is-playing';

/** Reproduce una vez la animación del letrero; si ya está en marcha, la deja acabar. */
function playWordmark(wordmark) {
  if (wordmark.classList.contains(PLAYING)) return;
  const lastLetter = wordmark.lastElementChild;
  wordmark.classList.add(PLAYING);
  const onEnd = (event) => {
    if (event.target !== lastLetter) return;
    wordmark.removeEventListener('animationend', onEnd);
    wordmark.classList.remove(PLAYING);
  };
  wordmark.addEventListener('animationend', onEnd);
}

/** Texto bajo el letrero. `link` es el enlace al repositorio. */
function aboutText(link, loadVersion) {
  const version = el('p', { class: 'about__version', text: APP_NAME });
  loadVersion()
    .then((number) => {
      version.textContent = `${APP_NAME} ${number}`;
    })
    .catch((error) => console.warn(`Could not read the app version: ${error.message}`));
  return el(
    'div',
    { class: 'about__text' },
    version,
    el('p', { text: SINOPSIS_PROGRAMA }),
    el('h2', { class: 'about__credits', text: ABOUT.creditsTitle }),
    el('p', { class: 'about__author', text: ABOUT.author }),
    el('p', { text: ABOUT.role }),
    link,
  );
}

function repositoryLink(openRepository) {
  const link = el('a', { class: 'about__link', href: REPOSITORY_URL, text: REPOSITORY_URL });
  link.addEventListener('click', (event) => {
    // Se abre en el navegador del sistema y la ventana sigue abierta.
    event.preventDefault();
    event.stopPropagation();
    openRepository().catch((error) => console.warn(`Could not open the repository: ${error.message}`));
  });
  return link;
}

/** Abre la ventana en `modalRoot`. La cierra cualquier clic fuera del enlace, Esc, Intro o Espacio. */
function openAbout(wordmark, { modalRoot, loadVersion, openRepository }) {
  const previous = document.activeElement;
  const bigWordmark = wordmark.cloneNode(true);
  bigWordmark.setAttribute('class', 'wordmark about__wordmark');
  const link = repositoryLink(openRepository);
  const dialog = el(
    'div',
    { class: 'modal about', role: 'dialog', 'aria-modal': 'true', 'aria-label': `About ${APP_NAME}`, tabindex: '-1' },
    bigWordmark,
    aboutText(link, loadVersion),
  );
  const backdrop = el('div', { class: 'modal-backdrop about-backdrop' }, dialog);
  let closing = false;

  async function close() {
    if (closing) return;
    closing = true;
    backdrop.classList.remove('is-open');
    await Promise.allSettled(backdrop.getAnimations().map((animation) => animation.finished));
    backdrop.remove();
    previous.focus();
  }

  backdrop.addEventListener('click', close);
  dialog.addEventListener('keydown', (event) => {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    // El foco no sale de la ventana y las teclas no llegan a los atajos del programa.
    if (!['Escape', 'Enter', ' ', 'Tab'].includes(event.key)) return;
    // Intro en el enlace lo abre.
    if (event.key === 'Enter' && event.target === link) return;
    event.preventDefault();
    if (event.key === 'Tab') link.focus();
    else if (!event.repeat) close();
  });

  modalRoot.append(backdrop);
  // Leer la geometría fija el estado inicial: sin ello no habría transición de entrada.
  void backdrop.offsetWidth;
  backdrop.classList.add('is-open');
  dialog.focus();
  playWordmark(bigWordmark);
}

export function mount(trigger, options) {
  const wordmark = trigger.querySelector('.wordmark');
  trigger.addEventListener('pointerenter', () => playWordmark(wordmark));
  // El clic no se lleva el foco: al cerrar se sigue donde se estaba y Espacio reproduce.
  trigger.addEventListener('mousedown', (event) => event.preventDefault());
  trigger.addEventListener('click', () => openAbout(wordmark, options));
}
