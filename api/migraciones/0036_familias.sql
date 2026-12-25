-- Las familias de Gente (specs/familias.md §2).
--
-- Una persona puede estar en varias —de hija en la de sus padres y de madre en
-- la suya—, así que la pertenencia va en su propia tabla y no en `persona`. No
-- tiene que ver con el círculo «familia», que son los cuatro de casa.

CREATE TABLE IF NOT EXISTS familia (
  id             TEXT PRIMARY KEY,
  nombre         TEXT NOT NULL,
  circulo        TEXT NOT NULL DEFAULT 'extendida',
  activo         INTEGER NOT NULL DEFAULT 1,
  creado_en      TEXT NOT NULL DEFAULT (datetime('now')),
  actualizado_en TEXT NOT NULL DEFAULT (datetime('now'))
);

-- El identificador es compuesto, `miembro:<familia>:<persona>`: volver a añadir
-- a alguien que se quitó es la misma fila, y dos teléfonos no la duplican.
CREATE TABLE IF NOT EXISTS familia_miembro (
  id             TEXT PRIMARY KEY,
  familia_id     TEXT NOT NULL REFERENCES familia(id),
  persona_id     TEXT NOT NULL REFERENCES persona(id),
  relacion       TEXT NOT NULL DEFAULT 'otro',
  activo         INTEGER NOT NULL DEFAULT 1,
  creado_en      TEXT NOT NULL DEFAULT (datetime('now')),
  actualizado_en TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_familia_miembro ON familia_miembro(familia_id);
