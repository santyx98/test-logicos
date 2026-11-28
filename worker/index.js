// Recibe las respuestas de los tests y las guarda de forma anónima en D1.
// Todo lo demás lo sirven los archivos estáticos de _site.
import tests from "../src/_data/tests.json";

const UN_ANO = 60 * 60 * 24 * 365;

function opcionValida(testId, opcionId) {
  const test = tests.find((t) => t.id === testId);
  return Boolean(test && test.opciones.some((o) => o.id === opcionId));
}

function redirigir(url, cookie) {
  const cabeceras = new Headers({ Location: url });
  if (cookie) cabeceras.append("Set-Cookie", cookie);
  return new Response(null, { status: 303, headers: cabeceras });
}

async function guardarRespuesta(request, env) {
  if (request.method !== "POST") {
    return new Response("Método no permitido", { status: 405, headers: { Allow: "POST" } });
  }

  // Solo se aceptan respuestas enviadas desde la propia web
  const origen = request.headers.get("Origin");
  if (origen && origen !== new URL(request.url).origin) {
    return new Response("Origen no permitido", { status: 403 });
  }

  const datos = await request.formData();
  const test = String(datos.get("test") || "");
  const opcion = String(datos.get("opcion") || "");

  if (!opcionValida(test, opcion)) {
    return redirigir("/");
  }

  const destino = `/tests/${test}/solucion/${opcion}/`;
  const nombreCookie = `respondido_${test.replace(/[^a-z0-9]/g, "_")}`;
  const yaRespondido = (request.headers.get("Cookie") || "")
    .split(";")
    .some((c) => c.trim().startsWith(`${nombreCookie}=`));

  if (yaRespondido) {
    return redirigir(destino);
  }

  try {
    const fecha = new Date().toISOString().slice(0, 10);
    await env.DB.prepare("INSERT INTO respuestas (test, opcion, fecha) VALUES (?, ?, ?)")
      .bind(test, opcion, fecha)
      .run();
  } catch (error) {
    // Si la base de datos falla, el alumno ve la solución igualmente
    console.error("No se pudo guardar la respuesta", error);
    return redirigir(destino);
  }

  const cookie = `${nombreCookie}=1; Max-Age=${UN_ANO}; Path=/; HttpOnly; Secure; SameSite=Lax`;
  return redirigir(destino, cookie);
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === "/api/respuesta") {
      return guardarRespuesta(request, env);
    }
    return env.ASSETS.fetch(request);
  }
};
