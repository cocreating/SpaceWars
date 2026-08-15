# Arquitectura

## Stack

- Vite como servidor y empaquetador.
- JavaScript ES modules.
- Canvas 2D para toda la escena jugable.
- CSS propio para menús, HUD y pantallas superpuestas.
- Web Audio API para efectos procedurales.
- `localStorage` para las partidas guardadas.

## Módulos principales

- `src/main.js`: composición de interfaz, navegación entre pantallas y conexión con guardados.
- `src/game.js`: bucle, estados, entrada, física, combate, oleadas, jefes y renderizado.
- `src/entities.js`: fábricas de jugador, enemigos, comandantes y partículas.
- `src/config.js`: balance inicial, arquetipos y catálogo de mejoras.
- `src/save-system.js`: acceso seguro a las tres ranuras locales.
- `src/audio.js`: sintetizador de efectos de juego.
- `src/style.css`: diseño responsive de interfaz.

## Estados de juego

`menu → playing ↔ paused → upgrade → checkpoint → playing`

`playing → gameover → playing`

El estado `checkpoint` se alcanza después de completar un sector y preparar el siguiente. Detiene la simulación mientras el jugador guarda o decide continuar.

## Integración y diagnóstico

`window.render_game_to_text()` expone un estado JSON conciso para pruebas. `window.advanceTime(ms)` permite avanzar la simulación de forma determinista. Las instancias de diagnóstico están disponibles como `window.__spacewars` y `window.__spacewarsSaves`.
