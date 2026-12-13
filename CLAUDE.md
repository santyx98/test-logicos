# Test Lógicos

Web de acertijos y experimentos de un minuto para el alumnado de FP de Informática del usuario, en https://test-logicos.santiagojprofe.workers.dev. En la web se llama “Test Lógicos”. El nombre técnico es test-logicos (repositorio, Worker y base de datos D1). Los tests están cerrados hasta que el profesor, con la sesión abierta desde el engranaje de la portada, abre cada uno durante una hora. Las respuestas se guardan de forma anónima.

## Dónde vive

- Eleventy 3 y Cloudflare Workers con archivos estáticos (`_site`) y D1. El Worker (`worker/index.js`) atiende “/”, “/tests/*” y “/api/*”. Los tests están en `src/_data/tests.json`. `LEEME.md` explica cómo trabajar en local y consultar las respuestas.
- Repositorio santyx98/test-logicos, público. Se sube a `main` directamente, como dicen las normas comunes.
- Cada subida a `main` la compila (`npm run construir`) y la publica (`npx wrangler deploy`) Workers Builds. Las demás ramas no se compilan (las vistas previas están desactivadas porque `npx wrangler preview` exige una D1 aparte). Comprueba el despliegue con `gh api repos/santyx98/test-logicos/commits/SHA/check-runs`.
- La contraseña del profesor está en el secreto `PROFE_CLAVE` del panel del Worker (cifrado: no se puede leer, solo sustituir). Nunca en el código, en `wrangler.jsonc`, en las notas ni en el chat. `wrangler.jsonc` lleva `keep_vars: true` para que los despliegues no la borren.

## Decisiones de diseño y de funcionamiento

- Hoja de cuaderno con renglones, margen rojo y tinta azul, centrada sobre un fondo gris azulado (en móvil ocupa todo el ancho). Shantell Sans y Atkinson Hyperlegible alojadas en la web. Ilustraciones propias en SVG. Modo oscuro con `tema.js` y `localStorage` (sin JavaScript, `prefers-color-scheme`).
- Engranaje solo en la portada (details/summary, sin JavaScript) con “Modo oscuro” y “Autenticarse” (formulario a `/api/entrar`). Con la sesión abierta: “Cerrar sesión” (`/api/salir`) y, junto a cada test, “Abrir X 1 hora” o “Cerrar X” (`/api/abrir`, `/api/cerrar`).
- Alumnado: los tests abiertos son enlaces con “abierto hasta las HH:MM”, los cerrados son texto con “cerrado”. Quien entra en uno cerrado por su dirección vuelve a la portada. El profesor ve los cerrados y sus soluciones, pero sus respuestas no se guardan.
- Sesión del profesor: cookie firmada `__Host-profe` de un día. Usuario `PROFE_USUARIO` o, si no existe, el valor por defecto del código. Bloqueo: 3 fallos en 5 minutos bloquean ese navegador 5 minutos (cookie “fallos”), con un tope global de 30 fallos en 5 minutos (tabla intentos). Sin huella digital del navegador.
- Se guardan test, opción y fecha de los 12 tests. Una cookie técnica por test evita votar dos veces.
- Nombres en clave para que no se puedan buscar antes: colores, cadenas, frascos, precio (bate y pelota), depositos, figuras (bouba y kiki), cartas (Wason), puertas (Monty Hall), lago (nenúfares), calendario (cumpleaños), preguntas (búsqueda binaria), suma (0.1 + 0.2). El título real solo sale en la solución. Las páginas de tests llevan noindex y `robots.txt` bloquea `/tests/`.
- Soluciones de dos frases o dos párrafos cortos. El pie con “Privacidad y cookies” solo en la portada y en la página de privacidad, que explica las cookies de fallos y de sesión y el almacenamiento del modo oscuro.

@docs/normas-comunes.md
@docs/notas.md
