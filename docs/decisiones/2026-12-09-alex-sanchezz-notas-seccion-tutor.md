# El tutor ve las notas de su sección (HU-70)

- **Autor:** alex-sanchezz (con asistencia de IA)
- **Fecha:** 2026-12-09
- **HU / tarea:** HU-70 (vista del tutor): **Tutor › Calificaciones**
- **Estado:** en progreso (falta revisarla contra Figma `476:12624` y confirmar el alcance con el PO)

## Qué hice

**Tutor › Calificaciones** (`/app/tutor/calificaciones`) ya no es un placeholder. El tutor o cotutor ve, en solo lectura, las notas de los estudiantes de su sección:

- la nota oficial de cada competencia por estudiante en el periodo que elija, o en **Todo el año** (cada periodo y la nota final);
- con **Ítems**, los ítems que calificó cada docente;
- con **PDF**, la libreta del estudiante.

En el backend agregué `/api/calificaciones/tutor`. Ficha: [calificaciones.md](../modulos/calificaciones.md).

## Archivos principales

- `backend/src/main/java/com/galiledu/academico/aplicacion/ServicioNotasTutor.java` y `web/CalificacionTutorController.java`
- `frontend/src/features/calificaciones/components/calificaciones-tutor.tsx`
- `frontend/src/features/calificaciones/components/detalle-seccion.tsx` y `notas-estudiante.tsx`: aceptan `lector` («coordinador» o «tutor»)
- `frontend/src/features/calificaciones/api/reportes.ts`
- Pruebas: `NotasTutorIT` y `components/__tests__/calificaciones-tutor.test.tsx`

## Decisiones y por qué

- **Decisión:** la pantalla del tutor reutiliza el detalle de sección del Coordinador (HU-63, [decisión del 20/11](2026-11-20-alex-sanchezz-coordinador-ve-items.md)).
  **Por qué:**
  - Es la misma información (nota oficial por competencia y estudiante, ítems y libreta), y ya está probada.
  - Usa la misma nota oficial que ven el apoderado, el Coordinador y la libreta, así que nadie ve cifras distintas.
  - En la pantalla del tutor cambian dos cosas: el tutor elige el periodo en pestañas (empieza en el último que ya empezó) y no hay botón de cerrar.
  **Alternativas descartadas:** una tabla propia por curso (una letra por curso), porque la nota del curso es solo referencial ([decisión del 16/11](2026-11-16-alex-sanchezz-nota-oficial-competencia.md)).
- **Decisión:** el backend tiene endpoints propios del rol Tutor (`/calificaciones/tutor/...`), con la misma forma que los del Coordinador. Solo responde por las secciones ACTIVAS del año ACTIVO de las que el usuario es tutor o cotutor; es la misma regla de la conducta y reutiliza `RepositorioConducta.seccionDelTutor`. Una sección o matrícula ajena responde 404, no 403.
  **Por qué:**
  - Las rutas del Coordinador no exigen ser tutor de nada.
  - Abrirlas al rol Tutor le daría acceso a todas las secciones.
  - Con 404, conocer un id no confirma que exista.
- **Decisión:** las secciones con sus periodos salen de `GET /conducta/secciones`, sin un endpoint nuevo.
  **Por qué:** devuelve exactamente lo que se necesita: las secciones del tutor y, por cada periodo, si ya empezó.
- **Decisión:** solo lectura. Las notas las registra y modifica el docente de cada curso.

## Pendientes / problemas conocidos

- [ ] Revisar contra Figma `476:12624`: no estaba disponible al implementarla. Si el frame muestra otra cosa, manda Figma.
- [ ] Confirmar con el PO que el tutor puede ver los ítems de cada docente y descargar la libreta.

## Notas para quien siga

- `DetalleSeccion` funciona de dos maneras:
  - **Con `periodos` (tutor):** muestra una pestaña por periodo; las de los periodos que no empezaron salen deshabilitadas.
  - **Sin `periodos` (Coordinador):** sigue el periodo del reporte aunque se cambie con el detalle abierto.
- Al probarla en local, inicia sesión con `U20260004` y elige el rol **Tutor**.
