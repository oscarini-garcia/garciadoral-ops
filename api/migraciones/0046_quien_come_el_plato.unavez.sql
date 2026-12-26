-- Cuántos adultos, adolescentes y niños comen un plato, si no son todos los de
-- la comida (`specs/compra-y-comidas-con-invitados.md` §5): un objeto en JSON.
-- Solo vale mientras `para` sean sus raciones; así, quien cambie `para` sin
-- saber de edades —Claude o un teléfono sin actualizar— manda.
ALTER TABLE plato ADD COLUMN para_edades TEXT;
