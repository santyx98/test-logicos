#!/usr/bin/env node
// Hook de Claude Code (UserPromptSubmit, en .claude/settings.json). Mismo archivo en las cuatro webs.
// Cuenta los mensajes de cada sesión y, cada 4, pide a Claude que recuerde en una línea
// que /clear vacía la conversación si la siguiente petición es otra tarea.
// Un hook no puede ejecutar /clear por sí mismo: solo puede recordarlo.

import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const CADA = 4;
let entrada = "";
for await (const trozo of process.stdin) entrada += trozo;
let sesion = "sin-sesion";
try { sesion = JSON.parse(entrada).session_id || sesion; } catch {}

const archivo = path.join(os.tmpdir(), `claude-mensajes-${sesion.replace(/[^\w-]/g, "")}.txt`);
let n = 0;
try { n = Number(fs.readFileSync(archivo, "utf8")) || 0; } catch {}
n += 1;
try { fs.writeFileSync(archivo, String(n)); } catch {}

if (n % CADA === 0) {
  process.stdout.write(JSON.stringify({
    hookSpecificOutput: {
      hookEventName: "UserPromptSubmit",
      additionalContext: `Este es el mensaje ${n} de la sesión. Al final de tu respuesta, en una sola línea, recuerda al usuario que si lo siguiente es otra tarea escriba /clear antes, y que si sigue con la misma no hace falta.`,
    },
  }));
}
