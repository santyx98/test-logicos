#!/usr/bin/env node
// Hook de Claude Code (PreToolUse sobre Bash, en .claude/settings.json).
// Antes de cada "git commit" ejecuta herramientas/comprobar.mjs y, si falla,
// bloquea el commit y le pasa a Claude la lista de errores.
// Si el texto marcado es de la titular o del usuario (G1.1), Claude lo confirma con
// el usuario y repite el commit con SALTAR_TEXTOS=1 delante.

import { spawnSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

let entrada = "";
for await (const trozo of process.stdin) entrada += trozo;
let cmd = "";
try { cmd = JSON.parse(entrada).tool_input?.command || ""; } catch { process.exit(0); }
if (!/\bgit\b[^|;&]*\bcommit\b/.test(cmd) || /--dry-run/.test(cmd)) process.exit(0);

const script = path.join(path.dirname(fileURLToPath(import.meta.url)), "comprobar.mjs");
const extra = /SALTAR_TEXTOS=1/.test(cmd) ? ["--sin-textos"] : [];
const r = spawnSync(process.execPath, [script, ...extra], { cwd: path.resolve(path.dirname(script), ".."), encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
if (r.status === 0) process.exit(0);
process.stderr.write(
  ((r.stderr || "") + (r.stdout || "")).trim() +
  "\n\nCommit bloqueado. Corrige lo que se pueda. Si el texto marcado es de la titular o del usuario, pregúntale y, si lo confirma, repite el commit con SALTAR_TEXTOS=1 delante.\n"
);
process.exit(2);
