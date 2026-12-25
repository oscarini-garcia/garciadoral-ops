-- Los nombres de familia, con guion, y los apellidos que faltan (specs/familias.md §2).
--
-- «Pérez Soler» pasa a «Pérez-Soler», como ya se escribían las de amigos. Solo
-- las de dos palabras: con más, una partícula o un paréntesis no se sabe por
-- dónde se parte.
UPDATE familia
   SET nombre = replace(trim(nombre), ' ', '-'),
       actualizado_en = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
 WHERE trim(nombre) LIKE '% %'
   AND trim(nombre) NOT LIKE '% % %'
   AND nombre NOT LIKE '%-%' AND nombre NOT LIKE '%(%' AND nombre NOT LIKE '%?%'
   AND lower(nombre) NOT LIKE 'de %' AND lower(nombre) NOT LIKE 'del %' AND lower(nombre) NOT LIKE 'la %';

-- Un hijo sin apellidos lleva los dos de la familia.
UPDATE persona
   SET apellidos = (SELECT replace(f.nombre, '-', ' ')
                      FROM familia_miembro m JOIN familia f ON f.id = m.familia_id
                     WHERE m.persona_id = persona.id AND m.activo = 1 AND f.activo = 1 AND m.relacion = 'hijo'
                       AND f.nombre LIKE '%-%' AND f.nombre NOT LIKE '%-%-%' AND f.nombre NOT LIKE '%(%' AND f.nombre NOT LIKE '%?%'
                     ORDER BY m.rowid LIMIT 1),
       actualizado_en = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
 WHERE trim(apellidos) = '' AND activa = 1
   AND EXISTS (SELECT 1 FROM familia_miembro m JOIN familia f ON f.id = m.familia_id
                WHERE m.persona_id = persona.id AND m.activo = 1 AND f.activo = 1 AND m.relacion = 'hijo'
                  AND f.nombre LIKE '%-%' AND f.nombre NOT LIKE '%-%-%' AND f.nombre NOT LIKE '%(%' AND f.nombre NOT LIKE '%?%');

-- De los dos que encabezan, cada uno lleva uno: si el otro ya tiene el suyo, el
-- que queda; si no lo tiene ninguno, en el orden en que se apuntaron. Con uno
-- solo, o con tres, no se toca. «Otro» tampoco: no se sabe de quién es.
CREATE TABLE apellido_por_familia AS
WITH cabezas AS (
  SELECT m.persona_id, m.familia_id, trim(p.apellidos) AS suyos,
         substr(f.nombre, 1, instr(f.nombre, '-') - 1) AS primero,
         substr(f.nombre, instr(f.nombre, '-') + 1) AS segundo,
         row_number() OVER (PARTITION BY m.familia_id ORDER BY m.rowid) AS puesto,
         count(*) OVER (PARTITION BY m.familia_id) AS cuantos
    FROM familia_miembro m
    JOIN familia f ON f.id = m.familia_id AND f.activo = 1
    JOIN persona p ON p.id = m.persona_id AND p.activa = 1
   WHERE m.activo = 1 AND m.relacion IN ('padre', 'madre', 'pareja')
     AND f.nombre LIKE '%-%' AND f.nombre NOT LIKE '%-%-%' AND f.nombre NOT LIKE '%(%' AND f.nombre NOT LIKE '%?%'
)
SELECT a.persona_id,
       CASE WHEN b.suyos || ' ' LIKE a.primero || ' %' THEN a.segundo
            WHEN b.suyos || ' ' LIKE a.segundo || ' %' THEN a.primero
            WHEN a.puesto = 1 THEN a.primero
            ELSE a.segundo END AS apellido
  FROM cabezas a JOIN cabezas b ON b.familia_id = a.familia_id AND b.persona_id <> a.persona_id
 WHERE a.cuantos = 2 AND a.suyos = '';

UPDATE persona
   SET apellidos = (SELECT apellido FROM apellido_por_familia x WHERE x.persona_id = persona.id LIMIT 1),
       actualizado_en = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
 WHERE id IN (SELECT persona_id FROM apellido_por_familia);

DROP TABLE apellido_por_familia;
