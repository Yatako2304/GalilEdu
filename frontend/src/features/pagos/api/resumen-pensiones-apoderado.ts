import {
  useCompromisoApoderado,
  useCompromisosApoderado,
  useHijosConDeuda,
} from './pensiones-apoderado';

/**
 * Inicio del apoderado (Figma > 00 · Home — Apoderado). La deuda (saldo y cuotas vencidas) es la del estudiante en
 * todos sus compromisos, la misma que muestra Pensiones. Las cuotas por pagar son las del compromiso que Pensiones
 * abre primero, vencidas primero y luego por fecha de vencimiento.
 */
export const useResumenPensiones = (estudianteId?: string) => {
  const hijos = useHijosConDeuda();
  const deuda = hijos.data?.find((h) => h.estudianteId === estudianteId);
  const compromisos = useCompromisosApoderado(estudianteId);
  const primero = compromisos.data?.[0];
  const compromiso = useCompromisoApoderado(primero?.id);
  const porPagar = (compromiso.data?.cuotas ?? [])
    .filter((c) => c.estado !== 'PAGADA' && c.estado !== 'ANULADA')
    .sort((a, b) => a.fechaVencimiento.localeCompare(b.fechaVencimiento));

  return {
    deuda,
    compromiso: compromiso.data,
    porPagar,
    proxima: porPagar.find((c) => !c.vencida),
    cargando:
      hijos.isLoading ||
      compromisos.isLoading ||
      (!!primero && compromiso.isLoading),
  };
};
