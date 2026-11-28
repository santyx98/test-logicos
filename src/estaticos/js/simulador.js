// Simulador del problema de las tres puertas (Monty Hall)
(function () {
  const seccion = document.getElementById("simulador");
  const boton = document.getElementById("simulador-boton");
  const salida = document.getElementById("simulador-resultado");
  if (!seccion || !boton || !salida) return;

  seccion.hidden = false;

  const azar = (n) => Math.floor(Math.random() * n);

  function partida() {
    const coche = azar(3);
    const eleccion = azar(3);
    // El presentador abre una puerta que no es la tuya y no tiene el coche
    const posibles = [0, 1, 2].filter((p) => p !== eleccion && p !== coche);
    const abierta = posibles[azar(posibles.length)];
    const cambio = [0, 1, 2].find((p) => p !== eleccion && p !== abierta);
    return { quedarse: eleccion === coche, cambiar: cambio === coche };
  }

  boton.addEventListener("click", function () {
    const total = 1000;
    let quedarse = 0;
    let cambiar = 0;
    for (let i = 0; i < total; i++) {
      const r = partida();
      if (r.quedarse) quedarse++;
      if (r.cambiar) cambiar++;
    }
    salida.textContent = `Cambiando de puerta: ${cambiar} coches de ${total}. Quedándote con la tuya: ${quedarse} de ${total}.`;
  });
})();
