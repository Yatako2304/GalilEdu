# Componentes de interfaz

Todos los componentes de la página **Componentes** de Figma (*🗂️ DESIGN SYSTEM › ・Componentes*) ya existen en `frontend/src/components/ui`. Las pantallas se arman con ellos y con los tokens de Tailwind; no se copian sus estilos.

## Reglas

1. **Si existe, se usa.** Antes de escribir una pestaña, una alerta, una casilla, un círculo con ícono o una tarjeta de indicador, búscalo en la tabla de abajo. No armes uno nuevo con `<div className="…">` dentro de tu módulo, aunque se vea igual.
2. **Si Figma lo tiene y el código no, se crea en `components/ui`**, nunca dentro de `features/<modulo>`. Así lo usan todos y se corrige en un solo lugar. Sigue el patrón de los existentes:
   - Carpeta `components/ui/<nombre>/` con `<nombre>.tsx`, `index.ts` y `<nombre>.stories.tsx`.
   - Un comentario `// Figma > Componentes > <Nombre> (variantes)` sobre el componente.
   - Variantes con `cva`, colores y tamaños solo con tokens (`bg-surface-*`, `text-content-*`, `border-stroke-*`, `text-label-*`…).
   - Una prueba en `components/ui/__tests__/` si tiene lógica (abrir, elegir, agregar).
