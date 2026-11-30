# Módulos

Hay un archivo por módulo, creado desde [`_plantilla.md`](_plantilla.md). Quien trabaja en el módulo lo mantiene al día en cada PR.

**Estado:** ⏳ por empezar · 🚧 en desarrollo · ✅ terminado (con pruebas y en `main`)

| Módulo | Ficha | HU | Iteración | Estado |
| --- | --- | --- | --- | --- |
| Usuarios y acceso | [usuarios.md](usuarios.md) | HU-1, 6, 8, 9, 12 · (HU-10, 4, 5, 3) | 1 · 2 · 3 | 🚧 HU-1, 6, 9, 12 hechas; HU-8 oculta (could have) |
| Estudiantes (inscripción) | [estudiantes.md](estudiantes.md) | HU-7 | 1 | 🚧 hecha, falta prueba manual completa |
| Configuración del año escolar | [configuracion.md](configuracion.md) | HU-74, 75, 44, 23, 34 | 1 | 🚧 backend de HU-74, HU-75 (MVP, sin historial de tutores), HU-34, HU-23 y HU-44 hecho; frontend de HU-74 (año escolar y periodos), HU-75 (secciones y tutores), HU-44 (estructura horaria), HU-23 (periodos de matrícula) y HU-34 (tarifario y calendario) hecho |
| Catálogo académico | [catalogo-academico.md](catalogo-academico.md) | HU-52–56 · (HU-43) | 1 · 3 | ✅ HU-52 a HU-56 y HU-43 (ambientes físicos) hechas, con backend y frontend |
| Matrícula | [matricula.md](matricula.md) | HU-24, 27, 30 · HU-28, 29, 31, 32 · (HU-25, 26, 33, 71, 72) | 1 · 2 · 3 | 🚧 HU-27 y HU-30 completas; falta HU-24 |
| Pagos y pensiones | [pagos.md](pagos.md) | HU-36, 37 · HU-35, 38–41 · HU-42 | 1 · 2 · 3 | 🚧 HU-35 a HU-42 hechas (HU-42: constancia en PDF); falta integrar HU-36 al detalle de HU-24 |
| Horarios | [horarios.md](horarios.md) | HU-45, 46, 49, 50, 51 · HU-48 · (HU-47) | 2 · 3 | 🚧 HU-45 hecha (backend y pantalla del Coordinador); HU-46 hecha (backend y frontend); HU-49 hecha (backend y frontend); HU-51 (horario del apoderado) hecha; HU-48 (reserva de espacios especiales): backend y frontend terminados; la vista del Estudiante (HU-50, Could) sigue con datos simulados (MSW) |
| Académico (calificaciones) | [calificaciones.md](calificaciones.md) | HU-57, 59, 62 · (HU-60, 63, 64, 69, 70) | 3 | ✅ HU-57, HU-59 y HU-62 terminadas y verificadas |
| Asistencia | — | HU-65, 67, 68 | 3 | ⏳ |

**Pantallas de inicio por rol** (`00 · Home — …` de Figma): no son de un solo módulo. Cada ruta `app/routes/app/<rol>/inicio.tsx` junta las tarjetas que cada módulo expone; qué muestra cada una y qué datos faltan está en [2026-11-29-yatako-inicios-por-rol](../decisiones/2026-11-29-yatako-inicios-por-rol.md).

Las HU y su iteración vienen del plan de iteraciones de Notion. Cuando crees la ficha de tu módulo, enlázala aquí.
