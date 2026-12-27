// Regla de tiempo de la mesa de montaje: dónde van las marcas y qué rótulo llevan.

// Separaciones posibles entre rótulos, en segundos.
const MAJOR_STEPS = [5, 10, 15, 30, 60, 120, 300, 600, 1800, 3600];

// Rótulos que caben como máximo por cada ancho de ventana de la regla.
const MAX_LABELS = 12;

// Marcas menores en que se divide el hueco entre dos rótulos.
const MINOR_PER_MAJOR = 5;

/** Rótulo de la regla: 90 → `1:30`; 3700 → `1:01:40`. */
export function rulerLabel(seconds) {
  const pad = (value) => String(value).padStart(2, '0');
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor(seconds / 60) % 60;
  const rest = pad(seconds % 60);
  return hours > 0 ? `${hours}:${pad(minutes)}:${rest}` : `${minutes}:${rest}`;
}

/**
 * Marcas de una regla de `totalSeconds`: `{ seconds, label }`, con `label` null en las menores.
 * `spread` es cuántas veces el ancho visible ocupa la regla (1 si no se desplaza).
 */
export function rulerTicks(totalSeconds, spread = 1) {
  if (!(totalSeconds > 0)) return [];
  const limit = MAX_LABELS * Math.max(spread, 1);
  const major =
    MAJOR_STEPS.find((step) => totalSeconds / step <= limit) ?? MAJOR_STEPS[MAJOR_STEPS.length - 1];
  const minor = major / MINOR_PER_MAJOR;
  const ticks = [];
  for (let index = 0; index * minor < totalSeconds; index += 1) {
    const seconds = index * minor;
    ticks.push({ seconds, label: index % MINOR_PER_MAJOR === 0 ? rulerLabel(seconds) : null });
  }
  return ticks;
}
