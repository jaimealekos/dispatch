# shot-context

`renderer/shot-context.js`. El shotlist como saldrá, alrededor del plano actual (diseño, 18.3).

- `contextLines(text, shots, number)`: anterior, actual y siguiente como `{ number, current, segments }`; `segments` es null si no hay nada escrito. Omite entrevistas. `text` es la salida de `buildShotlist` sin modo estricto.
- `mount(root, { onSelect })` → `{ update({ text, shots, number }) }`. Clic en una línea que no es la actual: `onSelect(número)`. En una entrevista, `root` se oculta.
- Pruebas: `test/shot-context.test.js`.
