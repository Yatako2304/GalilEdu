# Nota de conducta por periodo del tutor (HU-70)

- **Autor:** alex-sanchezz (con asistencia de IA)
- **Fecha:** 2026-11-29
- **HU / tarea:** HU-70 (vista del tutor): nota de conducta por periodo
- **Estado:** en progreso (falta revisarla contra Figma y confirmar criterios con el PO)

## Qué hice

El tutor o cotutor de una sección pone a cada estudiante una nota de conducta por periodo, con un nivel AD, A, B o C. Agregué la migración V27, el backend (`/api/conducta`), la pantalla `/app/tutor/conducta` con su ítem **Conducta** en el menú del Tutor, y la conducta en la consulta del apoderado, en las notas del estudiante del Coordinador y en la libreta PDF. Ficha: [calificaciones.md](../modulos/calificaciones.md).

## Archivos principales

- `backend/src/main/resources/db/migration/V27__nota_conducta.sql`
- `backend/src/main/java/com/galiledu/academico/` (`ServicioConducta`, `RepositorioConducta`, `ConductaController`, `DtosConducta`; `ServicioNotasApoderado` suma la conducta)
- `frontend/src/features/calificaciones/` (`api/conducta.ts`, `components/conducta-seccion.tsx`, `components/dialogo-modificar-conducta.tsx`) y `frontend/src/app/routes/app/tutor/conducta.tsx`
- `frontend/src/components/ui/segmented-control/` (nuevo tamaño `sm`)

## Decisiones y por qué

- **Decisión:** la conducta se califica **siempre en letras AD, A, B o C**, aunque la escala del año sea vigesimal.
  **Por qué:** lo pidió alex-sanchezz el 29/11. Es la escala de niveles de logro que ya usa el sistema (`NivelLogro`, `NotaNivel`), con los mismos significados y colores.
  **Alternativas descartadas:** seguir la escala del año (0–20 en vigesimal); usar A–D, una escala nueva que no existe en el resto del sistema.
- **Decisión:** el tutor y el cotutor tienen los mismos permisos, y solo ven secciones ACTIVAS del año ACTIVO.
  **Por qué:** es la regla de asistencia (RF-143) y de `VinculosUsuarioSql.tutorDe`. La consulta se repite en `RepositorioConducta` para no depender del módulo de Asistencia.
- **Decisión:** los mismos plazos que las calificaciones (HU-59 y HU-60). El lote solo registra notas que faltan, desde el inicio del periodo hasta `fecha_limite_notas`. Cambiar una nota guardada, o registrar una que falta después del plazo, se hace con **Modificar** y un motivo de 10 a 500 caracteres, mientras el año esté ACTIVO, y queda en `academico.modificacion_conducta`.
  **Por qué:** el tutor ya conoce esa regla por las notas, y así cada cambio tiene un motivo escrito.
- **Decisión:** la conducta no entra en la nota de ninguna competencia ni en los reportes HU-63 y HU-64. Se muestra aparte: una tarjeta en el resumen del periodo del apoderado, una tarjeta «Conducta» en las notas del estudiante del Coordinador y la última fila de la libreta.
- **Decisión:** la pantalla va en su propia ruta `/app/tutor/conducta`, no en `/app/tutor/calificaciones`.
  **Por qué:** esa ruta es el placeholder de la HU-70 con el frame `476:12624`, que todavía no se revisó. Así no se da por hecha la parte de la HU-70 que no es conducta. Si Figma pone la conducta dentro de **Calificaciones**, basta con mover el componente.
- **Decisión:** el backend y el frontend van dentro de Calificaciones (`academico` y `features/calificaciones`), no en un módulo nuevo.
  **Por qué:** es una nota del periodo que se muestra junto a las calificaciones, y así se reutilizan `NivelLogro`, la libreta y el modal de la HU-60 sin que un feature importe de otro.

## Pendientes / problemas conocidos

- [ ] Revisar contra Figma (`476:12624`) y confirmar con el PO la escala en letras y que el cotutor también califica.
- [ ] El resto de la HU-70 (lo que ve el tutor en **Calificaciones**) sigue como placeholder.

## Notas para quien siga

- `ConductaIT` usa el reloj fijo del 15/09/2026: el III Bimestre está abierto, el II ya pasó su fecha límite (registro solo con motivo) y el IV no empezó.
- La V27 agrega `uq_matricula_id_anio` a `matricula.matricula` como destino de la clave compuesta, igual que la V11 con otras tablas.
