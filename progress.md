Original prompt: Usa este code como base (cambia o refactor lo que no necesites) para crear un adictivo juego tipo SpaceWars con alta jugabilidad y una bonita nave del usuario, fácilmente extendible. no uses REACT. Puedes usar Svelte o VUE i frameworks como GSAP y Three.js 3D. Vainilla CSS. Adelante con el plan. El usuario entregó después una demo Three.js de red neuronal y autorizó conservar, desechar o crear lo necesario.

## Avance
- Analizado el original: demo visual de red neuronal Three.js sin mecánicas de juego.
- Decisión: conservar dirección artística neón/cristal/espacio, reescribir como arcade Canvas 2D modular con Vite y JavaScript.
- Creada estructura inicial, configuración extensible, entidades y audio procedural.
- Implementados combate, cuatro arquetipos enemigos, oleadas, combo, dash, Nova, mejoras, pickups, HUD, estados y nave vectorial personalizada.
- Compilación Vite correcta y primera captura del cliente Playwright revisada visualmente; movimiento, daño y estado de oleada visibles.
- Verificación dirigida superada: menú, movimiento, disparo/baja/puntos, dash, Nova, pausa, transición, 3 mejoras, game over y reinicio.
- Capturas completas de menú, selección y combate revisadas; sin errores de consola. Build de producción correcto.
- Solicitado nuevo modelo de controles: W/↑ acelerar, A/D o flechas girar, X/↓ frenar, S escudo, Q impulso y E especial; ratón se conserva.
- Integrado modelo de vuelo longitudinal y escudo mantenido con drenaje de núcleo y reducción de daño.
- Rediseñada la nave con alas facetadas, fuselaje multicapa, doble motor, cabina, luces de posición, paneles y escudo segmentado.
- Verificado con cliente Playwright estándar y prueba dirigida: acelerar, girar, frenar, escudo/drenaje/reducción de daño, disparo con ratón, Q, E, pausa, mejoras y reinicio. Capturas revisadas y sin errores de consola.
- Nueva iteración solicitada: mejor salida de aceleración, más estela, nave más larga con acabado titanio, cabina mejorada y micro-luces activas.
- Ajustada física: impulso inicial moderado, empuje progresivo y menor pérdida inercial; añadidas estela doble de partículas y postimagen prolongada al acelerar.
- Nave alargada y recoloreada en titanio multicapa; cabina panorámica con marcos/reflejo y luces de navegación/estado pulsantes.
- Estela de aceleración refinada con dos cintas continuas por motor, partículas energéticas y postimagen más larga.
- Refinamiento final: la postimagen de casco queda reservada para Q; la aceleración usa haces dobles limpios y partículas persistentes.
- Pruebas dirigida y estándar superadas; física, disparo, límites, HUD y estados correctos. Capturas de aceleración y casco titanio revisadas, sin errores de consola.
- Solicitado reequilibrio: escudo inicial más duradero, doble cañón desde el inicio y menos enemigos con IA táctica mejorada.
- Escudo prolongado de ~4,2 a ~7,1 segundos teóricos; doble cañón inicial y mejora posterior convertida en cañón tridente.
- Oleadas reducidas (sector 1: 7 → 5) y máximo simultáneo limitado; IA con predicción, separación, flanqueo, evasión, órbita, carga y tiro calculado.
- Verificación dirigida y cliente estándar superados: doble salva visible, escudo prolongado medido, población reducida e intenciones tácticas observables; build correcto y sin errores.
- Solicitado guardado persistente de partida con conservación de sector y acceso a partidas guardadas.
- Implementadas 3 ranuras locales, guardado manual, autoguardado por sector, continuación rápida, carga y eliminación; se persisten puntuación, bajas, casco, núcleo y estadísticas/mejoras de nave.
- Flujo verificado extremo a extremo con recarga real: ranuras vacías, guardado en sector 4, autoguardado en sector 5, continuar, restaurar nave y eliminar. Modal bloquea pausa accidental; capturas revisadas y regresión de combate superada sin errores.
- Solicitadas cinco mejoras visuales adicionales para la nave del usuario y un comandante enemigo original e inteligente al final de cada sector.
- Añadidos cinco acabados a la nave: pods de cañón articulados, piloto/HUD dentro de la cabina, paneles con micro-remaches, anillos de turbina animados y bandas de energía con reflejo móvil; el alabeo visual acompaña el giro.
- Cada sector termina ahora con un comandante de tres fases: puntería predictiva, control de distancia, órbita variable, ráfagas abiertas, descarga radial y embestida. La progresión queda bloqueada hasta derrotarlo.
- Diseñadas tres siluetas rotatorias: Mantis Void con guadañas y ojo, Corona Hex con corona giratoria, y Prisma Nulo triangular con fragmentos orbitales. Añadida barra de vida y proyectiles con color propio.
- Build, pruebas de combate/guardado y cliente Playwright estándar superados. Las tres variantes se instanciaron, validaron y revisaron en capturas; sin errores de consola.
- Ajustado el armamento del jugador: cada proyectil nace exactamente en la boca dibujada del pod correspondiente, compensando incluso el alabeo visual de la nave. El tridente conserva los dos pods y añade el disparo central desde el morro.
- Sustituida la apertura por una convergencia suave a larga distancia: los haces nunca se separan y mantienen una trayectoria casi recta sin dejar enemigos pequeños centrados entre ambos.
- Añadidos cinco tonos por nivel de daño: rojo láser inicial, rojo-naranja, dorado, cian y violeta; cada proyectil conserva su nivel/color y usa núcleo luminoso independiente.
- Verificación dirigida superada para origen de ambos cañones, convergencia, combate y cambio de color al aumentar daño. Build, guardados y cliente Playwright estándar correctos; capturas de rojo y nivel 2 revisadas sin errores.
- Añadido checkpoint al final de cada misión: después del comandante y de la mejora correspondiente se prepara el sector siguiente y se ofrecen las tres ranuras, con opción de guardar/sobrescribir o continuar sin guardar.
- Space y Enter inician una nueva incursión desde el menú mediante el mismo flujo que el botón; Space no provoca una salva accidental al arrancar y sigue disparando durante el juego.
- Corregida la transición visual entre mejoras y checkpoint para que las pantallas no se superpongan durante el fundido.
- Creada documentación técnica en `.agents/docs/` sobre arquitectura, jugabilidad, guardado y desarrollo; añadida configuración inicial de exclusiones Git.
- Build y suites dirigida/guardados superados. Checkpoint, guardado de fin de misión, continuación sin guardar e inicio con Space verificados; cliente Playwright estándar y capturas revisados sin errores.

## Pendiente
- Posibles extensiones futuras: control táctil y metaprogresión persistente.
