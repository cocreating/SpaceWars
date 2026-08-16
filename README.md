# SpaceWars — Nova Drift

Arcade espacial 2D de alta jugabilidad construido con JavaScript, Vite, Canvas 2D y CSS propio. Pilota la nave Titan, mejora sus sistemas y derrota un comandante inteligente al final de cada sector.

## Características

- Vuelo inercial con aceleración, frenado, impulso y escudo.
- Doble cañón inicial con progresión visual del láser y mejora a tridente.
- Enemigos tácticos con flanqueo, evasión, separación y puntería predictiva.
- Tres comandantes originales con fases y patrones especiales.
- Asteroides grandes que sirven como cobertura física contra láseres.
- Mejora única con dron autónomo de escolta e intercepción.
- Campaña, Supervivencia y Boss Rush.
- Dificultades Cadete, Piloto y As.
- Hangar Titan, archivo del piloto e informe de misión.
- Tres ranuras SQLite, autoguardado y checkpoints entre sectores.
- Historial y ranking por modo y dificultad mediante una API Node/Express.
- Opciones persistentes de HUD, asistencia y efectos visuales.
- Navegación mediante teclado y ratón.

## Ejecutar localmente

Requiere Node.js 20 o superior.

```bash
npm install
npm run dev
```

Build de producción:

```bash
npm run build
npm run preview
```

La base de datos se crea automáticamente en `data/spacewars.sqlite`. La ubicación puede cambiarse con `SPACEWARS_DB_PATH=/ruta/spacewars.sqlite`.

## Verificación

Con el servidor de desarrollo disponible en `http://localhost:5173`:

```bash
npm run verify
```

Las pruebas cubren la API SQLite, combate, controles, comandantes, menús, ranking, opciones persistentes, modos de partida, informes y guardados.

## Controles

| Acción | Entrada |
| --- | --- |
| Iniciar / disparar | `Space` |
| Acelerar | `W` o `↑` |
| Girar | `A` / `D` o `←` / `→` |
| Frenar | `X` o `↓` |
| Apuntar y disparar | Ratón / clic izquierdo |
| Escudo | `S` |
| Impulso | `Q` |
| Nova | `E` |
| Activar/desactivar disparo automático | `R` |
| Pausa | `P` |
| Pantalla completa | `F` |

## Arquitectura y documentación

La documentación técnica se encuentra en [`.agents/docs/`](./.agents/docs/README.md), incluyendo arquitectura, jugabilidad, guardados y roadmap.

## Repositorio

[github.com/cocreating/SpaceWars](https://github.com/cocreating/SpaceWars)
