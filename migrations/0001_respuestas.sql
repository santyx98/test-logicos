-- Respuestas anónimas: qué test, qué opción y qué día. Nada más.
CREATE TABLE IF NOT EXISTS respuestas (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  test TEXT NOT NULL,
  opcion TEXT NOT NULL,
  fecha TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_respuestas_test ON respuestas (test, opcion);
