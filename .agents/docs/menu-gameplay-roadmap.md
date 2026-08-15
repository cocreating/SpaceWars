# Roadmap de menús y jugabilidad

Este documento fija la siguiente evolución aprobada para SpaceWars. La implementación debe mantener JavaScript, Canvas 2D y CSS propio, sin React ni frameworks CSS.

**Estado:** fases 1–6 implementadas y verificadas el 16 de agosto de 2026. Los contratos, misión diaria, una sola vida, cosméticos equipables y cooperativo permanecen como ampliaciones futuras.

## Objetivos

- Convertir el menú en un centro de mando claro y atractivo.
- Permitir configurar la experiencia sin abandonar la identidad arcade.
- Mejorar la lectura del progreso entre misiones.
- Añadir rejugabilidad sin complicar el control principal.
- Mantener todos los ajustes persistentes y accesibles con teclado y ratón.

## Fase 1 — Navegación y pausa

El menú principal incorporará accesos a continuar, nueva incursión, hangar, partidas guardadas, opciones y archivo/estadísticas. La pausa dejará de ser una etiqueta y pasará a ofrecer:

- Reanudar.
- Guardar partida.
- Abrir opciones.
- Reiniciar sector.
- Abandonar al menú con confirmación.

Las pantallas deben poder recorrerse con `↑`, `↓`, `Tab`, `Enter` y `Escape`, con foco visible y sin interferir con los controles de vuelo.

## Fase 2 — Opciones persistentes

Los ajustes se almacenarán en `localStorage` y se aplicarán en tiempo real cuando sea seguro:

- Volumen general y efectos.
- Intensidad de vibración de cámara.
- Cantidad de partículas.
- Intensidad de flashes.
- Ayuda de apuntado.
- Disparo automático.
- Indicadores de enemigos fuera de pantalla.
- HUD completo, compacto o mínimo.
- Reducción de movimiento y efectos visuales.

## Fase 3 — Dificultad

Perfiles previstos:

| Perfil | Identidad |
| --- | --- |
| Cadete | Más asistencia, menor presión y recuperación generosa |
| Piloto | Balance de referencia |
| As | IA coordinada, proyectiles rápidos y menos recuperación |

La dificultad afectará comportamiento, velocidad de proyectiles, daño recibido, recuperación y multiplicador de puntuación. No se basará únicamente en aumentar la vida enemiga.

## Fase 4 — Informe de misión

El flujo de fin de sector será:

`Comandante derrotado → Informe → Mejora cuando corresponda → Guardado → Siguiente misión`

El informe mostrará al menos tiempo, precisión, daño recibido, bajas, combo máximo, comandante y bonificación de puntuación.

## Fase 5 — Hangar

El hangar mostrará la nave a mayor escala y permitirá consultar:

- Casco, núcleo, movilidad y armamento.
- Mejoras instaladas.
- Color actual del láser.
- Acabados cosméticos disponibles.
- Estadísticas acumuladas del piloto.

La primera versión será informativa y visual; quedará preparada para equipamiento y cosméticos persistentes posteriores.

## Fase 6 — Modos de partida

La nueva incursión permitirá seleccionar:

- Campaña: progresión estándar con guardados.
- Supervivencia: sectores continuos y escalado acelerado.
- Boss Rush: cadena de comandantes con recuperación limitada.

Los contratos, misión diaria, una sola vida y cooperativo local quedan como extensiones posteriores.

## Criterios de aceptación

- No deben romperse guardados existentes.
- `render_game_to_text()` reflejará modo, dificultad, opciones relevantes e informe activo.
- Todos los flujos importantes tendrán prueba de navegador.
- Los menús serán utilizables con teclado y ratón.
- Las opciones visuales no alterarán la lógica determinista de las pruebas.
- El diseño conservará la estética titanio, neón y navegación espacial del juego.
