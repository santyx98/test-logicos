# Normas comunes de las webs

Mismo archivo en los cuatro repositorios (Caerellia, Valenti Oposiciones, Al Norte y Test Lógicos). Si cambias uno, copia el cambio a los demás. Lo propio de cada web está en su `CLAUDE.md` y manda sobre esto. Manda siempre lo que pida el usuario en la conversación. Si una petición choca con una norma, dilo antes de escribir el código.

## El usuario

Santy, docente de FP de Informática en Asturias. Quiere el trabajo terminado y comprobado, no rápido. Si se equivoca, díselo y explica por qué. Ante dudas que cambian el resultado, pregunta antes de construir. Si el cambio es pequeño y claro, hazlo y di qué has cambiado y en qué parte de la web se nota. Su Windows y su Chrome están en inglés: escribe los menús como salen en pantalla. Para la fecha o la hora usa `TZ=Europe/Madrid date`, nunca una herramienta.

## Cómo trabajar (y gastar poco)

- Al empezar, `git pull`: el usuario trabaja desde dos ordenadores, el móvil y el chat, y el editor de Caerellia también sube cambios. Comprueba que `git status` está limpio. Si hay cambios que no son tuyos, avisa antes de tocar nada.
- Cada 4 mensajes, un hook te pide que recuerdes al usuario `/clear` si cambia de tarea. Hazlo en una línea al final. `autoCompactWindow` (100.000 tokens en `.claude/settings.json`) resume la conversación antes de que crezca más.
- Lee solo lo que la tarea necesita. Edita con cambios puntuales, nunca reescribiendo un archivo entero de memoria.
- Comprueba con `node herramientas/comprobar.mjs`: compila con `npm run construir` si la web lo tiene, busca enlaces e imágenes rotos en las páginas cuyo resultado ha cambiado (también las carátulas y los nombres con mayúsculas distintas, `--todo` para toda la web) y los signos prohibidos de G1.2 en lo que has cambiado, y revisa los datos propios de la web. El hook de `.claude/settings.json` lo ejecuta antes de cada `git commit` y bloquea el commit si falla. Si marca un texto que es de la titular o del usuario, pregúntale y, si lo confirma, repite el commit con `SALTAR_TEXTOS=1` delante.
- El navegador (Claude in Chrome, Playwright o `wrangler dev`) solo cuando el cambio se ve en pantalla (diseño, maquetación, una imagen nueva) o lo pide el usuario. Entonces, ancho de escritorio y de móvil y consola sin errores. Las capturas gastan mucho.
- Commits en español, cortos y concretos (“Precios con 40 temas y sin vídeo”), con el autor del último commit (`git log -1 --format="%an <%ae>"`) si git no lo tiene configurado. Enseña el resumen del diff. Se trabaja siempre en `main`, sin ramas ni pull requests, también en las sesiones en la nube (que por defecto subirían a una rama `claude/...`). Cuando el cambio pasa la comprobación, súbelo a `main` sin esperar a que el usuario lo diga, salvo que pida revisarlo antes. Subir a `main` publica la web. Después, comprueba el despliegue (GitHub Pages: `gh api repos/PROPIETARIO/REPO/actions/runs`; Workers Builds: `gh api repos/PROPIETARIO/REPO/commits/SHA/check-runs`). Si GitHub Pages falla con “No artifacts named github-pages”, relánzalo con `gh run rerun`.
- Nunca subas lo que excluye `.gitignore`. Los finales de línea los fija `.gitattributes`: no cambies la configuración de git. Si un diff marca todas las líneas de un archivo, es un problema de finales de línea y no se confirma.
- Si un cambio afecta a cifras relacionadas (temas, precios, totales), recalcula todas y enseña la cuenta.
- Notas en `docs/notas.md` (Estado, Datos vigentes, Decisiones, Por confirmar, Pendientes): ediciones puntuales, en el mismo commit que el cambio al que se refieren. Borra lo que ya esté hecho. No llevan registro de cambios: el registro es `git log`.
- Datos de clientes, lectores o alumnado, contraseñas, claves secretas, NIF y domicilio no van al chat, a las notas, a los commits ni a la web. En el código solo hay claves públicas (la de Web3Forms lo es).

## Textos (G1): que parezcan escritos por una persona del oficio

Vale para todo texto visible: páginas, botones, errores, alt, metadescripciones, avisos legales y correos. Si el usuario o la titular aportan texto suyo, se respeta su estilo (la puntuación y las estructuras de abajo se mantienen).

