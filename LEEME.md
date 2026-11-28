# Tests rápidos

Acertijos y experimentos de un minuto para clase. Cada test tiene una página con la pregunta y una página de solución por cada respuesta posible. Las respuestas se guardan de forma anónima (test, opción y fecha) en una base de datos D1 de Cloudflare.

## Cómo está hecha

- Eleventy 3 genera las páginas en `_site` a partir de `src`.
- Todos los tests están en `src/_data/tests.json`. Para añadir uno, copia un bloque, cambia el `id` (en minúsculas y sin tildes) y rellena el resto. Si lleva dibujo, pon el nombre del SVG en `ilustracion` y guárdalo en `src/_includes/ilustraciones`.
- `worker/index.js` recibe el formulario en `/api/respuesta`, comprueba que el test y la opción existen, guarda la respuesta y lleva a la página de solución. Una cookie técnica evita que la misma persona cuente dos veces en el mismo test.
- La tabla de la base de datos se crea con `migrations/0001_respuestas.sql`.

Tipos de test en `tests.json`:

- `acertijo`: tiene una respuesta correcta en `correcta`.
- `encuesta`: no hay respuesta correcta. Cada opción lleva un `veredicto` y el test puede llevar resultados de referencia en `referencia`.

## Trabajar en local

```
npm install
npx wrangler d1 migrations apply tests-rapidos --local
npm run probar
```

La web queda en http://localhost:8787 con el guardado de respuestas funcionando sobre una base de datos local. Para retocar solo textos y estilos basta con `npm run editar`, pero ahí el botón de responder no funciona.

## Publicar en Cloudflare (una sola vez)

1. Crea en Cloudflare una base de datos D1 llamada `tests-rapidos` y copia su identificador en `database_id` dentro de `wrangler.jsonc`.
2. En la consola de esa base de datos, ejecuta el contenido de `migrations/0001_respuestas.sql`.
3. En Workers, importa el repositorio de GitHub. Comando de compilación: `npm run construir`. Comando de despliegue: `npx wrangler deploy`.
4. Cuando tengas la dirección definitiva, ponla en `url` dentro de `src/_data/sitio.json` (sin barra final) para que salgan la URL canónica y la imagen al compartir.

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
```

Cuando haya muestra suficiente en un test de tipo encuesta, se pueden cambiar sus porcentajes de `referencia` por los de clase.
