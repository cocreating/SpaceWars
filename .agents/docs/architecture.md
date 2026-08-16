# Arquitectura

## Stack

- Vite como servidor y empaquetador.
- JavaScript ES modules.
- Canvas 2D para toda la escena jugable.
- CSS propio para menús, HUD y pantallas superpuestas.
- Web Audio API para efectos procedurales.
- Node.js y Express para la API local del juego.
- SQLite para partidas guardadas, perfil, historial y ranking.
- `localStorage` para preferencias, identidad local y control de migración.

## Módulos principales

- `src/main.js`: composición de interfaz, navegación entre pantallas y conexión con guardados.
- `src/game.js`: bucle, estados, entrada, física, combate, oleadas, jefes y renderizado.
- `src/entities.js`: fábricas de jugador, enemigos, comandantes y partículas.
- `src/config.js`: balance inicial, arquetipos y catálogo de mejoras.
- `src/save-system.js`: cliente asíncrono de persistencia, migración y ranking.
- `src/preferences.js`: opciones locales y perfiles de dificultad.
- `src/audio.js`: sintetizador de efectos de juego.
- `src/style.css`: diseño responsive de interfaz.
- `server/index.js`: arranque conjunto de Express y Vite.
- `server/app.js`: API, validación y consultas preparadas.
- `server/database.js`: conexión SQLite y migraciones versionadas.

## Estados de juego

`menu → run-setup → playing ↔ paused → report → upgrade → checkpoint → playing`

`playing → gameover → playing`

Desde el menú también se accede a `hangar`, `options` y `saves`. La pausa puede abrir opciones, guardado y confirmación de abandono sin reactivar la simulación.

El estado `checkpoint` se alcanza después de completar un sector y preparar el siguiente. Detiene la simulación mientras el jugador guarda o decide continuar.

## Integración y diagnóstico

`window.render_game_to_text()` expone un estado JSON conciso para pruebas. `window.advanceTime(ms)` permite avanzar la simulación de forma determinista. Las instancias de diagnóstico están disponibles como `window.__spacewars` y `window.__spacewarsSaves`.
