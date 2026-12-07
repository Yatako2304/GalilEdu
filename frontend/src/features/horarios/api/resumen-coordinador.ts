import { anioPorDefecto } from '@/utils/anio-por-defecto';

import { useHorarioSeccion } from './horario-seccion';
import { useReservas } from './reservas';
import { useAniosParaHorarios, useGradosParaHorarios } from './selectores';

/**
 * Datos del inicio del coordinador (Figma > 00 · Home — Coordinador): la jornada de referencia y las reservas del año.
 * La jornada sale del horario de la primera sección activa de secundaria (o de primaria si no hay) del año activo:
 * el coordinador no puede leer las estructuras horarias de Configuración (403), pero el horario trae su jornada.
 */
export const useResumenHorariosCoordinador = () => {
  const anios = useAniosParaHorarios();
  const anio = anioPorDefecto(anios.data ?? []);
  const grados = useGradosParaHorarios(anio?.id);
  const ordenados = [...(grados.data ?? [])].sort((a, b) =>
    a.nivel === b.nivel
      ? a.numero - b.numero
      : a.nivel === 'SECUNDARIA'
        ? -1
        : 1,
  );
  const seccion = ordenados
    .flatMap((g) => g.secciones)
    .find((s) => s.estado === 'ACTIVA');
  const horario = useHorarioSeccion(seccion?.id);
  const reservas = useReservas('ANIO', 1);

  return {
    anio,
    horario: horario.data,
    reservas: reservas.data?.data ?? [],
    cargando:
      anios.isLoading ||
      grados.isLoading ||
      (!!seccion && horario.isLoading) ||
      reservas.isLoading,
  };
};