- Signos: solo los de un teclado español. Sin punto y coma, sin raya ni semirraya (salvo diálogo en narrativa), sin punto medio, flechas, viñetas tipográficas, marcas de verificación ni emojis. Comillas “ ” o ' ', nunca « ». Nunca coma antes de “y”. Coma antes de “pero” que une oraciones. Sin coma ante “porque” causal. Sin dos puntos para crear expectación. Exclamaciones con su ¡ y solo si el registro lo pide.
- Títulos con mayúscula solo en la primera palabra y en los nombres propios. En el `<title>`, separador con barra vertical (“Temario de Filosofía | Valenti Oposiciones”).
- Prosa antes que listas. Negrita como mucho una o dos veces por página. Sin secciones de “Conclusión” o “Resumen” si no tocan.
- Estructuras que delatan texto generado: contrastes de corrección (“No es X, es Y”, “no se trata de X sino de Y”, “en lugar de X”), ráfagas de negaciones, grupos de tres por costumbre, dobletes de sinónimos, enumeraciones anunciadas con dos puntos, frases fragmentadas efectistas, remates que resumen, preguntas retóricas que se responden solas, coletillas al final de la frase (“, lo que permite...”, “, algo clave para...”), verbos comodín con sujeto abstracto (“esto permite mejorar”, “favorece”, “facilita”), metáforas gastadas (hoja de ruta, motor, pilar, viaje, ecosistema) y ritmo uniforme.
- Vocabulario inflado: crucial, fundamental, esencial, clave, robusto, innovador, fascinante, sumergirse, potenciar, impulsar, fomentar, desbloquear, panorama, sinergia. Aperturas como “Hoy en día” o “En la era digital”. Avisos como “Cabe señalar que”. Cierres como “En resumen”. Atribuciones vagas (“los expertos”).
- Botones y enlaces dicen lo que hacen (“Enviar solicitud”, “Ver la carta”), nunca “Descubre más” ni “Empieza tu viaje”. Una pregunta como título de sección solo si responde a una duda real del cliente.
- Concreto y veraz: cifras, nombres y fechas reales. No inventes opiniones, testimonios, cifras ni reseñas. Español de España, sin calcos (“a nivel de”, “jugar un rol”). Fechas 31/12/2026, coma decimal, 10 %, euro detrás (12,50 €). Alt que describe la imagen, vacío si es decorativa.

## Código y diseño (W)

- Una web nueva o que vaya a crecer, con Eleventy y Cloudflare. Una de una sola página puede seguir en HTML a mano. No migres sin que te lo pida.
- Cada dato en un solo sitio (en Eleventy, `src/_data`). En HTML a mano, si un dato aparece varias veces, cámbialo en todas y di cuántas.
- Colores, tipografías y tamaños como variables de CSS. BEM. Sin scripts ni estilos en línea en código nuevo. Lo que pueda funcionar sin JavaScript, funciona sin él. Archivos nuevos en minúsculas, sin espacios ni tildes. Los existentes conservan su nombre.
- Diseño: identidad sacada del material real de la titular, cada sección con la forma de su contenido, contraste mínimo de 4,5:1. Rasgos de IA que se evitan en lo nuevo: paleta crema y terracota, gradientes violeta, manchas difusas, Inter, Plus Jakarta Sans, DM Sans, Manrope, Fraunces, Playfair Display, IBM Plex Mono y Caveat, etiquetas en mayúsculas sobre los títulos, píldoras, filas de estadísticas con divisores, tres tarjetas con la central destacada, marcas de verificación en círculos, sombras flotantes y bordes de color a la izquierda. En las webs existentes no rehagas el diseño: avisa y propón. El `CLAUDE.md` de cada web dice qué decisiones son a propósito.
- SEO: `lang="es"`, título de 50 a 60 caracteres, metadescripción de unos 150, canónica, Open Graph con imagen de 1200 x 630, un solo `h1`, JSON-LD del tipo que toque y nunca valoraciones inventadas. Imágenes WebP o AVIF con `width` y `height`, carga diferida salvo la primera. Tipografías alojadas en la web en woff2.
- Accesibilidad WCAG 2.2 AA: etiqueta en cada campo, foco visible, enlaces comprensibles fuera de contexto y `prefers-reduced-motion`.
- Legal: formularios con antispam, información de privacidad junto al botón y casillas sin marcar (salvo decisión expresa anotada en las notas). Aviso legal, privacidad y cookies enlazados desde el pie. Un precio tachado debe ser el más bajo de los 30 días anteriores. Opiniones o capturas de terceros, con su permiso. Los textos legales se revisan con una gestoría o un abogado.
- La versión larga de estas normas, si hace falta: `docs/instrucciones-generales-webs.md` en el repositorio de Caerellia.
