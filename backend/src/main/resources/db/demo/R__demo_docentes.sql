-- =====================================================================
-- Demo de docentes para probar a mano los buscadores de docentes (plan de pruebas, filas 23, 24 y 40):
-- "Asignar tutor" (tutor y cotutor) y "Docentes de <curso>" del plan de evaluación.
-- Se carga desde classpath:db/demo, que NO está en las pruebas de integración (PruebaIntegracion) ni en el
-- despliegue. Para cargarlo en local: FLYWAY_LOCATIONS=classpath:db/migration,classpath:db/datos-prueba,classpath:db/demo
--
-- Qué agrega (datos ficticios), sin tocar lo que ya exista:
--   · 10 tutores (U20268001 a U20268010) con los roles Docente y Tutor.
--   · 25 docentes (U20268011 a U20268035) con el rol Docente.
--   · En 2026, los tutores 1 a 9 son tutores de las 9 secciones de secundaria sin tutor (1.° B y de 2.° A a 5.° B;
--     solo si aún no tienen tutor) y el tutor 10 es cotutor de 1.° A (si aún no tiene cotutor). 2027 queda libre para asignar.
--   Todas las cuentas usan la contraseña común Galiledu2026.
-- =====================================================================
CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TEMP TABLE demo_docente (n int, nombres text, apellido_paterno text, apellido_materno text, sexo text,
                                tutor boolean) ON COMMIT DROP;
INSERT INTO demo_docente
VALUES (1, 'Jorge Luis', 'Salas', 'Medina', 'MASCULINO', true),
       (2, 'Rosa Elvira', 'Huamán', 'Quispe', 'FEMENINO', true),
       (3, 'Silvia', 'Herrera', 'Luna', 'FEMENINO', true),
       (4, 'Milagros', 'Chávez', 'Pinto', 'FEMENINO', true),
       (5, 'Héctor', 'Ramos', 'Cruz', 'MASCULINO', true),
       (6, 'Patricia', 'Vargas', 'León', 'FEMENINO', true),
       (7, 'Ricardo', 'Mendoza', 'Flores', 'MASCULINO', true),
       (8, 'Lucía', 'Castillo', 'Rojas', 'FEMENINO', true),
       (9, 'Fernando', 'Gutiérrez', 'Paz', 'MASCULINO', true),
       (10, 'Carmen Rosa', 'Díaz', 'Torres', 'FEMENINO', true),
       (11, 'Andrés', 'Quispe', 'Mamani', 'MASCULINO', false),
       (12, 'Beatriz', 'Salazar', 'Núñez', 'FEMENINO', false),
       (13, 'César Augusto', 'Rojas', 'Villanueva', 'MASCULINO', false),
       (14, 'Diana', 'Espinoza', 'Cárdenas', 'FEMENINO', false),
       (15, 'Eduardo', 'Paredes', 'Aguilar', 'MASCULINO', false),
       (16, 'Gabriela', 'Ríos', 'Montes', 'FEMENINO', false),
       (17, 'Iván', 'Morales', 'Campos', 'MASCULINO', false),
       (18, 'Julia', 'Fernández', 'Soto', 'FEMENINO', false),
       (19, 'Kevin', 'Ortiz', 'Benites', 'MASCULINO', false),
       (20, 'Laura', 'Navarro', 'Chumpitaz', 'FEMENINO', false),
       (21, 'Manuel', 'Sánchez', 'Ccori', 'MASCULINO', false),
       (22, 'Natalia', 'Peña', 'Arias', 'FEMENINO', false),
       (23, 'Óscar', 'Valdivia', 'Ruiz', 'MASCULINO', false),
       (24, 'Pilar', 'Huertas', 'Lozano', 'FEMENINO', false),
       (25, 'Raúl', 'Córdova', 'Ugarte', 'MASCULINO', false),
       (26, 'Sandra', 'Medina', 'Ayala', 'FEMENINO', false),
       (27, 'Tomás', 'Guerrero', 'Palomino', 'MASCULINO', false),
       (28, 'Úrsula', 'Bravo', 'Cáceres', 'FEMENINO', false),
       (29, 'Víctor', 'Ramírez', 'Alva', 'MASCULINO', false),
       (30, 'Ximena', 'Tello', 'Zapata', 'FEMENINO', false),
       (31, 'Yuri', 'Cabrera', 'Inga', 'MASCULINO', false),
       (32, 'Zoila', 'Prado', 'Mejía', 'FEMENINO', false),
       -- Dos homónimos de María Fernández: el usuario y el documento los distinguen en el buscador.
       (33, 'María', 'Fernández', 'Ríos', 'FEMENINO', false),
       (34, 'María', 'Fernández', 'Ruiz', 'FEMENINO', false),
       (35, 'Alberto', 'Luna', 'Gamarra', 'MASCULINO', false);

