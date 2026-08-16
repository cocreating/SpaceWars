# Sistema de guardado

## Comportamiento

Hay tres ranuras persistentes en SQLite, asociadas al identificador local del piloto. Desde el menú se pueden consultar, cargar o eliminar. Durante una incursión también existe guardado manual.

Al completar cada misión, el juego prepara el sector siguiente y abre automáticamente el checkpoint. El jugador puede:

1. Guardar o sobrescribir cualquier ranura y continuar.
2. Continuar sin guardar.

Si hay una ranura activa, el cambio de sector también realiza autoguardado antes de mostrar el checkpoint.

## Datos persistidos

- Sector siguiente, puntuación, bajas y combo.
- Casco y núcleo, incluidos sus máximos.
- Daño, cadencia, velocidad y número de proyectiles.
- Perforación, imán, recarga de impulso y mejoras instaladas.
- Dron Centinela instalado.

Las posiciones, enemigos y proyectiles no se almacenan. Cargar siempre comienza en una situación limpia al principio del sector guardado.

El formato actual es la versión 2. Al cargar una partida de versión 1 se conserva su progresión y se adapta la antigua cadencia al nuevo balance del láser. La API vuelve a validar números, modos, dificultad y listas antes de escribir mediante consultas preparadas. En el primer arranque se importan las claves antiguas `spacewars-save-slots-v1`, `spacewars-best` y `spacewars-pilot-profile-v1`; los originales se conservan y una marca local evita repetir la migración.

## Ranking e historial

Cada game over registra una incursión idempotente con modo, dificultad, puntuación, sector, bajas, combo y duración. El ranking se consulta separadamente por modo y dificultad. El identificador del navegador no es autenticación: la clasificación es funcional para una comunidad de confianza, pero un ranking competitivo requeriría sesiones y validación autoritativa.
