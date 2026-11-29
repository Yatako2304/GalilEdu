import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { api } from '@/lib/api-client';
import {
  ConductaDelPeriodo,
  FilaConducta,
  ModificacionConducta,
  NivelLogro,
  SeccionConducta,
} from '@/types/api';

const RUTA = '/conducta/secciones';

/** HU-70: secciones del año activo de las que el usuario es tutor o cotutor, con sus periodos. */
export const useSeccionesConducta = () =>
  useQuery({
    queryKey: ['conducta', 'secciones'],
    queryFn: (): Promise<SeccionConducta[]> => api.get(RUTA),
  });

const clavePeriodo = (seccionId: string, periodoId: string) => [
  'conducta',
  'secciones',
  seccionId,
  'periodos',
  periodoId,
];

/** La nota de conducta de cada estudiante de la sección en el periodo. */
export const useConductaPeriodo = (seccionId?: string, periodoId?: string) =>
  useQuery({
    queryKey: clavePeriodo(seccionId ?? '', periodoId ?? ''),
    queryFn: (): Promise<ConductaDelPeriodo> =>
      api.get(`${RUTA}/${seccionId}/periodos/${periodoId}`),
    enabled: Boolean(seccionId && periodoId),
  });

export type NotaConducta = { matriculaId: string; nivel: NivelLogro };

/** Registra en lote las notas que faltan (dentro del plazo). */
export const useRegistrarConducta = (seccionId: string, periodoId: string) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (notas: NotaConducta[]): Promise<ConductaDelPeriodo> =>
      api.put(`${RUTA}/${seccionId}/periodos/${periodoId}`, { notas }),
    onSuccess: (conducta) => {
      queryClient.setQueryData(clavePeriodo(seccionId, periodoId), conducta);
    },
  });
};

export type SolicitudModificacionConducta = {
  matriculaId: string;
  nivel: NivelLogro;
  motivo?: string;
};

/** Cambia una nota, o la registra fuera de plazo, con motivo. */
export const useModificarConducta = (seccionId: string, periodoId: string) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      matriculaId,
      ...cuerpo
    }: SolicitudModificacionConducta): Promise<FilaConducta> =>
      api.put(
        `${RUTA}/${seccionId}/periodos/${periodoId}/estudiantes/${matriculaId}`,
        cuerpo,
      ),
    onSuccess: (_fila, { matriculaId }) => {
      queryClient.invalidateQueries({
        queryKey: clavePeriodo(seccionId, periodoId),
      });
      queryClient.invalidateQueries({
        queryKey: [...clavePeriodo(seccionId, periodoId), matriculaId],
      });
    },
  });
};

/** Historial de la nota de un estudiante en el periodo, del cambio más reciente al más antiguo. */
export const useHistorialConducta = (
  seccionId: string,
  periodoId: string,
  matriculaId: string,
) =>
  useQuery({
    queryKey: [...clavePeriodo(seccionId, periodoId), matriculaId, 'historial'],
    queryFn: (): Promise<ModificacionConducta[]> =>
      api.get(
        `${RUTA}/${seccionId}/periodos/${periodoId}/estudiantes/${matriculaId}/historial`,
      ),
  });
