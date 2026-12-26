-- Si alguien come como un niño o como un adolescente, para ajustar la compra de
-- una comida (`specs/compra-y-comidas-con-invitados.md` §4). Se marca a mano a
-- quien no tiene fecha de nacimiento; con ella, manda la fecha. Vacío es adulto.
ALTER TABLE persona ADD COLUMN edad TEXT;
