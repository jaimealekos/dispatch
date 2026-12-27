# about

`renderer/about.js`. Animación del letrero y ventana «Acerca de» (diseño, 18.6).

- `mount(trigger, { modalRoot, loadVersion, openRepository })`: `trigger` es `#about-button` y contiene el `.wordmark`, que la ventana clona.
- Textos en `SINOPSIS_PROGRAMA`, `ABOUT` y `REPOSITORY_URL` de `core/config.js`. La versión llega por `loadVersion` (`dsw:appVersion`) y el enlace se abre con `openRepository` (`dsw:openRepository`).
- La animación es la clase `is-playing`; se retira al acabar la última letra. El orden de los `path` del SVG fija el escalonado: uno por letra.
