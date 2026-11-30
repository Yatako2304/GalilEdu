# Cuotas extraordinarias: cuota especial y cuota adicional masiva

- **Autor:** yatako
- **Fecha:** 2026-11-29
- **HU / tarea:** fila 31 del plan de pruebas («Registrar cuotas extraordinarias por grupos o individual»), RF-91
- **Estado:** terminado

## Qué hice

El Personal administrativo ya puede cobrar paseos, excursiones y otras actividades. Lo hace con los dos botones que Figma dibuja y que estaban deshabilitados. «Cuota especial» (P8) agrega la cuota al compromiso de un alumno. «Cuota adicional masiva» (P2b) agrega la misma cuota a todo un grado, a una sección o a alumnos elegidos, y las agrupa en un `lote_cuota`.

## Archivos principales

- `backend/src/main/java/com/galiledu/pagos/aplicacion/ServicioCuotasExtraordinarias.java`
- `backend/src/main/java/com/galiledu/pagos/web/CuotaExtraordinariaController.java`
- `backend/src/main/java/com/galiledu/pagos/dominio/LoteCuota.java` y `Cuota.extraordinaria(...)`
- `frontend/src/features/pagos/components/dialogo-cuota-especial.tsx`, `dialogo-cuota-masiva.tsx` y `campos-cuota-extraordinaria.tsx`

## Decisiones y por qué

- **Decisión:** la registra el **Personal administrativo**, no el Coordinador que menciona el plan de pruebas.
  **Por qué:** los dos botones están en pantallas del Personal administrativo (P2 y P8), y en Figma manda lo dibujado.
- **Decisión:** no hay HU ni modal en Figma. Los modales siguen el de «Registrar pago» (P8) y piden detalle, monto, fecha de vencimiento y motivo, que son las columnas de `pagos.lote_cuota`.
  **Por qué:** la tabla ya existía desde V5 con esos datos; así no hace falta migración.
- **Decisión:** el detalle es el **nombre de la cuota** (hasta 80 caracteres, el largo de `cuota.nombre`).
  **Por qué:** así se ve en el cronograma del personal y del apoderado sin cambiar las tablas de la interfaz.
- **Decisión:** solo se cobra a alumnos ACTIVOS con compromiso **VIGENTE** del año escolar activo.
  **Por qué:** una cuota necesita un compromiso. Cobrarle a un retirado o a quien no tiene compromiso crearía una deuda que nadie puede pagar.
  **Alternativas descartadas:** crear un compromiso al vuelo, porque el compromiso nace con la matrícula (HU-36/37).
- **Decisión:** la cuota masiva valida todo antes de guardar. Si un alumno elegido no tiene compromiso vigente, responde 400 y no crea nada.
- **Decisión:** el concepto es `EXTRAORDINARIA`, que no genera mora (RF-91) y se paga en cualquier orden, en línea o en caja. Si un descuento activo del alumno cubre ese concepto, se aplica como en las demás cuotas. Hoy ningún descuento del catálogo lo cubre.
- **Decisión:** el vencimiento no puede ser anterior a hoy (reloj de Lima).

## Pendientes / problemas conocidos

- [ ] Confirmar con el PO quién registra estas cuotas (Personal administrativo o Coordinador) y si quiere el diseño de los modales en Figma.
- [ ] No hay pantalla para ver o anular un lote completo; cada cuota se ve en el cronograma del alumno.

## Notas para quien siga

- Los destinatarios salen de `ConsultasPagos.destinatariosCuota`. El grado y la sección vienen de la matrícula del compromiso. Un alumno sin sección solo aparece en «Alumnos elegidos».
