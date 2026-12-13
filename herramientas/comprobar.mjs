#!/usr/bin/env node
// Comprobaciones automáticas antes de publicar. Mismo archivo en las cuatro webs
// (Caerellia, Valenti Oposiciones, Al Norte y Test Lógicos): si lo cambias en una,
// cópialo a las demás.
//
//   node herramientas/comprobar.mjs            todas las comprobaciones
//   node herramientas/comprobar.mjs --sin-textos   sin la de G1.2 (texto de la titular)
//   node herramientas/comprobar.mjs --todo         enlaces de toda la web, no solo lo cambiado
//
// 1. Compila (si la web tiene "npm run construir") y para si la compilación falla.
// 2. Enlaces e imágenes locales rotos, distinguiendo mayúsculas como GitHub Pages
//    y Cloudflare (aunque Windows no las distinga). Aquí salen las carátulas que no cargan.
//    Solo en las páginas y hojas de estilo cuyo resultado ha cambiado desde la última
//    comprobación correcta (la lista está en .git/comprobar-cache.json). La primera vez
//    en cada clon, si se ha borrado o renombrado algún archivo, o con --todo, revisa todas.
// 3. Signos prohibidos por G1.2 en las líneas añadidas o cambiadas desde el último commit.
// 4. Datos propios de la web, si existe herramientas/datos.mjs.
//
// Sale con código 1 si hay errores. Los avisos no bloquean.

import { execSync, spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import crypto from "node:crypto";

const sh = (cmd, cwd) => execSync(cmd, { cwd, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], maxBuffer: 64 * 1024 * 1024 });
const raiz = sh("git rev-parse --show-toplevel").trim();
const args = process.argv.slice(2);
const errores = [];
const avisos = [];

