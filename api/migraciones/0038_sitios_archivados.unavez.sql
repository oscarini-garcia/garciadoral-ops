-- Un sitio se puede archivar en lugar de borrarlo (specs/ux.md §12.1).
--
-- Archivado sale de la lista y conserva sus apuntes; borrado sigue siendo
-- `activo = 0`. Lo que ya hay se queda como estaba: en la lista.
--
-- `.unavez` porque lleva `ALTER TABLE`.

ALTER TABLE lugar ADD COLUMN archivado INTEGER NOT NULL DEFAULT 0;
