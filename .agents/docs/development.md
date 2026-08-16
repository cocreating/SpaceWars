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

`verify-game.mjs` cubre centro de mando, separación del HUD, inicio con Space, atajo de autofuego, vuelo, nuevo láser, asteroides, colisiones, cobertura, Dron Centinela, combate, habilidades, comandantes, informe, mejoras, checkpoint, game over y reinicio. `verify-saves.mjs` cubre ranuras, carga desde configuración y pausa, guardado manual, persistencia del dron, checkpoint de misión, autoguardado, recarga, restauración y eliminación. `verify-menus.mjs` cubre persistencia de opciones, ranking, HUD, dificultad As, Boss Rush, pausa y confirmación de abandono.

Las capturas generadas se almacenan en `output/` y no forman parte del repositorio Git.
