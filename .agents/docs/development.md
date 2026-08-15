# Desarrollo y extensión

## Puntos de extensión

- Añadir balance global o mejoras en `src/config.js`.
- Añadir arquetipos en `ENEMY_TYPES`, su fábrica en `src/entities.js` y su táctica/dibujo en `src/game.js`.
- Añadir comandantes en `makeBoss()` y una variante visual en `drawBoss()`.
- Versionar cambios incompatibles del formato en `src/save-system.js` y `getSaveData()`.

## Verificación

Con el servidor en `http://localhost:5173`:

```bash
npm run build
node verify-game.mjs
node verify-saves.mjs
```

`verify-game.mjs` cubre inicio con Space, vuelo, láseres, combate, habilidades, comandantes, mejoras, checkpoint, game over y reinicio. `verify-saves.mjs` cubre ranuras, guardado manual, checkpoint de misión, autoguardado, recarga, restauración y eliminación.

Las capturas generadas se almacenan en `output/` y no forman parte del repositorio Git.
