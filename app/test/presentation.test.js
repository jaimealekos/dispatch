// El README guarda la sinopsis, el desarrollo y el letrero de forma que se puedan extraer.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DESARROLLO_PROGRAMA, SINOPSIS_PROGRAMA } from '../core/config.js';

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');

/** Texto entre las marcas `name` del README, sin los cortes de línea de la maquetación. */
function readmeField(name) {
  const match = read('../README.md').match(
    new RegExp(`<!-- ${name} -->([\\s\\S]*?)<!-- /${name} -->`),
  );
  assert.ok(match, `Falta ${name} en el README`);
  return match[1].replace(/<br>|&nbsp;/g, ' ');
}

test('la sinopsis y el desarrollo del README son los del código', () => {
  assert.equal(readmeField('SINOPSIS_PROGRAMA'), SINOPSIS_PROGRAMA);
  assert.equal(readmeField('DESARROLLO_PROGRAMA'), DESARROLLO_PROGRAMA);
});

for (const path of ['../docs/assets/wordmark.svg', '../docs/assets/wordmark-dark.svg']) {
  test(`${path} se puede insertar en otra página: autónomo y con nombres propios`, () => {
    const svg = read(path);
    // Dos guiones seguidos en un comentario invalidan el XML y el navegador no pinta la imagen.
    for (const [, comment] of svg.matchAll(/<!--([\s\S]*?)-->/g)) assert.doesNotMatch(comment, /--/);
    assert.doesNotMatch(svg, /<image|<script|@import|url\(|href=/);
    // Lienzo común a todos los programas: 1000 unidades por em, línea base en 0 y alto de 1300.
    const [, width] = svg.match(/^<svg [^>]*viewBox="0 -1000 ([\d.]+) 1300"/) ?? [];
    assert.ok(Number(width) <= 10000, 'viewBox fuera del formato común');
    assert.match(read('../README.md'), new RegExp(`wordmark\\.svg" width="${Math.round(width * 0.08)}"`));
    const names = [
      ...[...svg.matchAll(/class="([^"]+)"/g)].map((m) => m[1]),
      ...[...svg.matchAll(/@keyframes ([\w-]+)/g)].map((m) => m[1]),
    ];
    assert.ok(names.length > 0);
    for (const name of names) assert.match(name, /^dispatch-/);
  });
}
