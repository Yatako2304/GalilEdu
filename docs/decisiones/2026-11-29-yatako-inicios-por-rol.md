# Pantallas de inicio por rol

- **Autor:** Yatako2304
- **Fecha:** 2026-11-29
- **HU / tarea:** Inicios «00 · Home — …» de Figma (Administrador, Personal administrativo, Coordinador, Docente, Tutor, Apoderado)
- **Estado:** terminado

## Qué hice

Implementé los inicios que eran placeholder (Personal administrativo, Coordinador, Docente y Tutor), completé el del Apoderado y pasé el del Administrador a los componentes compartidos. No hay endpoints nuevos: cada tarjeta usa los que ya existen. El Estudiante no tiene frame de inicio en Figma y sigue con el placeholder.

| Rol | Frame de Figma | Datos |
| --- | --- | --- |
| Administrador | 00 · Home — Administrador (1044:5400) | `/usuarios/resumen` |
| Personal administrativo | 00 · Home — Personal administrativo (1042:6949) | periodo de matrícula vigente e indicadores, matrículas del periodo, `/pagos/estado-cuenta`, año escolar actual, `/ambientes/resumen` |
| Coordinador | 00 · Home — Coordinador (1044:9290) | horario de una sección (jornada), `/horarios/reservas`, reporte institucional (HU-64) |
| Docente | 00 · Home — Docente (1044:16467) | `/horarios/docente/horario`, `/calificaciones/docente/cursos` |
| Tutor | 00 · Home — Tutor (1044:17982) | asistencia del día (HU-65), periodos de conducta (HU-70) |
| Apoderado | 00 · Home — Apoderado (1045:2068) | hijos y estado de matrícula, `/pagos/apoderado/...`, notas del apoderado (HU-69) |

## Archivos principales

- `frontend/src/app/routes/app/<rol>/inicio.tsx`: cada ruta junta las tarjetas de varios módulos (un feature no importa de otro).
- `frontend/src/components/ui/summary-panel`, `student-selector` y `ShortcutSection` en `shortcut-card`.
- Tarjetas por módulo: `matricula/components/matriculas-en-proceso.tsx`, `pagos/components/cuotas-vencidas-resumen.tsx` y `cuotas-pendientes.tsx`, `configuracion/components/anio-escolar/resumen-anio-actual.tsx`, `horarios/components/resumen-coordinador.tsx` y `clases-de-hoy.tsx`, `calificaciones/components/logro-por-area.tsx`, `cursos-del-docente.tsx` y `calificaciones-del-periodo.tsx`, `asistencia/components/resumen-asistencia.tsx`.

## Decisiones y por qué

- **Decisión:** no se muestra la asistencia propia del docente (aviso «Aún no registras tu entrada», «Tu asistencia de hoy» y «Registros en tu historial»), ni los accesos a «Ítems de calificación», «Consolidado de notas» y «Asistencia».
  **Por qué:** no hay backend para la entrada y salida del docente, y su pantalla Asistencia es un placeholder. Las otras dos son pestañas de Calificaciones.
  **Alternativas descartadas:** crear un endpoint nuevo (fuera de alcance) o mostrar las tarjetas con «—».
- **Decisión:** el «Consolidado · Matemáticas» del Coordinador se muestra como «Logro por área» del reporte institucional, y el aviso amarillo sale cuando un área tiene menos de 50 % de logro esperado (`UMBRAL_LOGRO_BAJO`). Se usa la nota final si ya tiene calificaciones; si no, el último periodo que las tenga.
  **Por qué:** el coordinador no tiene un endpoint de consolidado por curso de todo el colegio. Además, por [2026-11-18-alex-sanchezz-nivel-de-logro-sin-aprobado](2026-11-18-alex-sanchezz-nivel-de-logro-sin-aprobado.md) se habla de «logro esperado» y no de «aprobados».
- **Decisión:** el «Consolidado · Matemáticas 5.°» del Docente se muestra como «Tus cursos»: cursos del periodo en curso con sus ítems, sus competencias y si el registro está abierto.
  **Por qué:** los promedios por alumno necesitan los ids de competencia de cada curso (`resumen-anual`) y una consulta por curso. La lista de cursos ya trae lo necesario.
- **Decisión:** la jornada del Coordinador («Bloques por día», «Estructura horaria») sale del horario de la primera sección activa de secundaria del año activo, no de Configuración.
  **Por qué:** los endpoints de estructuras horarias son solo del Personal administrativo (403 para el coordinador). El horario de la sección trae la jornada.
- **Decisión:** en el Apoderado, el saldo y las cuotas vencidas salen de `/pagos/apoderado/estudiantes` (los mismos que Pensiones). Las cuotas por pagar salen del primer compromiso que devuelve el backend, como en Pensiones, y las notas, del año más reciente que ya empezó (no de la matrícula del año siguiente).
  **Por qué:** si se tomaba el compromiso del año más reciente (2027), quedaba fuera la deuda del 2026.
- **Decisión:** no se reactiva el acceso «Carga masiva» del Administrador.
  **Por qué:** la HU-8 se ocultó a propósito (commit `51fffec`, «could have»).
- **Decisión:** en los accesos rápidos del Coordinador solo hay enlaces a pantallas que existen. «Estructura horaria», «Subgrupos de taller» y «Cruces de horario» se trabajan dentro de Horarios, y se agregaron «Plan curricular» y «Escala de calificación», que están en su menú.

## Pendientes / problemas conocidos

- [ ] Pensiones (`pagos/components/pensiones-apoderado.tsx`) y Matrícula (`matricula/components/consulta-matricula.tsx`) tienen su propio `SelectorEstudiante`: migrarlos a `StudentSelector`.
- [ ] «Cuotas vencidas» del Personal administrativo agrupa por alumno (el estado de cuenta no trae cada cuota). Figma muestra una fila por cuota con los días de atraso.
- [ ] «Reservas pendientes» del Coordinador cuenta solo la primera página (10) de las reservas del año.
- [ ] Docente: cuando exista la asistencia propia del docente, agregar el aviso y sus dos tarjetas.

## Notas para quien siga

1. Las fechas de «hoy» (clases del docente, asistencia del tutor, días para el vencimiento) se calculan en hora de Lima, no en la del navegador. Las pruebas fijan la fecha con `vi.useFakeTimers({ toFake: ['Date'] })`.
2. `SummaryPanel` tiene `role="region"` con el título como nombre: en las pruebas búscalo con `getByRole('region', { name: '…' })`.
