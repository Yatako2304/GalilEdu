import { zodResolver } from '@hookform/resolvers/zod';
import { CirclePlus } from 'lucide-react';
import { useForm } from 'react-hook-form';

import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from '@/components/ui/dialog';
import { IconBadge } from '@/components/ui/icon-badge';
import { useNotifications } from '@/components/ui/notifications';

import { useAgregarCuotaEspecial } from '../api/cuotas-extraordinarias';

import {
  CamposCuotaExtraordinaria,
  esquemaCuotaExtraordinaria,
  ValoresCuotaExtraordinaria,
  valoresIniciales,
} from './campos-cuota-extraordinaria';
import { soles } from './formato';

/**
 * «Cuota especial» del compromiso (P8, fila 31 del plan de pruebas): agrega al alumno una cuota extraordinaria (paseo,
 * excursión, actividad). No genera mora (RF-91). Figma no tiene el modal: sigue el de «Registrar pago».
 */
export const DialogoCuotaEspecial = ({
  abierto,
  onOpenChange,
  compromisoId,
  estudiante,
}: {
  abierto: boolean;
  onOpenChange: (abierto: boolean) => void;
  compromisoId: string;
  estudiante?: string;
}) => {
  const { addNotification } = useNotifications();
  const form = useForm<ValoresCuotaExtraordinaria>({
    resolver: zodResolver(esquemaCuotaExtraordinaria),
    defaultValues: valoresIniciales,
  });

  const cerrar = () => {
    form.reset(valoresIniciales);
    onOpenChange(false);
  };

  const agregar = useAgregarCuotaEspecial(compromisoId, (cuota) => {
    addNotification({
      type: 'success',
      title: 'Cuota agregada',
      message: `${cuota.nombre} por ${soles(cuota.montoFinal)}.`,
    });
    cerrar();
  });

  const enviar = form.handleSubmit((valores) =>
    agregar.mutate({
      detalle: valores.detalle,
      monto: Number(valores.monto),
      fechaVencimiento: valores.fechaVencimiento,
      motivo: valores.motivo,
    }),
  );

  return (
    <Dialog open={abierto} onOpenChange={(open) => !open && cerrar()}>
      <DialogContent className="flex max-h-[92vh] max-w-screen-sm flex-col gap-0 overflow-hidden rounded-xl border-stroke-tertiary bg-white p-0">
        <form onSubmit={enviar} noValidate className="flex min-h-0 flex-col">
          <div className="space-y-5 overflow-y-auto p-6">
            <div className="space-y-3">
              <IconBadge color="accent" size="lg" shape="square">
                <CirclePlus aria-hidden="true" />
              </IconBadge>
              <div className="space-y-1">
                <DialogTitle className="text-h6 font-semibold text-content-primary">
                  Cuota especial
                </DialogTitle>
                <DialogDescription className="text-body-3 text-content-secondary">
                  {estudiante ? `${estudiante}: a` : 'A'}grega una cuota
                  extraordinaria (paseo, excursión u otra actividad) a su
                  compromiso. No genera recargo por mora.
                </DialogDescription>
              </div>
            </div>
            <CamposCuotaExtraordinaria form={form} />
          </div>

          <div className="flex justify-end gap-3 border-t border-stroke-tertiary px-6 py-4">
            <Button
              type="button"
              variant="tertiary"
              onClick={cerrar}
              disabled={agregar.isPending}
            >
              Cancelar
            </Button>
            <Button type="submit" isLoading={agregar.isPending}>
              Agregar cuota
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
};
