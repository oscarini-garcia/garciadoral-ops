# Gente, por familias

Especificación de la 2.4.0. La gente de fuera de casa se conoce por familias y no de una en una, y la lista por círculos no lo dice. El modelo es el que Xmas OPS ya tiene probado.

## 1. Lo decidido

- Un conmutador «Personas · Familias» en Gente. **La lista de personas no cambia.** En agosto se probó a partirla con separadores, por ramas (`propuesta-ramas.html`), y se retiró; aquí la familia es una fila con su propia pantalla.
- Una persona puede estar en **varias familias**, con una relación en cada una: de hija en la de sus padres y de madre en la suya.
- La gente de Ballenita OPS y la de Xmas OPS **se copia una vez** y a partir de ahí se lleva aquí. Las aplicaciones siguen siendo independientes.

## 2. Los datos

- `familia`: nombre y círculo donde sale, `extendida` o `amigos`. No es el círculo «Familia», que son los cuatro de casa.
- El nombre va con guion entre los dos apellidos, «Pérez-Soler», y así se guarda aunque se escriba con espacio. Con más palabras, una partícula o un paréntesis se deja como venga. La migración `0037` lo puso en las que ya había y dio apellido a quien no lo tenía: los dos a un hijo, y uno a cada cabeza.
- `familia_miembro`: familia, persona y relación —`padre`, `madre`, `pareja`, `hijo`, `otro`—. Su identificador es `miembro:<familia>:<persona>`, así que volver a añadir a alguien es la misma fila.
- Las lee quien ya ve a las personas y las escribe solo quien administra. Quitar una familia no quita a nadie si no se pide (§3).
- El género no se deduce de un nombre: sin él se escribe «hijo/a».

## 3. Las pantallas

- **Familias**: por círculo, una fila por familia con los nombres de pila. Al final, «Sin familia» con cuántos son.
- **Una familia**: su gente, primero quien la encabeza, con la relación y el cumpleaños. «Añadir a alguien» busca o crea sin cerrar la hoja; un hijo creado ahí toma los apellidos de la familia si no se escriben otros. «Editar» cambia el nombre, el círculo y la relación de cada uno.
- **La ficha** de una persona dice en qué familias está. En la lista, quien no tiene parentesco lleva debajo el nombre de su familia.
- **Quitar** (2.5.0): al quitar una familia se elige si sale también su gente, con los nombres a la vista, y una persona suelta se quita desde el final de «Editar» en su ficha. No sale de Gente quien es de casa, tiene cuenta —las dos cosas las comprueba también el Worker— o está en un regalo, una idea, una ocasión o un evento; ni, al quitar una familia, quien está en otra. Quitar es apagar la ficha (`activa = 0`), no borrarla.
- **El buscador** encuentra también familias.

## 4. Pegar una lista

En el «+» de Gente. Una familia por línea:

```
Pérez Soler: Luis Pérez (padre), Marta Soler (madre), Nora (hija)
```

La relación es padre, madre, pareja, hijo, hija, hijo/a u otro. Antes de guardar se revisa qué se crea y quién está ya:

- Con apellidos, el mismo nombre es la misma persona, aunque salga en dos líneas.
- Sin apellidos, solo se reconoce a quien ya esté en esa familia, o a quien no esté en ninguna.
- Un nombre más corto o más largo que el de una ficha se propone con «¿es…?», y se toca para decir que no.
- Lo que no se entiende se enseña aparte y no se guarda. **Las fichas que ya existen no se modifican.**

Es también la manera de copiar datos sin que pasen por el repositorio, que es público.

## 5. Fuera

La edad por tramos, la asistencia y las raciones de Xmas OPS llegan con las comidas, después del 1 de enero de 2027.
