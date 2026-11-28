// Una página de solución por cada opción de cada test: /tests/<test>/solucion/<opcion>/
import tests from "./tests.json" with { type: "json" };

export default function () {
  const lista = [];
  tests.forEach((test, i) => {
    for (const opcion of test.opciones) {
      lista.push({
        test,
        opcion,
        siguiente: tests[i + 1] || null
      });
    }
  });
  return lista;
}
