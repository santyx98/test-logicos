export default function (eleventyConfig) {
  eleventyConfig.addPassthroughCopy({ "src/estaticos": "/" });

  // Texto de una opción a partir de su id
  eleventyConfig.addFilter("opcion", (test, id) => test.opciones.find((o) => o.id === id));

  // Número de orden del test en la lista (empieza en 1)
  eleventyConfig.addFilter("numero", (tests, id) => tests.findIndex((t) => t.id === id) + 1);

  eleventyConfig.addFilter("json", (valor) => JSON.stringify(valor));

  return {
    dir: { input: "src", output: "_site", includes: "_includes", layouts: "_includes/plantillas" },
    templateFormats: ["njk", "md"],
    htmlTemplateEngine: "njk"
  };
}
