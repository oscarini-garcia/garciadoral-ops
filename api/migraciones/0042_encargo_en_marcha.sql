-- Lo que se le ha pedido a la IA y todavía no ha recogido el teléfono. iOS corta
-- la conexión al cambiar de aplicación, y sin esto la respuesta se perdía con
-- ella: ahora el Worker la termina, la deja aquí y el teléfono la recoge al
-- volver con el mismo identificador (`api/src/encargos.js`). Dura un día.
CREATE TABLE IF NOT EXISTS encargo (
  id          TEXT PRIMARY KEY,
  persona_id  TEXT NOT NULL,
  creado_en   TEXT NOT NULL,
  latido      TEXT NOT NULL,
  estado      INTEGER,
  respuesta   TEXT
);
