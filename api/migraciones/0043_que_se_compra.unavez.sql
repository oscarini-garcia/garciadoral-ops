-- Qué platos de una comida se compran, y para cuántos
-- (`specs/compra-y-comidas-con-invitados.md` §5 y §10).
--
-- `se_compra` vacío es la regla —lo que no trae nadie o trae alguien de casa—;
-- 1 y 0 son lo elegido al hacer la compra. `para` vacío es lo que diga el menú
-- o, si no se puede comparar, los comensales.
--
-- `.unavez` porque lleva `ALTER TABLE`.

ALTER TABLE plato ADD COLUMN se_compra INTEGER;
ALTER TABLE plato ADD COLUMN para INTEGER;
