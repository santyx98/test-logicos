// Worker de Test Lógicos.
// Se ocupa de lo que no puede hacer una web estática:
//   - la sesión del profesor (engranaje de la portada, usuario y contraseña),
//   - abrir y cerrar cada test durante una hora (solo el profesor),
//   - bloquear los tests cerrados y marcar en la portada cuáles están abiertos,
//   - guardar las respuestas de forma anónima en D1.
// Todo lo demás lo sirven los archivos estáticos de _site.
//
// La contraseña es la variable PROFE_CLAVE del panel de Cloudflare. El usuario es
// PROFE_USUARIO si existe y, si no, "santy".
import tests from "../src/_data/tests.json";

const UNA_HORA = 60 * 60 * 1000;
const UN_ANO_S = 60 * 60 * 24 * 365;
const SESION_PROFE_MS = 24 * UNA_HORA;
const USUARIO_POR_DEFECTO = "santy";

// Cada navegador se bloquea tras 3 fallos en 5 minutos (se cuenta en una cookie suya).
// Además hay un tope para toda la web, por si alguien prueba contraseñas con un programa
// que no guarda cookies.
const MAX_FALLOS_NAVEGADOR = 3;
const MAX_FALLOS_WEB = 30;
const VENTANA_FALLOS_MS = 5 * 60 * 1000;
const COOKIE_FALLOS = "fallos";
const COOKIE_PROFE = "__Host-profe";

const CABECERAS_SEGURIDAD = {
  "Content-Security-Policy":
    "default-src 'self'; img-src 'self' data:; style-src 'self'; script-src 'self'; font-src 'self'; form-action 'self'; frame-ancestors 'none'; base-uri 'self'; object-src 'none'",
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "strict-origin-when-cross-origin"
};

const formatoHora = new Intl.DateTimeFormat("es-ES", {
  timeZone: "Europe/Madrid",
  hour: "2-digit",
  minute: "2-digit"
});

// ---------- Utilidades ----------

function buscarTest(id) {
  return tests.find((t) => t.id === id) || null;
}

