// Una página de solución por cada opción de cada test: /tests/<test>/solucion/<opcion>/
import tests from "./tests.json" with { type: "json" };

export default function () {
  const lista = [];
  tests.forEach((test) => {
    for (const opcion of test.opciones) {
      lista.push({
        test,
        opcion
      });
    }
  });
  return lista;
}
