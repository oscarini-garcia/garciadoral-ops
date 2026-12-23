-- La compra y las comidas con invitados
-- (specs/compra-y-comidas-con-invitados.md §10).
--
-- Un tipo de evento nuevo, «Comida o cena», cuyos comensales van en
-- `evento.extra`; los platos de su menú; y la compra, que es una sola tabla:
-- sin `evento_id` es la lista General, y con él, la de esa comida.
--
-- Una receta puede ser «para invitados», y entonces no entra en las cenas de
-- diario. `ingredientes_datos` son sus ingredientes con cantidad, unidad y
-- sección, para `raciones` personas; el texto de `ingredientes` sigue siendo lo
-- que se lee. Un plato que no llega a receta —«Jamón»— los lleva él mismo.
--
-- `.unavez` porque lleva `ALTER TABLE`.

INSERT OR IGNORE INTO tipo_evento (id, nombre, emoji, lleva_regalos, orden)
VALUES ('comida', 'Comida o cena', '🍽️', 0, 13);

CREATE TABLE IF NOT EXISTS plato (
  id                 TEXT PRIMARY KEY,
  evento_id          TEXT NOT NULL REFERENCES evento(id),
  nombre             TEXT NOT NULL,
  parte              TEXT NOT NULL DEFAULT 'principal',
  orden              INTEGER NOT NULL DEFAULT 0,
  receta_id          TEXT REFERENCES receta(id),
  lo_trae            TEXT,
  raciones           INTEGER,
  ingredientes_datos TEXT,
  autor_id           TEXT REFERENCES persona(id),
  activo             INTEGER NOT NULL DEFAULT 1,
  creado_en          TEXT NOT NULL DEFAULT (datetime('now')),
  actualizado_en     TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_plato_evento ON plato(evento_id);

CREATE TABLE IF NOT EXISTS compra (
  id              TEXT PRIMARY KEY,
  evento_id       TEXT REFERENCES evento(id),
  nombre          TEXT NOT NULL,
  cantidad        REAL,
  unidad          TEXT,
  seccion         TEXT NOT NULL DEFAULT 'otros',
  nota            TEXT,
  platos          TEXT,
  origen          TEXT NOT NULL DEFAULT 'mano',
  comprado_en     TEXT,
  comprado_por_id TEXT REFERENCES persona(id),
  autor_id        TEXT REFERENCES persona(id),
  activo          INTEGER NOT NULL DEFAULT 1,
  creado_en       TEXT NOT NULL DEFAULT (datetime('now')),
  actualizado_en  TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_compra_evento ON compra(evento_id);

ALTER TABLE receta ADD COLUMN para_invitados INTEGER NOT NULL DEFAULT 0;
ALTER TABLE receta ADD COLUMN raciones INTEGER;
ALTER TABLE receta ADD COLUMN ingredientes_datos TEXT;
