-- Quién trae un plato, elegido entre la gente
-- (`specs/compra-y-comidas-con-invitados.md` §4 y §10).
--
-- `lo_traen` es una lista JSON de identificadores: una persona, `familia:<id>`
-- o `casa`, la casa donde se come. `lo_trae` se queda con los nombres por
-- escrito, para lo apuntado antes y para el teléfono sin actualizar.
--
-- `.unavez` porque lleva `ALTER TABLE`.

ALTER TABLE plato ADD COLUMN lo_traen TEXT;
