// Modo oscuro: se aplica antes de pintar la página para que no parpadee.
// Sin JavaScript, la web sigue la preferencia del sistema (prefers-color-scheme).
(function () {
  var raiz = document.documentElement;
  var guardado = null;
  try {
    guardado = localStorage.getItem("tema");
  } catch (e) {}
  if (guardado === "oscuro" || guardado === "claro") raiz.setAttribute("data-tema", guardado);

  function oscuroActivo() {
    var tema = raiz.getAttribute("data-tema");
    if (tema) return tema === "oscuro";
    return window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches;
  }

  document.addEventListener("DOMContentLoaded", function () {
    var boton = document.querySelector("[data-cambiar-tema]");
    if (!boton) return;
    function rotular() {
      boton.textContent = oscuroActivo() ? "Modo claro" : "Modo oscuro";
    }
    rotular();
    boton.hidden = false;
    boton.addEventListener("click", function () {
      var nuevo = oscuroActivo() ? "claro" : "oscuro";
      raiz.setAttribute("data-tema", nuevo);
      try {
        localStorage.setItem("tema", nuevo);
      } catch (e) {}
      rotular();
    });
  });
})();
