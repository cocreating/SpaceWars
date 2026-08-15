# Sistema de guardado

## Comportamiento

Hay tres ranuras persistentes en `localStorage`. Desde el menú se pueden consultar, cargar o eliminar. Durante una incursión también existe guardado manual.

Al completar cada misión, el juego prepara el sector siguiente y abre automáticamente el checkpoint. El jugador puede:

1. Guardar o sobrescribir cualquier ranura y continuar.
2. Continuar sin guardar.

Si hay una ranura activa, el cambio de sector también realiza autoguardado antes de mostrar el checkpoint.

## Datos persistidos

- Sector siguiente, puntuación, bajas y combo.
- Casco y núcleo, incluidos sus máximos.
- Daño, cadencia, velocidad y número de proyectiles.
- Perforación, imán, recarga de impulso y mejoras instaladas.

Las posiciones, enemigos y proyectiles no se almacenan. Cargar siempre comienza en una situación limpia al principio del sector guardado.

La clave actual es `spacewars-save-slots-v1`. La validación de carga limita números y listas para evitar estados corruptos.
