-- Cuándo se hace una receta (specs/compra-y-comidas-con-invitados.md §6).
--
-- Una frase para toda la receta: «Hornear la víspera, regenerar el mismo día».
--
-- `.unavez` porque lleva `ALTER TABLE`.

ALTER TABLE receta ADD COLUMN cuando TEXT;
