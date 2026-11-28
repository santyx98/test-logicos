// Worker de Test Lógicos.
// Se ocupa de lo que no puede hacer una web estática:
//   - bloquear los tests cerrados y abrirlos durante una hora con la contraseña
//     del profesor (secreto PROFE_CLAVE en Cloudflare),
//   - marcar en la portada qué tests están abiertos,
//   - guardar las respuestas de forma anónima en D1.
// Todo lo demás lo sirven los archivos estáticos de _site.
import tests from "../src/_data/tests.json";

const UNA_HORA = 60 * 60 * 1000;
const UN_ANO_S = 60 * 60 * 24 * 365;
const MAX_INTENTOS = 10;
const VENTANA_INTENTOS_MS = 15 * 60 * 1000;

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

// La página /cerrado/ trae el formulario de la contraseña. Aquí se rellena con el test
// que se ha pedido y, si hace falta, con un aviso.
async function paginaCerrada(request, env, test, aviso = "") {
  const pagina = await env.ASSETS.fetch(new URL("/cerrado/", request.url));
  const reescrita = new HTMLRewriter()
    .on("[data-nombre-test]", {
      element(el) {
        el.setInnerContent(test.nombre);
      }
    })
    .on("input[name=test]", {
      element(el) {
        el.setAttribute("value", test.id);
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
    .transform(pagina);
  return sinCache(reescrita, 200);
}

// ---------- Portada: marca abiertos y cerrados ----------

async function portada(request, env) {
  const pagina = await env.ASSETS.fetch(request);
  if (!pagina.ok) return pagina;

  let abiertos = new Map();
  try {
    abiertos = await testsAbiertos(env);
  } catch (error) {
    console.error("No se pudo leer qué tests están abiertos", error);
  }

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
        const hasta = abiertos.get(el.getAttribute("data-test"));
        if (hasta) {
          el.after(`<span class="lista-tests__estado">abierto hasta las ${formatoHora.format(hasta)}</span>`, { html: true });
        } else {
          el.after('<span class="lista-tests__estado">cerrado</span>', { html: true });
        }
      }
    })
    .transform(pagina);

  return sinCache(reescrita);
}

// ---------- Páginas de los tests ----------

async function paginaTest(request, env, testId) {
  const test = buscarTest(testId);
  if (!test) return env.ASSETS.fetch(request);

  let hasta = null;
  try {
    hasta = await abiertoHasta(env, testId);
  } catch (error) {
    console.error("No se pudo comprobar si el test está abierto", error);
  }
  if (!hasta) return paginaCerrada(request, env, test);

  return sinCache(await env.ASSETS.fetch(request));
}

// ---------- Respuestas de los alumnos ----------

async function guardarRespuesta(request, env) {
  if (request.method !== "POST") {
    return new Response("Método no permitido", { status: 405, headers: { Allow: "POST" } });
  }
  if (!mismoOrigen(request)) {
    return new Response("Origen no permitido", { status: 403 });
  }

  const datos = await request.formData();
  const testId = String(datos.get("test") || "");
  const opcionId = String(datos.get("opcion") || "");
  const test = buscarTest(testId);

  if (!test || !test.opciones.some((o) => o.id === opcionId)) {
    return redirigir("/");
  }
  if (!(await abiertoHasta(env, testId))) {
    return redirigir(`/tests/${testId}/`);
  }

  const destino = `/tests/${testId}/solucion/${opcionId}/`;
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

// ---------- Abrir un test con la contraseña del profesor ----------

async function iguales(a, b) {
  // Compara dos textos sin dar pistas por el tiempo que tarda
  const [ha, hb] = await Promise.all([
    crypto.subtle.digest("SHA-256", new TextEncoder().encode(a)),
    crypto.subtle.digest("SHA-256", new TextEncoder().encode(b))
  ]);
  return crypto.subtle.timingSafeEqual(ha, hb);
}

async function demasiadosIntentos(env) {
  const fila = await env.DB.prepare("SELECT COUNT(*) AS n FROM intentos WHERE momento > ?")
    .bind(Date.now() - VENTANA_INTENTOS_MS)
    .first();
  return fila.n >= MAX_INTENTOS;
}

async function anotarIntento(env) {
  const ahora = Date.now();
  await env.DB.batch([
    env.DB.prepare("INSERT INTO intentos (momento) VALUES (?)").bind(ahora),
    env.DB.prepare("DELETE FROM intentos WHERE momento < ?").bind(ahora - 24 * UNA_HORA)
  ]);
}

async function abrirTest(request, env) {
  if (request.method !== "POST") {
    return new Response("Método no permitido", { status: 405, headers: { Allow: "POST" } });
  }
  if (!mismoOrigen(request)) {
    return new Response("Origen no permitido", { status: 403 });
  }

  const datos = await request.formData();
  const test = buscarTest(String(datos.get("test") || ""));
  if (!test) return redirigir("/");

  if (!env.PROFE_CLAVE) {
    return paginaCerrada(request, env, test, "Falta configurar la contraseña en Cloudflare (secreto PROFE_CLAVE).");
  }
  if (await demasiadosIntentos(env)) {
    return paginaCerrada(request, env, test, "Demasiados intentos fallidos. Prueba otra vez dentro de 15 minutos.");
  }
  if (!(await iguales(String(datos.get("clave") || ""), env.PROFE_CLAVE))) {
    await anotarIntento(env);
    return paginaCerrada(request, env, test, "La contraseña no es correcta.");
  }

  // Si ya estaba abierto, vuelve a contar una hora desde ahora
  await env.DB.prepare("INSERT OR REPLACE INTO aperturas (test, hasta) VALUES (?, ?)")
    .bind(test.id, Date.now() + UNA_HORA)
    .run();
  return redirigir(`/tests/${test.id}/`);
}

// ---------- Entrada ----------

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const ruta = url.pathname;

    if (ruta === "/" || ruta === "/index.html") {
      return portada(request, env);
    }
    if (ruta === "/api/abrir") {
      return abrirTest(request, env);
    }
    if (ruta === "/api/respuesta") {
      return guardarRespuesta(request, env);
    }
    const test = ruta.match(/^\/tests\/([^/]+)/);
    if (test) {
      return paginaTest(request, env, test[1]);
    }
    return env.ASSETS.fetch(request);
  }
};
