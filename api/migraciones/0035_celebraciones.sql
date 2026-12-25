-- El cuaderno de celebraciones (specs/celebraciones.md §3).
--
-- Una fila de `celebracion` es una celebración en un año —Nochebuena, 2026—, y
-- `texto` es lo que se escribió tal cual, sin repartir. Dos años son la misma
-- celebración porque se llaman igual, no por un identificador común: así un año
-- de hace cinco se añade sin nada antes. `nota_celebracion` es cada cosa que
-- conviene repetir, cambiar, quitar u organizar.
--
-- Solo se transmiten a quien administra y vive en casa (`filtrado.js`).

CREATE TABLE IF NOT EXISTS celebracion (
  id             TEXT PRIMARY KEY,
  nombre         TEXT NOT NULL,
  anio           INTEGER NOT NULL,
  texto          TEXT,
  autor_id       TEXT REFERENCES persona(id),
  activo         INTEGER NOT NULL DEFAULT 1,
  creado_en      TEXT NOT NULL DEFAULT (datetime('now')),
  actualizado_en TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS nota_celebracion (
  id             TEXT PRIMARY KEY,
  celebracion_id TEXT NOT NULL REFERENCES celebracion(id),
  verbo          TEXT NOT NULL,
  tema           TEXT NOT NULL DEFAULT 'comida',
  titulo         TEXT NOT NULL,
  detalle        TEXT,
  autor_id       TEXT REFERENCES persona(id),
  activo         INTEGER NOT NULL DEFAULT 1,
  creado_en      TEXT NOT NULL DEFAULT (datetime('now')),
  actualizado_en TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_nota_celebracion ON nota_celebracion(celebracion_id);
