# Test Lógicos

Acertijos y experimentos de un minuto para clase. Cada test tiene una página con la pregunta y una página de solución por cada respuesta posible. Las respuestas se guardan de forma anónima (test, opción y fecha) en una base de datos D1 de Cloudflare.

Los tests están cerrados por defecto. El profesor entra desde el engranaje de la portada (Autenticarse, usuario y contraseña) y desde ahí abre cada test durante una hora o lo cierra antes. Los alumnos ven los tests cerrados sin enlace y no pueden entrar en ellos. Los nombres de los tests (Frascos, Figuras, Lago...) no dicen de qué tratan para que no se puedan buscar antes de clase. El engranaje también tiene el modo oscuro.

## Cómo está hecha

- Eleventy 3 genera las páginas en `_site` a partir de `src`.
- Todos los tests están en `src/_data/tests.json`. Para añadir uno, copia un bloque, cambia el `id` (en minúsculas y sin tildes, es la dirección del test) y el `nombre` (lo que ven los alumnos antes de responder) y rellena el resto. El `titulo` es el nombre real del acertijo y solo aparece en la solución. Si lleva dibujo, pon el nombre del SVG en `ilustracion` y guárdalo en `src/_includes/ilustraciones`.
- `worker/index.js` completa la portada según quién la mira (enlaces, estados y botones del profesor), gestiona la sesión del profesor (`/api/entrar` y `/api/salir`, cookie firmada de un día), abre y cierra tests (`/api/abrir` y `/api/cerrar`) y devuelve a la portada a quien entra en un test cerrado. El profesor sí puede ver los tests cerrados, pero sus respuestas no se guardan.
- El mismo Worker recibe las respuestas en `/api/respuesta`, comprueba que el test está abierto y que la opción existe, guarda la respuesta y lleva a la solución. Una cookie técnica evita que la misma persona cuente dos veces en el mismo test.
- La contraseña es la variable `PROFE_CLAVE` del Worker en Cloudflare. No está en el código. Cada navegador que falla la contraseña 3 veces en 5 minutos queda bloqueado 5 minutos (se cuenta en una cookie suya, así que no afecta a los demás). Por si alguien prueba contraseñas con un programa, con 30 fallos en 5 minutos en toda la web se bloquean todos los navegadores menos el del profesor, que queda reconocido durante un día con una cookie firmada cuando acierta la contraseña.
- Las tablas se crean con los archivos de `migrations`: `respuestas`, `aperturas` (qué test está abierto y hasta cuándo) e `intentos` (fallos de contraseña, solo la hora).

Tipos de test en `tests.json`:

- `acertijo`: tiene una respuesta correcta en `correcta`.
- `encuesta`: no hay respuesta correcta. Cada opción lleva un `veredicto` y el test puede llevar resultados de referencia en `referencia`.

## Trabajar en local

```
npm install
npx wrangler d1 migrations apply test-logicos --local
npm run probar
```

Para probar en local, crea un archivo `.dev.vars` con la línea `PROFE_CLAVE=` seguida de una contraseña de prueba. Ese archivo no se sube al repositorio. La web queda en http://localhost:8787 con todo funcionando sobre una base de datos local. Para retocar solo textos y estilos basta con `npm run editar`, pero ahí el botón de responder no funciona.

## Publicar en Cloudflare (una sola vez)

1. Base de datos D1 `test-logicos`, con su identificador en `database_id` dentro de `wrangler.jsonc`. En su consola se ejecutan, en orden, los dos archivos de `migrations`.
2. En Workers, importar el repositorio de GitHub. Comando de compilación: `npm run construir`. Comando de despliegue: `npx wrangler deploy`.
3. En el Worker, Settings, Variables and Secrets: añadir `PROFE_CLAVE` con la contraseña del profesor. El usuario es `santy` salvo que se añada también `PROFE_USUARIO`.
4. Con la dirección definitiva, ponerla en `url` dentro de `src/_data/sitio.json` (sin barra final) para la URL canónica y la imagen al compartir.

Después, cada cambio que llegue a `main` se publica solo.

## Consultar las respuestas

En la consola de la base de datos D1:

```sql
-- Votos por opción en un test
SELECT opcion, COUNT(*) AS votos
FROM respuestas
WHERE test = 'colores'
GROUP BY opcion
ORDER BY votos DESC;

-- Respuestas por test
SELECT test, COUNT(*) AS respuestas FROM respuestas GROUP BY test;

-- Cerrar ya un test abierto
DELETE FROM aperturas WHERE test = 'frascos';
```

Cuando haya muestra suficiente en un test de tipo encuesta, se pueden cambiar sus porcentajes de `referencia` por los de clase.