// 1. Compilación
let pkg = {};
try { pkg = JSON.parse(fs.readFileSync(path.join(raiz, "package.json"), "utf8")); } catch {}
const eleventy = Boolean(pkg.scripts && pkg.scripts.construir);
if (eleventy) {
  if (!fs.existsSync(path.join(raiz, "node_modules"))) {
    const i = spawnSync("npm ci --no-audit --no-fund", { cwd: raiz, shell: true, encoding: "utf8" });
    if (i.status !== 0) errores.push("npm ci ha fallado:\n" + (i.stderr || i.stdout).slice(-1500));
  }
  if (!errores.length) {
    const c = spawnSync("npm run construir", { cwd: raiz, shell: true, encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
    if (c.status !== 0) errores.push("La compilación (npm run construir) ha fallado:\n" + ((c.stderr || "") + (c.stdout || "")).slice(-2500));
  }
}

// 2. Enlaces e imágenes locales
function archivosPublicados() {
  if (eleventy) {
    const dir = path.join(raiz, "_site");
    const lista = [];
    const andar = (d, rel) => {
      for (const e of fs.readdirSync(d, { withFileTypes: true })) {
        const r = rel ? rel + "/" + e.name : e.name;
        if (e.isDirectory()) andar(path.join(d, e.name), r); else lista.push(r);
      }
    };
    if (fs.existsSync(dir)) andar(dir, "");
    return { base: dir, lista };
  }
  // Web de HTML a mano: lo que git sube (los nombres exactos, con sus mayúsculas)
  const lista = sh("git ls-files -z && git ls-files -z --others --exclude-standard", raiz).split("\0").filter(Boolean);
  return { base: raiz, lista };
}

if (!errores.length) {
  const { base, lista } = archivosPublicados();
  const existe = new Set(lista);
  const conBarra = new Set(lista.map((f) => f.replace(/\/index\.html$/, "")));
  const ignorar = /^(https?:|\/\/|mailto:|tel:|data:|javascript:|#|%23|\{|\$)/i;
  const rotos = new Map();
  const conError = new Set();
  const cacheRuta = path.join(sh("git rev-parse --absolute-git-dir", raiz).trim(), "comprobar-cache.json");
  let cache = {};
  try { cache = JSON.parse(fs.readFileSync(cacheRuta, "utf8")); } catch {}
  let borrados = false;
  try { borrados = /^[DR]/m.test(sh("git diff HEAD --name-status --no-color", raiz)); } catch {}
  if (borrados || args.includes("--todo")) cache = {};
  const nuevoCache = {};
  let revisadas = 0;
  const revisar = (desde, valor) => {
    let v = valor.trim().replace(/&amp;/g, "&");
    if (!v || ignorar.test(v)) return;
    v = v.split("#")[0].split("?")[0];
    if (!v) return;
    try { v = decodeURI(v); } catch {}
    let rel;
    if (v.startsWith("/")) rel = v.slice(1);
    else rel = path.posix.normalize(path.posix.join(path.posix.dirname(desde), v));
    rel = rel.replace(/\/$/, "");
    if (rel === "" || rel === ".") return;
    if (existe.has(rel) || existe.has(rel + "/index.html") || conBarra.has(rel)) return;
    if (!rotos.has(rel)) rotos.set(rel, new Set());
    rotos.get(rel).add(desde);
    conError.add(desde);
  };
  for (const f of lista) {
    if (!/\.(html|css)$/i.test(f)) continue;
    if (/^(CLAUDE\.md|docs\/|\.claude\/|herramientas\/|node_modules\/)/.test(f)) continue;
    const texto = fs.readFileSync(path.join(base, f), "utf8");
    const huella = crypto.createHash("sha1").update(texto).digest("hex");
    nuevoCache[f] = huella;
    if (cache[f] === huella) continue;
    revisadas++;
    if (f.endsWith(".html")) {
      for (const m of texto.matchAll(/\s(?:src|href|poster|data-src)\s*=\s*["']([^"']+)["']/gi)) revisar(f, m[1]);
      for (const m of texto.matchAll(/\ssrcset\s*=\s*["']([^"']+)["']/gi)) for (const p of m[1].split(",")) revisar(f, p.trim().split(/\s+/)[0]);
    }
    for (const m of texto.matchAll(/url\(\s*["']?([^"')]+)["']?\s*\)/gi)) revisar(f, m[1]);
  }
  for (const f of conError) delete nuevoCache[f];
  try { fs.writeFileSync(cacheRuta, JSON.stringify(nuevoCache)); } catch {}
  avisos.push(`Enlaces revisados en ${revisadas} archivo(s) cambiado(s).`);
  for (const [rel, desde] of rotos) {
    const ej = [...desde].slice(0, 3).join(", ") + (desde.size > 3 ? ` y ${desde.size - 3} más` : "");
    errores.push(`No existe /${rel} (enlazado desde ${ej})`);
  }
}

// 3. Signos de G1.2 en lo añadido desde el último commit
if (!args.includes("--sin-textos")) {
  let diff = "";
  try { diff = sh("git diff HEAD -U0 --no-color --no-ext-diff", raiz); } catch { diff = ""; }
  const texto = /\.(md|html|json|njk|ya?ml)$/i;
  const fuera = /^(CLAUDE\.md|docs\/|\.claude\/|herramientas\/|instrucciones-[^/]*\.md$|package(-lock)?\.json$)/;
  const prohibidos = [
    [/[—–]/, "raya o semirraya"],
    [/·/, "punto medio"],
    [/[«»]/, "comillas angulares"],
    [/[←-⇿]|->|=>/, "flecha"],
    [/[•▪►✓✔]/, "viñeta o marca de verificación"],
    [/(?![©®™])\p{Extended_Pictographic}/u, "emoji"],
  ];
  let archivo = null, linea = 0;
  for (const l of diff.split("\n")) {
    if (l.startsWith("+++ ")) { archivo = l.startsWith("+++ b/") ? l.slice(6) : null; continue; }
    const h = l.match(/^@@ -\S+ \+(\d+)/);
    if (h) { linea = Number(h[1]); continue; }
    if (!archivo || !l.startsWith("+")) continue;
    const n = linea++;
    if (!texto.test(archivo) || fuera.test(archivo)) continue;
    let t = l.slice(1).replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/gi, "");
    if (archivo.endsWith(".html")) t = t.replace(/=>|->/g, ""); // código en línea
    const hallados = prohibidos.filter(([re]) => re.test(t)).map(([, nombre]) => nombre);
    const prosa = /\.(md|json)$/i.test(archivo) ? t.replace(/&[#a-z0-9]+;/gi, "") : null;
    if (prosa && /;/.test(prosa)) hallados.push("punto y coma");
    if (/[^\s,(]\s*,\s+y\s/.test(t.replace(/<[^>]+>/g, ""))) hallados.push("coma antes de “y”");
    if (hallados.length) errores.push(`${archivo}:${n}: ${hallados.join(", ")}: ${t.trim().slice(0, 90)}`);
  }
}

// 4. Datos propios de la web
const datos = path.join(raiz, "herramientas", "datos.mjs");
if (fs.existsSync(datos)) {
  const m = await import(pathToFileURL(datos).href);
  const r = await m.default(raiz);
  errores.push(...(r.errores || []));
  avisos.push(...(r.avisos || []));
}

for (const a of avisos) console.log("Aviso: " + a);
if (errores.length) {
  console.error(`Comprobación con ${errores.length} error(es):\n- ` + errores.slice(0, 60).join("\n- ") + (errores.length > 60 ? `\n- y ${errores.length - 60} más` : ""));
  process.exit(1);
}
console.log("Comprobación correcta" + (eleventy ? " (compilación, enlaces, textos y datos)." : " (enlaces, textos y datos)."));
