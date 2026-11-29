import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { api } from '@/lib/api-client';
import {
  CuotaExtraordinariaCreada,
  DestinatariosCuota,
  LoteCuotaCreado,
  SolicitudCuotaEspecial,
  SolicitudCuotaMasiva,
} from '@/types/api';

// Cuotas extraordinarias (fila 31 del plan de pruebas): «Cuota especial» (P8) y «Cuota adicional masiva» (P2b).

// POST /pagos/compromisos/{id}/cuotas-extraordinarias
export const useAgregarCuotaEspecial = (
  compromisoId: string,
  onSuccess?: (cuota: CuotaExtraordinariaCreada) => void,
) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (
      solicitud: SolicitudCuotaEspecial,
    ): Promise<CuotaExtraordinariaCreada> =>
      api.post(
        `/pagos/compromisos/${compromisoId}/cuotas-extraordinarias`,
        solicitud,
      ),
    onSuccess: async (cuota) => {
      // Cambian el cronograma, el resumen del compromiso y el estado de cuenta.
      await queryClient.invalidateQueries({ queryKey: ['pagos'] });
      onSuccess?.(cuota);
    },
  });
};

// GET /pagos/cuotas-extraordinarias/destinatarios (año escolar ACTIVO)
export const getDestinatariosCuota = (): Promise<DestinatariosCuota> =>
  api.get('/pagos/cuotas-extraordinarias/destinatarios');

export const useDestinatariosCuota = (enabled: boolean) =>
  useQuery({
    queryKey: ['pagos', 'cuotas-extraordinarias', 'destinatarios'],
    queryFn: getDestinatariosCuota,
    enabled,
  });

// POST /pagos/cuotas-extraordinarias/lotes
export const useAgregarCuotaMasiva = (
  onSuccess?: (lote: LoteCuotaCreado) => void,
) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (solicitud: SolicitudCuotaMasiva): Promise<LoteCuotaCreado> =>
      api.post('/pagos/cuotas-extraordinarias/lotes', solicitud),
    onSuccess: async (lote) => {
      await queryClient.invalidateQueries({ queryKey: ['pagos'] });
      onSuccess?.(lote);
    },
  });
};
