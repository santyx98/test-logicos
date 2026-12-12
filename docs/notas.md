# Notas de Test Lógicos

Estado, decisiones vivas y pendientes. Ediciones puntuales, en el mismo commit que el cambio; lo hecho se borra (queda en `git log`). Lo que ya está en `CLAUDE.md` no se repite. El repositorio es público: aquí no va nada que no pueda leer cualquiera.

## Estado

- El 28/11/2026 lo publicado era ab7ca78 (compilado a mano con “Retry build”) y `main` estaba en ee75c45, sin compilar. Comprobar en Deployments qué versión está publicada.
- Las subidas a `main` no lanzan compilación: probablemente el Worker se conectó con “Clone a public repository via Git URL” o la app “Cloudflare Workers and Pages” de GitHub no tiene acceso a test-logicos.
- D1 “test-logicos” con las tablas de las migraciones 0001 y 0002. El Worker compila con `npm run construir` y despliega con `npx wrangler deploy`. Cloudflare no publica el resultado en GitHub: se mira en Deployments.
- Desde el 12/12/2026 las normas y las notas viven en el repositorio (antes, en el proyecto de claude.ai).

## Datos vigentes

- Encuestas con porcentajes de referencia hasta tener muestra de clase: colores 19, 19, 19 y 44 % (unos 4000 votos), figuras en torno al 95 %.

## Pendientes

1. Arreglar la conexión del Worker con GitHub para que cada subida a `main` se publique sola y comprobar después la web.
2. Dominio propio: se propuso testlogicos.com en Cloudflare Registrar. Si se compra, Custom domain del Worker, cambiar la url de `sitio.json` y, si se quiere, redirigir workers.dev.
3. El usuario tiene que revisar los 7 tests propuestos (precio, cartas, puertas, lago, calendario, preguntas, suma).
4. Correo de contacto en la página de privacidad, si se quiere.
