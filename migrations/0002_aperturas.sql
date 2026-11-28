-- Tests abiertos: hasta cuándo (milisegundos desde 1970). Si no hay fila o ya ha pasado, el test está cerrado.
CREATE TABLE IF NOT EXISTS aperturas (
  test TEXT PRIMARY KEY,
  hasta INTEGER NOT NULL
);

-- Intentos fallidos de entrar en el panel del profesor, para frenar a quien pruebe contraseñas.
CREATE TABLE IF NOT EXISTS intentos (
  momento INTEGER NOT NULL
);
