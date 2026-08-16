# Jugabilidad

## Controles

| Acción | Teclado / ratón |
| --- | --- |
| Iniciar incursión | `Space` o `Enter` |
| Acelerar | `W` o `↑` |
| Girar | `A` / `D` o `←` / `→` |
| Frenar | `X` o `↓` |
| Disparar | Clic izquierdo o `Space` durante la partida |
| Escudo | Mantener `S` |
| Impulso | `Q` |
| Nova | `E` |
| Activar/desactivar disparo automático | `R` |
| Pausa | `P` |
| Pantalla completa | `F` |

Pulsar `Space` desde el menú inicia sin generar una salva accidental. Una vez dentro del sector, conserva su función de disparo alternativa.

## Sectores

Cada sector genera menos enemigos que un arcade de saturación, pero utiliza tácticas de flanqueo, evasión, separación, intercepción y predicción. Al eliminar la formación aparece un comandante. La misión solo termina cuando el comandante cae.

Los comandantes rotan entre Mantis Void, Corona Hex y Prisma Nulo. Tienen tres fases de salud, control de distancia, órbitas reversibles, ráfagas predictivas, descarga radial y embestida.

Cada tercer sector incorpora un campo especial con al menos un asteroide grande. Es indestructible, provoca rebote y daño por impacto a la Titan y a los enemigos, y bloquea los láseres de ambos bandos, por lo que puede utilizarse como cobertura.

Al derrotar al comandante aparece un informe con tiempo, precisión, daño recibido, bajas, cadena máxima y bonificación. Después se ofrece mejora cuando corresponde y finalmente el checkpoint de guardado.

## Modos y dificultad

- **Campaña:** progresión estándar, mejoras y guardados.
- **Supervivencia:** formaciones mayores y escalado de sector acelerado.
- **Boss Rush:** solo comandantes, mejora tras cada victoria y recuperación limitada.

Cadete reduce velocidad y daño enemigos y aumenta recuperación. Piloto conserva el balance base. As acelera IA/proyectiles, aumenta el daño enemigo, reduce recuperación y concede mayor puntuación.

## Opciones

Se conservan en `localStorage`: volumen, vibración, partículas, flashes, ayuda de apuntado, disparo automático, indicadores externos, HUD completo/compacto/mínimo y reducción de movimiento.

## Interfaz y carga

La configuración de nueva incursión y el menú de pausa permiten abrir directamente las partidas guardadas. Cancelar la selección regresa a la pantalla de origen; cargar una ranura reanuda el sector almacenado.

En el HUD superior, pausa, puntuación y sector mantienen zonas independientes tanto en escritorio como en pantallas estrechas. La prueba de navegador comprueba geométricamente que el botón de pausa no invada la puntuación.

## Nave y armamento

La nave comienza con dos cañones. Los haces largos nacen en las bocas físicas de los pods, convergen suavemente hacia la línea de puntería y combinan núcleo luminoso con un glow exterior. La cadencia base favorece disparos más legibles y potentes. El daño determina el tono: rojo, rojo-naranja, dorado, cian y violeta. La mejora de cañón añade un tercer proyectil desde el morro.

La mejora única **Dron Centinela** añade una escolta autónoma. Mantiene formación junto a la Titan, intercepta primero proyectiles enemigos cercanos y ataca objetivos cuando no existe una amenaza inmediata. El dron forma parte del estado guardado.
