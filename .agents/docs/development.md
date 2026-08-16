# Desarrollo y extensión

## Puntos de extensión

- Añadir balance global o mejoras en `src/config.js`.
- Añadir arquetipos en `ENEMY_TYPES`, su fábrica en `src/entities.js` y su táctica/dibujo en `src/game.js`.
- Añadir comandantes en `makeBoss()` y una variante visual en `drawBoss()`.
- Versionar cambios incompatibles del formato en `src/save-system.js` y `getSaveData()`.

## Verificación

`npm run dev` arranca la API y Vite en `http://localhost:5173`. La base se crea en `data/spacewars.sqlite`; puede cambiarse con `SPACEWARS_DB_PATH`.

Con el servidor activo:

```bash
npm run build
npm run test:api
node verify-game.mjs
node verify-saves.mjs
node verify-menus.mjs
```

`verify-game.mjs` cubre centro de mando, hangar, configuración, inicio con Space, vuelo, láseres, combate, habilidades, comandantes, informe, mejoras, checkpoint, game over y reinicio. `verify-saves.mjs` cubre ranuras, guardado manual, checkpoint de misión, autoguardado, recarga, restauración y eliminación. `verify-menus.mjs` cubre persistencia de opciones, HUD, dificultad As, Boss Rush, pausa y confirmación de abandono.

Las capturas generadas se almacenan en `output/` y no forman parte del repositorio Git.
