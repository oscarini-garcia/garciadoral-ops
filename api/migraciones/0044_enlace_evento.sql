-- Los enlaces con los que un invitado ve un evento sin tener la aplicación, uno
-- por invitado (`specs/pagina-para-invitados.md`). Como en `enlace_mcp`, aquí no
-- hay ningún secreto: la firma se recalcula y no se guarda.
CREATE TABLE IF NOT EXISTS enlace_evento (
  id            TEXT PRIMARY KEY,
  evento_id     TEXT NOT NULL REFERENCES evento(id),
  para          TEXT NOT NULL,
  creado_por_id TEXT REFERENCES persona(id),
  creado_en     TEXT NOT NULL,
  usado_en      TEXT,
  activo        INTEGER NOT NULL DEFAULT 1
);

CREATE INDEX IF NOT EXISTS idx_enlace_evento ON enlace_evento(evento_id);
