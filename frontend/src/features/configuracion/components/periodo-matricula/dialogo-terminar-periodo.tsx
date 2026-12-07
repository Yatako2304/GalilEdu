import { OctagonAlert } from 'lucide-react';
import * as React from 'react';

import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { useNotifications } from '@/components/ui/notifications';

import { useTerminarPeriodoMatricula } from '../../api/mutaciones-periodo-matricula';

type DialogoTerminarPeriodoProps = {
  periodoId: string;
  /** "Matrícula 2027". */
  titulo: string;
};

// "Terminar periodo" en el encabezado de la vista de un periodo ABIERTO (no está en Figma). Adelanta el cierre a ahora
// para poder crear otro periodo sin esperar a su fecha de cierre (p. ej. para probar uno que empiece hoy). Si el backend
// lo rechaza, su mensaje sale como notificación.
export const DialogoTerminarPeriodo = ({
  periodoId,
  titulo,
}: DialogoTerminarPeriodoProps) => {
  const [abierto, setAbierto] = React.useState(false);
  const { addNotification } = useNotifications();
  const terminar = useTerminarPeriodoMatricula();

  const confirmar = async () => {
    try {
      await terminar.mutateAsync(periodoId);
      addNotification({
        type: 'success',
        title: 'Periodo de matrícula terminado',
        message: titulo,
      });
    } catch {
      // el motivo ya salió como notificación
    }
    setAbierto(false);
  };

  return (
    <Dialog open={abierto} onOpenChange={setAbierto}>
      <DialogTrigger asChild>
        <Button type="button" variant="outline">
          Terminar periodo
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-[425px]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <OctagonAlert
              className="size-6 text-icon-error-primary"
              aria-hidden="true"
            />
            ¿Terminar {titulo}?
          </DialogTitle>
          <DialogDescription>
            El periodo cierra ahora y ya no recibe matrículas; las que ya se
            hicieron se conservan. Después podrás crear otro periodo. Esta
            acción no se puede deshacer.
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button
            variant="error"
            isLoading={terminar.isPending}
            disabled={terminar.isPending}
            onClick={confirmar}
          >
            Terminar periodo
          </Button>
          <Button variant="outline" onClick={() => setAbierto(false)}>
            Cancelar
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
