# Cusco Runner

Videojuego web de carrera infinita y combate con estética pixel art, inspirado en la ciudad de Cusco, sus paisajes y la cultura andina.

No utiliza frameworks ni requiere compilación: está desarrollado con HTML, CSS, JavaScript y Canvas 2D.

**Jugar en línea:** [labs.tecxpla.com/cusco-runner](https://labs.tecxpla.com/cusco-runner/)

## Características

- Escenario horizontal con velocidad y dificultad progresivas.
- Obstáculos inspirados en caminos, mercados y arquitectura cusqueña.
- Tesoros andinos, puntuación por distancia y récord guardado localmente.
- Pisotones: caer sobre un obstáculo lo destruye; un impacto frontal termina el recorrido.
- Plataformas de nubes, munición limitada y mejoras de ataque.
- Duelos contra la Llama Guardián con patrones de salto y agachado.
- Controles de teclado y táctiles para dispositivos móviles.

## Personajes

- **Killa:** llama veloz con manta andina.
- **Inti:** cuy audaz con poncho tejido.
- **Sumaq:** capibara serena con manta ceremonial.

Los tres personajes incluyen animaciones propias para correr, saltar, atacar y celebrar. Comparten las mismas reglas y estadísticas para mantener el juego equilibrado.

## Jugar

Abre `index.html` en cualquier navegador moderno. No necesita instalación ni proceso de compilación.

También puedes servir la carpeta localmente:

```bash
python3 -m http.server 8000
```

Después visita `http://localhost:8000`.

## Controles

- `Espacio`, `↑` o `W`: saltar
- `↓` o `S`: agacharse
- `X` o `F`: lanzar el Fuego Andino después de desbloquearlo
- `P` o `Esc`: pausar
- En móvil: usa los botones en pantalla o toca el escenario para saltar

## Mecánicas

Puedes destruir obstáculos cayendo sobre ellos desde arriba. Un impacto frontal termina la partida. Primero deberás saltar sobre una nube elevada para recoger el Fuego Andino y sus 10 cargas de munición. Cada disparo consume una carga; los soles recogidos reponen una y las nubes de abastecimiento restauran las 10.

La Llama Guardián negra espera al otro extremo de la arena hasta ser derrotada. La mascota retrocede al comenzar el duelo y dispone de tres corazones. El Guardián avisa cada ataque con una pose de preparación y alterna escupitajos altos, que se esquivan agachándose, y bajos, que se superan saltando.

Cada Guardián derrotado mejora el **Fuego Andino** hasta el nivel 4. Los proyectiles aumentan su tamaño, velocidad y daño mientras los guardianes posteriores reciben más vida.

La puntuación combina distancia, objetos recogidos, enemigos derrotados y obstáculos superados. El récord se guarda localmente en el navegador.

## Distribución

La carpeta `dist/` contiene la versión estática lista para producción. Para desplegar el juego, publica su contenido conservando la estructura de archivos. La URL oficial es [labs.tecxpla.com/cusco-runner](https://labs.tecxpla.com/cusco-runner/).

## Estructura

```text
Cusco-Runner/
├── index.html       # Pantallas e interfaz
├── styles.css       # Diseño responsive y pixel art
├── game.js          # Motor, físicas, combate y progresión
├── assets/          # Hojas de sprites de los personajes
└── dist/            # Distribución estática para producción
```

## Licencias y créditos

© 2026 **Tecxpla Labs**.

- El código HTML, CSS y JavaScript se distribuye bajo la [licencia MIT](LICENSE).
- Los sprites y demás recursos visuales de `assets/` se distribuyen bajo [Creative Commons Atribución 4.0 Internacional](LICENSE-ASSETS.md).

Puedes utilizar, modificar y compartir el proyecto, incluso comercialmente. Al reutilizar el contenido visual debes acreditar a **Tecxpla Labs**, enlazar CC BY 4.0 e indicar si realizaste cambios.

Repositorio original: [github.com/letsgollama/Cusco-Runner](https://github.com/letsgollama/Cusco-Runner).
