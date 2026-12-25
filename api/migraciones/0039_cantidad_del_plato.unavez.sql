-- Cuánto hay de cada plato y una nota suya
-- (specs/compra-y-comidas-con-invitados.md §4).
--
-- La cantidad es texto y no número porque se dice de muchas maneras: «2 kg»,
-- «3 bandejas», «9 a 10 litros». No entra en ninguna cuenta de la compra.
--
-- `.unavez` porque lleva `ALTER TABLE`.

ALTER TABLE plato ADD COLUMN cantidad TEXT;
ALTER TABLE plato ADD COLUMN nota TEXT;