function escapar(texto) {
  return String(texto)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function leerCookie(request, nombre) {
  const cabecera = request.headers.get("Cookie") || "";
  for (const parte of cabecera.split(";")) {
    const [clave, ...resto] = parte.trim().split("=");
    if (clave === nombre) return resto.join("=");
  }
  return null;
}

function redirigir(url, cookies = []) {
  const cabeceras = new Headers({ Location: url, "Cache-Control": "no-store" });
  for (const c of cookies) cabeceras.append("Set-Cookie", c);
  return new Response(null, { status: 303, headers: cabeceras });
}

function sinCache(respuesta, estado) {
  const nueva = new Response(respuesta.body, {
    status: estado || respuesta.status,
    headers: respuesta.headers
  });
  nueva.headers.set("Cache-Control", "no-store");
  for (const [clave, valor] of Object.entries(CABECERAS_SEGURIDAD)) {
    if (!nueva.headers.has(clave)) nueva.headers.set(clave, valor);
  }
  return nueva;
}

function mismoOrigen(request) {
  const origen = request.headers.get("Origin");
  return !origen || origen === new URL(request.url).origin;
}

function soloPost(request) {
  if (request.method !== "POST") {
    return new Response("Método no permitido", { status: 405, headers: { Allow: "POST" } });
  }
  if (!mismoOrigen(request)) {
    return new Response("Origen no permitido", { status: 403 });
  }
  return null;
}

// ---------- Aperturas ----------

async function testsAbiertos(env) {
  const { results } = await env.DB.prepare("SELECT test, hasta FROM aperturas WHERE hasta > ?")
    .bind(Date.now())
    .all();
  return new Map(results.map((r) => [r.test, r.hasta]));
}

async function abiertoHasta(env, testId) {
  const fila = await env.DB.prepare("SELECT hasta FROM aperturas WHERE test = ? AND hasta > ?")
    .bind(testId, Date.now())
    .first();
  return fila ? fila.hasta : null;
}

// ---------- Sesión del profesor ----------

async function firmar(clave, mensaje) {
  const llave = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(clave),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const firma = await crypto.subtle.sign("HMAC", llave, new TextEncoder().encode(mensaje));
  return btoa(String.fromCharCode(...new Uint8Array(firma)))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

async function iguales(a, b) {
  // Compara dos textos sin dar pistas por el tiempo que tarda
  const [ha, hb] = await Promise.all([
    crypto.subtle.digest("SHA-256", new TextEncoder().encode(a)),
    crypto.subtle.digest("SHA-256", new TextEncoder().encode(b))
  ]);
  return crypto.subtle.timingSafeEqual(ha, hb);
}

// La sesión dura un día. La cookie va firmada para que no se pueda falsificar.
async function cookieSesion(env) {
  const caduca = Date.now() + SESION_PROFE_MS;
  const firma = await firmar(env.PROFE_CLAVE, `profe:${caduca}`);
  return `${COOKIE_PROFE}=${caduca}.${firma}; Max-Age=${SESION_PROFE_MS / 1000}; Path=/; HttpOnly; Secure; SameSite=Lax`;
}

function cookieSesionBorrada() {
  return `${COOKIE_PROFE}=; Max-Age=0; Path=/; HttpOnly; Secure; SameSite=Lax`;
}

async function esProfe(request, env) {
  if (!env.PROFE_CLAVE) return false;
  const valor = leerCookie(request, COOKIE_PROFE);
  if (!valor) return false;
  const [caduca, firma] = valor.split(".");
  if (!caduca || !firma || Number(caduca) < Date.now()) return false;
  return iguales(firma, await firmar(env.PROFE_CLAVE, `profe:${caduca}`));
}

// Fallos recientes de este navegador: momentos en milisegundos separados por guiones
function fallosNavegador(request) {
  const limite = Date.now() - VENTANA_FALLOS_MS;
  return (leerCookie(request, COOKIE_FALLOS) || "")
    .split("-")
    .map(Number)
    .filter((n) => Number.isFinite(n) && n > limite);
}

function cookieFallos(fallos) {
  if (fallos.length === 0) {
    return `${COOKIE_FALLOS}=; Max-Age=0; Path=/api/entrar; HttpOnly; Secure; SameSite=Strict`;
  }
  return `${COOKIE_FALLOS}=${fallos.join("-")}; Max-Age=${VENTANA_FALLOS_MS / 1000}; Path=/api/entrar; HttpOnly; Secure; SameSite=Strict`;
}

async function demasiadosFallosWeb(env) {
  const fila = await env.DB.prepare("SELECT COUNT(*) AS n FROM intentos WHERE momento > ?")
    .bind(Date.now() - VENTANA_FALLOS_MS)
    .first();
  return fila.n >= MAX_FALLOS_WEB;
}

async function anotarFalloWeb(env) {
  const ahora = Date.now();
  await env.DB.batch([
    env.DB.prepare("INSERT INTO intentos (momento) VALUES (?)").bind(ahora),
    env.DB.prepare("DELETE FROM intentos WHERE momento < ?").bind(ahora - 24 * UNA_HORA)
  ]);
}

function minutosHastaDesbloqueo(fallos) {
  const primero = Math.min(...fallos);
  return Math.max(1, Math.ceil((primero + VENTANA_FALLOS_MS - Date.now()) / 60000));
}

// ---------- Portada ----------

// La portada estática se completa aquí según quién la mira:
//   - alumnos: los tests abiertos son enlaces con su hora de cierre y los cerrados
//     son texto sin enlace con la nota "cerrado",
//   - profesor: todos los tests enlazados, con botones para abrir y cerrar,
//     y "Cerrar sesión" en lugar de "Autenticarse" en el menú.
async function portada(request, env, { aviso = "", cookies = [] } = {}) {
  const pagina = await env.ASSETS.fetch(new URL("/", request.url));
  if (!pagina.ok) return pagina;

  let abiertos = new Map();
  try {
    abiertos = await testsAbiertos(env);
  } catch (error) {
    console.error("No se pudo leer qué tests están abiertos", error);
  }
  const profe = await esProfe(request, env);

  const reescrita = new HTMLRewriter()
    .on("li[data-test]", {
      element(el) {
        if (!abiertos.has(el.getAttribute("data-test"))) {
          el.setAttribute("class", "lista-tests__elemento lista-tests__elemento--cerrado");
        }
      }
    })
    .on("a[data-test]", {
      element(el) {
        const id = el.getAttribute("data-test");
        const test = buscarTest(id);
        const hasta = abiertos.get(id);
        const estado = hasta
          ? `<span class="lista-tests__estado">abierto hasta las ${formatoHora.format(hasta)}</span>`
          : '<span class="lista-tests__estado">cerrado</span>';

        if (!hasta && !profe) {
          el.tagName = "span";
          el.removeAttribute("href");
        }

        let accion = "";
        if (profe && test) {
          accion = hasta
            ? `<form class="lista-tests__accion" method="post" action="/api/cerrar"><input type="hidden" name="test" value="${escapar(id)}"><button class="boton boton--pequeno boton--secundario" type="submit">Cerrar ${escapar(test.nombre)}</button></form>`
            : `<form class="lista-tests__accion" method="post" action="/api/abrir"><input type="hidden" name="test" value="${escapar(id)}"><button class="boton boton--pequeno" type="submit">Abrir ${escapar(test.nombre)} 1 hora</button></form>`;
        }
        el.after(estado + accion, { html: true });
      }
    })
    .on("[data-entrar]", {
      element(el) {
        if (profe) el.remove();
        else if (aviso) el.setAttribute("open", "");
      }
    })
    .on("[data-ajustes]", {
      element(el) {
        if (aviso) el.setAttribute("open", "");
      }
    })
    .on("[data-aviso]", {
      element(el) {
        if (aviso) {
          el.removeAttribute("hidden");
          el.setInnerContent(aviso);
        }
      }
    })
    .on("[data-salir]", {
      element(el) {
        if (profe) el.removeAttribute("hidden");
      }
    })
    .transform(pagina);

  const respuesta = sinCache(reescrita, 200);
  for (const c of cookies) respuesta.headers.append("Set-Cookie", c);
  return respuesta;
}

// ---------- Entrar y salir ----------

async function entrar(request, env) {
  const error = soloPost(request);
  if (error) return error;

  if (!env.PROFE_CLAVE) {
    return portada(request, env, { aviso: "Falta configurar la contraseña en Cloudflare (PROFE_CLAVE)." });
  }

  const fallos = fallosNavegador(request);
  if (fallos.length >= MAX_FALLOS_NAVEGADOR) {
    const minutos = minutosHastaDesbloqueo(fallos);
    return portada(request, env, {
      aviso: `Has fallado ${MAX_FALLOS_NAVEGADOR} veces. Desde este navegador podrás volver a probar dentro de ${minutos} ${minutos === 1 ? "minuto" : "minutos"}.`
    });
  }
  if (await demasiadosFallosWeb(env)) {
    return portada(request, env, { aviso: "Ha habido demasiados intentos fallidos. Prueba otra vez dentro de 5 minutos." });
  }

  const datos = await request.formData();
  const usuario = String(datos.get("usuario") || "").trim();
  const clave = String(datos.get("clave") || "");
  const usuarioBueno = await iguales(usuario.toLowerCase(), (env.PROFE_USUARIO || USUARIO_POR_DEFECTO).toLowerCase());
  const claveBuena = await iguales(clave, env.PROFE_CLAVE);

  if (!usuarioBueno || !claveBuena) {
    await anotarFalloWeb(env);
    fallos.push(Date.now());
    return portada(request, env, {
      aviso: "El usuario o la contraseña no son correctos.",
      cookies: [cookieFallos(fallos)]
    });
  }

  return redirigir("/", [cookieFallos([]), await cookieSesion(env)]);
}

async function salir(request) {
  const error = soloPost(request);
  if (error) return error;
  return redirigir("/", [cookieSesionBorrada()]);
}

// ---------- Abrir y cerrar tests (solo el profesor) ----------

async function cambiarApertura(request, env, abrir) {
  const error = soloPost(request);
  if (error) return error;
  if (!(await esProfe(request, env))) return redirigir("/");

  const datos = await request.formData();
  const test = buscarTest(String(datos.get("test") || ""));
  if (!test) return redirigir("/");

  if (abrir) {
    // Si ya estaba abierto, vuelve a contar una hora desde ahora
    await env.DB.prepare("INSERT OR REPLACE INTO aperturas (test, hasta) VALUES (?, ?)")
      .bind(test.id, Date.now() + UNA_HORA)
      .run();
  } else {
    await env.DB.prepare("DELETE FROM aperturas WHERE test = ?").bind(test.id).run();
  }
  return redirigir("/");
}

// ---------- Páginas de los tests ----------

// Un test cerrado no se puede ver: se vuelve a la portada. El profesor sí puede verlo.
async function paginaTest(request, env, testId) {
  if (!buscarTest(testId)) return env.ASSETS.fetch(request);

  let hasta = null;
  try {
    hasta = await abiertoHasta(env, testId);
  } catch (error) {
    console.error("No se pudo comprobar si el test está abierto", error);
  }
  if (!hasta && !(await esProfe(request, env))) return redirigir("/");

  return sinCache(await env.ASSETS.fetch(request));
}

// ---------- Respuestas de los alumnos ----------

async function guardarRespuesta(request, env) {
  const error = soloPost(request);
  if (error) return error;

  const datos = await request.formData();
  const testId = String(datos.get("test") || "");
  const opcionId = String(datos.get("opcion") || "");
  const test = buscarTest(testId);

  if (!test || !test.opciones.some((o) => o.id === opcionId)) {
    return redirigir("/");
  }

  const destino = `/tests/${testId}/solucion/${opcionId}/`;

  // Con el test cerrado no se guarda nada. El profesor puede probarlo y ver la solución.
  if (!(await abiertoHasta(env, testId))) {
    return (await esProfe(request, env)) ? redirigir(destino) : redirigir("/");
  }

  const nombreCookie = `respondido_${testId.replace(/[^a-z0-9]/g, "_")}`;
  if (leerCookie(request, nombreCookie)) {
    return redirigir(destino);
  }

  try {
    const fecha = new Date().toISOString().slice(0, 10);
    await env.DB.prepare("INSERT INTO respuestas (test, opcion, fecha) VALUES (?, ?, ?)")
      .bind(testId, opcionId, fecha)
      .run();
  } catch (error) {
    // Si la base de datos falla, el alumno ve la solución igualmente
    console.error("No se pudo guardar la respuesta", error);
    return redirigir(destino);
  }

  return redirigir(destino, [`${nombreCookie}=1; Max-Age=${UN_ANO_S}; Path=/; HttpOnly; Secure; SameSite=Lax`]);
}

// ---------- Entrada ----------

export default {
  async fetch(request, env) {
    const ruta = new URL(request.url).pathname;

    if (ruta === "/" || ruta === "/index.html") return portada(request, env);
    if (ruta === "/api/entrar") return entrar(request, env);
    if (ruta === "/api/salir") return salir(request);
    if (ruta === "/api/abrir") return cambiarApertura(request, env, true);
    if (ruta === "/api/cerrar") return cambiarApertura(request, env, false);
    if (ruta === "/api/respuesta") return guardarRespuesta(request, env);

    const test = ruta.match(/^\/tests\/([^/]+)/);
    if (test) return paginaTest(request, env, test[1]);

    return env.ASSETS.fetch(request);
  }
};