3. **Si a un componente le falta una variante de Figma, agrégala al componente**, no la sobrescribas con `className` en tu pantalla. `className` es para el espacio alrededor (margen, ancho), no para cambiar colores ni tamaños.
4. **Textos de Figma.** Los componentes traen los textos fijos de Figma ("Arrastra y suelta tu archivo aquí", "Asignar"…). Los textos de tu pantalla también salen de su frame; si no existen, sigue el punto 5 de [convenciones.md](convenciones.md).
5. **Revísalos en Storybook** antes de usarlos: `npm run storybook` dentro de `frontend/`.
6. **Radios, colores de íconos y estados** salen de Figma › Foundations; la tabla está en [`frontend/README.md`](../../frontend/README.md#6-design-system). Ojo: `rounded-lg` es 8 px, no 12.
7. **Íconos:** Figma usa *Material Icons*, pero el código usa **solo `lucide-react`** (no se cambia de librería). Para cada ícono de Figma usa el de la [tabla de equivalencias](../decisiones/2026-10-22-yatako-iconos-lucide.md#tabla-de-equivalencias) y coloréalo con `text-icon-*`. Si falta uno, agrégalo a la tabla en tu PR.
8. **Si una pantalla de Figma dibuja algo distinto al componente del catálogo**, manda la pantalla. Por ejemplo, CI-14 (Competencias) tiene tarjetas KPI propias en vez del Stat Card. Anótalo en la ficha del módulo para que diseño lo unifique.
9. **Errores de formulario: nunca los globos del navegador.** Se usa el estado *Error* del Text Field / Select de Figma: borde rojo y mensaje en rojo debajo del campo.
   - Todo `<form>` lleva `noValidate` (el componente `Form` ya lo trae). Sin eso, `type="email"`, `required`, `min` o `max` muestran el globo nativo, que no se puede estilizar y cambia según el navegador.
   - Valida con el esquema zod (o al enviar) y pasa el mensaje al campo con `error` (`<Input error={...} />`, `<Select error={...} />`). Con react-hook-form: `error={formState.errors.campo}`.
   - Un error que no es de un campo (por ejemplo, "Ya existe un curso con ese nombre" del backend) va en un `Alert type="error"` dentro del modal o en la notificación, no como texto suelto.

## Catálogo

| Figma | Código | Para qué |
| --- | --- | --- |
| Button, Button icon | `Button` (`button`) | Acciones. Variantes `primary`, `secondary`, `primary-light`, `tertiary`, `error`, `error-light`; tamaños `lg`, `md`, `sm`. |
| Text Field, Select, Text Area | `Input`, `Select`, `Textarea` (`form`) | Campos con etiqueta, ayuda y error. `Input` acepta `startAdornment` (texto o ícono corto al inicio, como el "S/" de un monto) y `endAdornment` (al final). Con react-hook-form pasa `registration={register('campo')}`. En un `Select` opcional agrega `vaciable` (con `placeholder`): "Selecciona" pasa a ser una opción elegible para volver a dejar el campo sin valor (`''`). `Textarea` con `maxLength` y `showCount` muestra el contador "12/100". En `Input` (también con `type="date"`), `Select`, `Textarea` y `DatePicker` la etiqueta flota sobre el borde superior, como en Figma: descansa dentro si el campo está vacío, sin foco y sin `placeholder`, y sube al enfocar, escribir, elegir o si hay `placeholder` o `startAdornment`. Así los campos de una misma fila quedan alineados. Las opciones de `Select` admiten `disabled` y `detalle` (segunda línea tenue, como "U20260004 · Doc. 70000004"). Para listas largas, `buscable="Buscar por nombre…"` convierte el campo en un buscador al abrirse: filtra por el texto y el detalle sin tildes ni mayúsculas, cada palabra en cualquier orden; Enter elige la primera opción habilitada y Escape cierra solo la lista (no el modal). Con `type="time"` la etiqueta queda arriba (el navegador siempre dibuja "--:--"), y en reposo una etiqueta larga se recorta con puntos suspensivos si no cabe. |
| Código de verificación (casillas de dígitos) | `CodigoVerificacion` (`form`) | Código de un solo uso (HU-4): una casilla por dígito (`longitud`, 6 por defecto). Avanza sola, retrocede con Backspace y acepta pegar el código; solo números. Controlado con `value` y `onChange`; `error` pinta las casillas y muestra el mensaje debajo. |
| Logo de Google («G» de colores) | `LogoGoogle` (`logo-google`) | Botón «Iniciar sesión con Google» (HU-3) y Configuración de acceso. Es la marca de Google, por eso no viene de lucide-react. |
| Tag Field | `TagField` (`form`) | Campo que acumula etiquetas (Enter o coma). Úsalo con `<Controller>`. |
| Select múltiple | `MultiSelect` (`form`) | Selector que muestra las opciones elegidas como etiquetas removibles, como el campo de ítems del consolidado. |
| Checkbox, Checkbox Label | `Checkbox` (`form`) | Casilla con etiqueta y ayuda opcionales. |
| Radio Buttons, Radio Label | `Radio` (`form`) | Opción única; mismo `name` en el grupo. |
| Radio Card, Checkbox Card | `RadioCard`, `CheckboxCard` (`form`) | Opciones grandes en tarjeta, con ícono opcional. |
| Switch | `Switch` (`form`) | Activar o desactivar. |
| Date picker, Picker Cell / Months / Years | `DatePicker`, `Calendar` (`date-picker`) | Fechas en formato `YYYY-MM-DD` (el del backend). `DatePicker` es el campo con el calendario desplegable; úsalo con `<Controller>`. Con `size="sm"` el calendario es más compacto (título y celdas más pequeños; no está en Figma): úsalo en modales con varios campos. |
| Tab, Tabs | `Tabs variant="underline"` (`tabs`) | Secciones de una ficha. |
| Tab v2, Tabs v2 | `Tabs variant="pill"` (`tabs`) | Cambiar de vista dentro de una pantalla. Pestañas no disponibles: `disabled` + `title: 'Disponible pronto'`. |
| Stepper, Steps | `Stepper` (`stepper`) | Asistentes por pasos. `current` empieza en 1. |
| Alert | `Alert` (`alert`) | Mensajes dentro de la pantalla: `info`, `success`, `warning`, `error`, `default`; botón opcional con `action`. |
| Toast | `useNotifications().addNotification(...)` (`notifications`) | Avisos flotantes después de guardar. Por dentro es un `Alert` con `onClose`. Se desvanecen solos (éxito e info a los 5 s, aviso y error a los 7 s: `DURACION_NOTIFICACION`) y se ven como máximo 3; la X los cierra antes. |
| Modal, Modal - CTA | `Dialog`, `ConfirmationDialog` (`dialog`) | Ventanas modales y confirmaciones. |
| Modal de confirmación (guardar, desactivar, reactivar, eliminar) | `DialogoConfirmacion` (`dialog/dialogo-confirmacion`) | Confirmación controlada con ícono y textos propios; la usan Usuarios y Estudiantes. Se abre con `open` desde el menú de tres puntos de una fila. |
| Dropdown Item, Dropdown Item List | `DropdownMenu` (`dropdown`) | Menú ⋮ de una fila. |
| cell-table, cell-table-header | `Table` (`table`) | Tablas con columnas declarativas. |
| Pagination, Count | `PaginationBar` (`table`) | "Mostrando 1-10 de 200" con flechas y números. |
| Selector de asistencia (Tutor › AS-01, no está en Componentes) | `SegmentedControl` (`segmented-control`) | Opción única en botones pegados ("Presente / Tardanza / Falta"), con color por opción (`success`, `warning`, `error`, `accent`), `invalid` para el borde rojo y `role="radiogroup"`. |
| Datos de solo lectura (etiqueta / valor) | `ListaDatos` (`lista-datos`) | Ver datos sin campos de formulario: etiqueta pequeña y gris arriba, valor debajo; vacío se muestra «—». `titulo` para el subtítulo de la sección, `columnas` 2 o 3 y `ancho` en un dato para que ocupe la fila. Se usa en «Mis datos» y «Datos de la Familia» (`components/personas/datos-persona-vista.tsx`). No está en Figma como componente; repite el estilo de las fichas de solo vista (`ficha-estudiante.tsx`, `vinculos-usuario.tsx`, que aún lo tienen escrito a mano). |
| Informative Tag | `Tag` (`tag`) | Etiqueta de solo lectura: `primary`, `info`, `success`, `warning`, `error`, `neutral`. Usa `appearance="outline"` para los estados delineados de Figma. |
| Nota (calificación) | `NotaNivel` (`tag`) | Pastilla redonda con la letra del nivel de logro (AD verde intenso, A verde, B ámbar, C rojo; `null` = «—» gris). Su nombre accesible es «A · Logro esperado». `SIGNIFICADO_NIVEL` da el significado de cada nivel. Tamaños `md` y `sm`. |
| Status | `Status` (`tag`) | Punto + "Activo" / "Inactivo". |
| Selectable Tag(s) | `SelectableTag` (`tag`) | Etiqueta que se marca (filtros). Con `onRemove` muestra la X para quitarla. Con `readOnly` (y `shape="circle"`, `size="md"`) es la pastilla de estado de una tabla ("Programado", "Abierto", "Cerrado"): un `<span>`, no un botón. |
| Stat Card | `StatCard` (`stat-card`) | Indicador (KPI) con ícono, valor y etiqueta. |
| Shortcut Card | `ShortcutCard` (`shortcut-card`) | Acceso rápido a un módulo en los inicios. Recibe la ruta en `to`. |
| «Accesos rápidos» de los inicios (`00 · Home — …`) | `ShortcutSection` (`shortcut-card`) | Título «Accesos rápidos» y la grilla de `ShortcutCard` (4 por fila en escritorio). Recibe `items` con las mismas props de `ShortcutCard`. |
| Tarjetas de resumen de los inicios («Matrículas en proceso», «Cuotas vencidas», «Tu horario»…) | `SummaryPanel` (`summary-panel`) | Título, subtítulo, filas con dato secundario y etiqueta a la derecha, y un botón al pie (`action`). Sin filas muestra `empty`. Su nombre accesible es el título (`role="region"`). |
| Tarjeta del estudiante elegido (Apoderado: inicio, Pensiones, Matrícula) | `StudentSelector` (`student-selector`) | Avatar, nombre y grado con el menú «Estudiantes a tu cargo». Pensiones y Matrícula aún tienen su copia propia (`SelectorEstudiante`); migrarlas. |
| Progreso (CI-01 · "Avance del año escolar") | `ProgressBar` (`progress-bar`) | Barra de avance con etiqueta y porcentaje. `value` va de 0 a 100. |
| Distribución por nivel de logro (no está en Figma) | `BarraDistribucion`, `LeyendaNiveles` (`barra-distribucion`) | Barra apilada con la proporción de calificaciones en AD, A, B y C, con los colores de la escala de CI-23; su nombre accesible da el porcentaje y la cantidad de cada nivel. Sin calificaciones queda la pista gris. `LeyendaNiveles` muestra los colores con su significado. `porcentajeDe(parte, total)` redondea al entero. Se usa en el reporte institucional (HU-64). |
| Ícono en círculo o cuadrado (modales, estados vacíos, Stat Card) | `IconBadge` (`icon-badge`) | Colores `accent`, `success`, `warning`, `error`, `neutral`; tamaños `sm` (número), `md`, `lg`, `xl`. |
| Files, Files_v2, Files - date / time | `FileItem`, `FileIcon`, `fechaArchivo`, `horaArchivo` (`files`) | Archivo con ícono por tipo, dato secundario y acciones. Para el historial usa `version="Versión 1"`. |
| Upload Dropzone | `UploadDropzone` (`files`) | Zona para arrastrar o elegir un archivo. La validación (formato, tamaño) la hace tu pantalla y pasa el mensaje en `error`. |
| Accordion | `Accordion` (`accordion`) | Sección plegable, con ícono opcional. |
| Accordion v2 | `AccordionFolder` (`accordion`) | Carpeta plegable con contador ("18 archivos") y acción opcional. |
| Tooltip | `Tooltip` (`tooltip`) | Ayuda al pasar el mouse o enfocar. Con `description` usa la versión grande. |
| Rating, Rating - item | `Rating` (`rating`) | Estrellas de solo lectura o editables (`onChange`). |
| Bloque horario | `ScheduleBlock` (`schedule-block`) | Celda del horario: curso, subgrupos, recreo u hora libre ("Asignar"). |
| User, Avatar | `Avatar` (`avatar`) | Iniciales o foto del usuario. |
| Sidebar, Sidebar Nav Item, Header, Page Header, Footer | `DashboardLayout`, `ContentLayout` (`components/layouts`) | Estructura de las páginas. Tu pantalla solo usa `ContentLayout` con `title`, `breadcrumbs` y `subtitle`. |
| Spinner | `Spinner` (`spinner`) | Cargando. |

Los nombres de los componentes base (`Button`, `Dialog`, `Table`…) vienen en inglés de la plantilla original; los nuevos siguen el mismo idioma para que el catálogo sea uniforme. Las props y los textos que ve el usuario sí van en español.

## Pendientes de componentes

Cada feature armó hoy su propio marco de modal. Antes de crear otro, conviene decidir en equipo qué se sube a `components/ui`. Qué hay hoy y qué se propone:

- **Confirmaciones (hay cuatro implementaciones).**
  - `ConfirmationDialog` (`components/ui/dialog`): solo se abre con su propio botón (`triggerButton`); lo usa `acciones-anio.tsx`.
  - `DialogoConfirmacion` (`features/usuarios`): se controla desde fuera (`open` y `onOpenChange`) y usa `IconBadge` con color según el tipo.
  - `DialogoRetiro` (`features/pagos`) y `DialogoEliminarSeccion` (`features/configuracion`): propias.
  - Propuesta: un `ModalConfirmacion` compartido, controlable, a partir de `DialogoConfirmacion`, y migrar las demás.
- **Marco de modal con formulario (ícono, título, descripción, cuerpo, pie con Cancelar y acción).** Existe como `DialogoCatalogo` (`features/catalogo-academico`, con el botón `submit` enlazado por `formId`) y repetido a mano en los modales de Configuración (año, periodo, régimen y secciones), Usuarios y Pagos. Cambian detalles: radio del borde, relleno, recorte con poca altura (`max-height`) y el color de Cancelar (`tertiary` en Configuración y Usuarios, `primary-light` en Catálogo). Figma dibuja Cancelar en `tertiary`. Propuesta: un `ModalFormulario` compartido a partir de `DialogoCatalogo`.
- **`BotonSeccion` (`features/configuracion/components/secciones`):** botón que, bloqueado, se ve deshabilitado, no dispara el clic y muestra un tooltip con el motivo (acepta un `motivo` propio). `acciones-anio.tsx` hace algo parecido a mano, y Estructura horaria ya lo usa también (importado desde `../secciones`). Subirlo a un lugar compartido del feature (o a `components/ui`) y migrar `acciones-anio.tsx`.
- **`NombreRecortado` (en `secciones-tabla.tsx`):** texto con puntos suspensivos y `title` con el nombre completo. Igual: subirlo cuando haga falta en otro lugar.
- **Fila de grupo de `Table`:** `Table` solo pinta filas de datos; CI-09 arma la fila de grupo (grado, conteo y botón) con las piezas de la tabla.
- **Text Area:** solo está el tamaño Large de Figma; faltan Medium y Small (prop `size`) y el ícono de redimensionar (hoy se ve el del navegador).
- **Etiqueta flotante:** los colores de foco y hover (`accent-primary` y `tertiary-hover`) están solo en el Text Area; falta revisar si el Text Field de Figma los usa igual.
- **`Select` sin opciones:** muestra una barra en blanco; debería decir "No hay opciones" o similar.