INSERT INTO personas.persona (id, tipo_documento, numero_documento, apellido_paterno, apellido_materno, nombres,
                              fecha_nacimiento, nacionalidad, sexo, celular, correo, distrito, direccion)
SELECT ('00000000-0000-0000-0000-0000000080' || lpad(n::text, 2, '0'))::uuid, 'DNI', '418000' || lpad(n::text, 2, '0'),
       apellido_paterno, apellido_materno, nombres, DATE '1980-01-01' + n * 97, 'Peruana', sexo,
       '9880000' || lpad(n::text, 2, '0'), 'docente' || lpad(n::text, 2, '0') || '@galiledu.edu.pe', 'Lima',
       'Av. Demo ' || n
FROM demo_docente
ON CONFLICT DO NOTHING;

INSERT INTO seguridad.usuario (id, persona_id, nombre_usuario, contrasena_hash, estado)
SELECT ('10000000-0000-0000-0000-0000000080' || lpad(n::text, 2, '0'))::uuid,
       ('00000000-0000-0000-0000-0000000080' || lpad(n::text, 2, '0'))::uuid,
       'U202680' || lpad(n::text, 2, '0'), crypt('Galiledu2026', gen_salt('bf', 10)), 'ACTIVO'
FROM demo_docente
ON CONFLICT DO NOTHING;

-- Todos dictan (Docente); los 10 primeros además son tutores.
INSERT INTO seguridad.usuario_rol (usuario_id, rol_codigo)
SELECT ('10000000-0000-0000-0000-0000000080' || lpad(n::text, 2, '0'))::uuid, 'DOCENTE'
FROM demo_docente
UNION ALL
SELECT ('10000000-0000-0000-0000-0000000080' || lpad(n::text, 2, '0'))::uuid, 'TUTOR'
FROM demo_docente
WHERE tutor
ON CONFLICT DO NOTHING;

-- 2026: los tutores 1 a 9 en 1.° B y de 2.° A a 5.° B de secundaria, solo donde la sección no tiene tutor y el docente aún no
-- es tutor de otra sección activa del año (un docente es tutor de una sola sección por año).
WITH destino (n, grado_codigo, seccion) AS (
    VALUES (1, 'SEC-1', 'B'), (2, 'SEC-2', 'A'), (3, 'SEC-2', 'B'), (4, 'SEC-3', 'A'), (5, 'SEC-3', 'B'),
           (6, 'SEC-4', 'A'), (7, 'SEC-4', 'B'), (8, 'SEC-5', 'A'), (9, 'SEC-5', 'B'))
UPDATE configuracion.seccion s
SET tutor_id = ('10000000-0000-0000-0000-0000000080' || lpad(d.n::text, 2, '0'))::uuid
FROM destino d
WHERE s.anio_escolar_id = '30000000-0000-0000-0000-000000002026'
  AND s.grado_codigo = d.grado_codigo AND s.nombre = d.seccion AND s.tutor_id IS NULL
  AND NOT EXISTS (SELECT 1 FROM configuracion.seccion o
                  WHERE o.anio_escolar_id = s.anio_escolar_id AND o.estado = 'ACTIVA'
                    AND o.tutor_id = ('10000000-0000-0000-0000-0000000080' || lpad(d.n::text, 2, '0'))::uuid);

-- El tutor 10 es cotutor de 1.° A de 2026 (la tutora es María Fernández).
UPDATE configuracion.seccion
SET cotutor_id = '10000000-0000-0000-0000-000000008010'
WHERE anio_escolar_id = '30000000-0000-0000-0000-000000002026' AND grado_codigo = 'SEC-1' AND nombre = 'A'
  AND cotutor_id IS NULL AND tutor_id IS DISTINCT FROM '10000000-0000-0000-0000-000000008010';
