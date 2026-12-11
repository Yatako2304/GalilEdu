# Consolidado PDF de toda la sección del tutor

- **Autor:** josezavaleta
- **Fecha:** 2026-12-10
- **HU / tarea:** HU-70 · ampliar Calificaciones del tutor con el consolidado de sección
- **Estado:** terminado

## Qué hice

Agregué **Generar consolidado** en Calificaciones del tutor. Descarga un PDF con todos los estudiantes de la sección y sus notas oficiales por competencia según la pestaña elegida: un periodo o todos los periodos y la nota final en **Todo el año**. Los encabezados identifican los cursos que aportan a cada competencia.

## Archivos principales

- `backend/src/main/java/com/galiledu/academico/aplicacion/ServicioNotasTutor.java`
- `backend/src/main/java/com/galiledu/academico/web/CalificacionTutorController.java`
- `backend/src/main/java/com/galiledu/academico/infraestructura/ArchivoConsolidadoSeccion.java`
- `frontend/src/features/calificaciones/components/detalle-seccion.tsx`
- `frontend/src/features/calificaciones/api/reportes.ts`
- `backend/src/test/java/com/galiledu/academico/NotasTutorIT.java` y `ArchivoConsolidadoSeccionTests.java`
- `frontend/src/features/calificaciones/components/__tests__/calificaciones-tutor.test.tsx`
- `docs/pruebas.md` (regenerado con `node docs/generar-pruebas.mjs`)

## Decisiones y por qué

- **Decisión:** ampliar la [vista del tutor del 09/12](2026-12-09-alex-sanchezz-notas-seccion-tutor.md) con un reporte conjunto, además de las libretas individuales.
  **Por qué:** josezavaleta pidió descargar el consolidado completo desde la selección actual. Es una ampliación expresa del usuario, sin un frame nuevo de Figma; usa el botón, icono y tarjeta compartidos y el estilo PDF existente.
  **Alternativas descartadas:** descargar una libreta por estudiante o pedir filtros adicionales para el mismo periodo.
- **Decisión:** reutilizar las notas oficiales calculadas por `ServicioReportesNotas.notasSeccion` y el generador PDF del módulo. Se conservan notas pendientes, ausencias, escala y niveles; no se recalculan en el navegador ni se agrega un promedio entre competencias.
  **Por qué:** el documento y la tabla deben mostrar las mismas notas y respetar las decisiones de la nota oficial por competencia y de los registros faltantes.
  **Alternativas descartadas:** tratar cada curso como una nota oficial independiente o convertir los pendientes en cero.
- **Decisión:** usar una ruta propia del Tutor y validar la tutoría antes de generar el documento. Un periodo ajeno al año responde 400; una sección ajena, inactiva o fuera del año activo responde 404. Tutor y cotutor tienen los mismos permisos.
  **Por qué:** el reporte completo no debe ampliar el acceso a otras secciones.
  **Alternativas descartadas:** reutilizar una ruta del Coordinador o confiar en los identificadores que envía el navegador.

## Validación

- Backend: `verify` correcto; 552 pruebas unitarias y 1423 de integración contabilizadas, sin fallos ni errores y con 5 omisiones existentes. Incluye descarga por periodo y anual, tutor y cotutor, acceso sin dictar los cursos, rechazo de otras secciones, de periodos ajenos y de otros roles.
- Frontend: `npm run lint`, `npm run check-types` y `npm test -- --run` correctos; 167 archivos y 1433 pruebas aprobadas. Comprueba la sección y periodo enviados al descargar, el modo anual sin filtro, el nombre de archivo, los errores recuperables y la desactivación sin alumnos.
- PDF: pruebas con escala vigesimal y cualitativa, cero, pendientes, sección vacía y paginación de 45 alumnos y 8 competencias. Se renderizaron y revisaron las páginas de muestra, con encabezados repetidos y sin cortes ni superposiciones.
- Las pruebas de integración usaron PostgreSQL 18 aislado en el puerto 55432, con ordenación ICU en español (`es-PE`). La primera base temporal con ordenación `C` produjo tres fallos existentes de tildes y ordenación del catálogo; al repetir toda la verificación con la configuración correcta pasaron también esos casos. La base local `galiledu` no se modificó.

## Notas para quien siga

`GET /api/calificaciones/tutor/secciones/{id}/consolidado/pdf` omite `periodoId` para **Todo el año**. El botón aparece solo para el lector Tutor y se deshabilita mientras carga, genera o no hay estudiantes o competencias. El generador repite alumnos y encabezados al separar competencias y páginas. Este cambio no requiere migraciones ni modificaciones de datos de prueba.
