/** Lo que hace falta de un año escolar para elegirlo por defecto. Las fechas van como yyyy-mm-dd. */
export type AnioConFechas = {
  estado: 'PLANIFICADO' | 'ACTIVO' | 'CERRADO';
  fechaInicio: string;
  fechaFin: string;
};

/** La fecha de hoy en Lima, como yyyy-mm-dd. */
const hoyEnLima = (ahora = new Date()) =>
  new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Lima',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(ahora);

/**
 * El año escolar que una pantalla muestra si el usuario no eligió otro:
 * 1. el ACTIVO (solo puede haber uno);
 * 2. si no hay, el no CERRADO que incluye hoy entre sus fechas (un año se puede cerrar antes de su fecha de fin);
 * 3. si tampoco, el próximo en empezar (sin contar los CERRADOS);
 * 4. si todos ya pasaron, el primero de la lista (las listas vienen del más reciente al más antiguo).
 * Antes se tomaba el primero de la lista sin más: sin año activo salía el más lejano (p. ej. 2028).
 */
export const anioPorDefecto = <T extends AnioConFechas>(
  anios: T[],
  hoy = hoyEnLima(),
): T | undefined => {
  const abiertos = anios.filter((a) => a.estado !== 'CERRADO');
  return (
    anios.find((a) => a.estado === 'ACTIVO') ??
    abiertos.find((a) => a.fechaInicio <= hoy && hoy <= a.fechaFin) ??
    abiertos
      .filter((a) => a.fechaInicio > hoy)
      .sort((a, b) => a.fechaInicio.localeCompare(b.fechaInicio))[0] ??
    anios[0]
  );
};
