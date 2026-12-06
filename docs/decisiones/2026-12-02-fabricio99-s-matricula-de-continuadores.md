# Matrícula de continuadores al grado siguiente

- **Autor:** fabricio99-s
- **Fecha:** 2026-12-02
- **HU / tarea:** filas 26, 34 y 65 del plan de pruebas (revisión del PO)
- **Estado:** terminado

## Qué hice

El PO no pudo matricular a ningún alumno: solo se ofrecía a quien tenía en su ficha el mismo año que el periodo, y nada pasaba a los alumnos de un año al siguiente. Ahora una sola regla decide quién se matricula en el periodo del año P y en qué grado: nuevos (ficha en P), continuadores (matriculados en P‑1, al grado siguiente), egresados (5.° de secundaria, no se matriculan) e inscritos que no llegaron a matricularse (con el grado de su ficha). La ficha pasa al nuevo año al quedar MATRICULADO, y la inscripción propone el año del periodo abierto.

## Archivos principales

- `backend/src/main/java/com/galiledu/matricula/infraestructura/ConsultasMatricula.java` (`GRADO_PARA_EL_PERIODO`)
- `backend/src/main/java/com/galiledu/matricula/aplicacion/ServicioMatriculasPeriodo.java`, `ServicioEstadoMatricula.java`, `ServicioConfirmacionPago.java`
- `backend/src/main/java/com/galiledu/estudiantes/aplicacion/ServicioEstudiantes.java` (`cursarAnio`)
- `frontend/src/features/estudiantes/components/inscripcion/` (año propuesto y aviso)

## Decisiones y por qué

- **Decisión:** el continuador se matricula en el grado siguiente, asumiendo que aprueba.
  **Por qué:** la matrícula del año siguiente se hace mientras el año en curso sigue abierto, así que todavía no se sabe si aprobó.
  **Alternativas descartadas:** esperar al cierre del año (bloquearía la matrícula, que empieza en septiembre) o que el personal elija el grado a mano.
- **Decisión:** la ficha del estudiante (`anio_academico`, `grado_codigo`) se actualiza cuando la matrícula queda MATRICULADO, no al crearla.
  **Por qué:** mientras la matrícula está en proceso, el alumno sigue cursando el año actual; una matrícula que se queda a medias no cambia nada.
  **Alternativas descartadas:** actualizarla al cerrar el año (depende de la promoción, que no existe).
- **Decisión:** un inscrito que no llegó a matricularse en su año puede matricularse en un periodo posterior con el grado de su ficha.
  **Por qué:** era el caso del PO: inscribió a un alumno para el año activo cuyo periodo ya había cerrado y quedó sin poder matricularse en ningún periodo.

## Pendientes / problemas conocidos

- [ ] Si al cerrar el año el alumno repite, hoy no hay forma de corregir el grado de su matrícula del año siguiente (le toca a la promoción al cerrar el año).

## Notas para quien siga

- El grado siguiente sale de `configuracion.grado.orden` + 1; sin grado siguiente (5.° de secundaria) el alumno egresa.
- La confirmación del pago corre en su propia transacción (`REQUIRES_NEW`): por eso la actualización de la ficha se prueba con una prueba unitaria de `ServicioConfirmacionPago` y no con una de integración.
