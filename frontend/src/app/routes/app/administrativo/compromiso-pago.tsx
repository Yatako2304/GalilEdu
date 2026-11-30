import { Banknote, CirclePlus, Percent } from 'lucide-react';
import * as React from 'react';
import { useParams } from 'react-router';

import { ContentLayout } from '@/components/layouts';
import { Button } from '@/components/ui/button';
import { Select } from '@/components/ui/form';
import {
  useCompromiso,
  useCompromisosEstudiante,
} from '@/features/pagos/api/compromisos';
import { CronogramaCuotas } from '@/features/pagos/components/cronograma-cuotas';
import { DialogoAplicarDescuento } from '@/features/pagos/components/dialogo-aplicar-descuento';
import { DialogoCuotaEspecial } from '@/features/pagos/components/dialogo-cuota-especial';
import { DialogoRegistrarPago } from '@/features/pagos/components/dialogo-registrar-pago';

// Figma > Personal Administrativo > "P8 · Compromiso 2026 — Cronograma de cuotas" (HU-37)
const CompromisoPagoRoute = () => {
  const { estudianteId = '' } = useParams();
  const compromisos = useCompromisosEstudiante(estudianteId);
  const [elegido, setElegido] = React.useState<string>();
  const [dialogoDescuento, setDialogoDescuento] = React.useState(false);
  const [dialogoPago, setDialogoPago] = React.useState(false);
  const [dialogoCuota, setDialogoCuota] = React.useState(false);
  const compromisoId = elegido ?? compromisos.data?.[0]?.id;
  const compromiso = useCompromiso(compromisoId);
  const e = compromiso.data?.estudiante;

  return (
    <ContentLayout
      title={e?.nombre ?? 'Compromiso de pago'}
      breadcrumbs={['Pensiones', 'Estado de cuenta', e?.nombre ?? '…']}
      subtitle={
        e
          ? `DNI ${e.numeroDocumento} · Apoderado: ${e.apoderado ?? '—'} · Sección actual: ${e.seccion ?? '—'}`
          : undefined
      }
      actions={
        <>
          <Select
            aria-label="Compromiso"
            wrapperClassName="w-48"
            value={compromisoId ?? ''}
            onChange={(ev) => setElegido(ev.target.value)}
            options={(compromisos.data ?? []).map((c) => ({
              label: `Compromiso ${c.anio}`,
              value: c.id,
            }))}
          />
          <Button
            variant="secondary"
            disabled={!compromisoId || compromiso.data?.estado !== 'VIGENTE'}
            icon={<CirclePlus className="size-4" />}
            onClick={() => setDialogoCuota(true)}
          >
            Cuota especial
          </Button>
          <Button
            variant="primary"
            disabled={!compromisoId || compromiso.data?.estado !== 'VIGENTE'}
            icon={<Percent className="size-4" />}
            onClick={() => setDialogoDescuento(true)}
          >
            Añadir descuento
          </Button>
        </>
      }
    >
      <CronogramaCuotas
        compromiso={compromiso.data}
        isLoading={compromisos.isLoading || compromiso.isLoading}
        accion={
          // Pago en caja (fila 29 del plan de pruebas): lo que el apoderado pagó en el colegio.
          <Button
            variant="primary"
            disabled={
              compromiso.data?.estado !== 'VIGENTE' ||
              compromiso.data.resumen.saldoPendiente <= 0
            }
            icon={<Banknote className="size-4" />}
            onClick={() => setDialogoPago(true)}
          >
            Registrar pago
          </Button>
        }
      />
      {compromisoId && (
        <DialogoAplicarDescuento
          abierto={dialogoDescuento}
          onOpenChange={setDialogoDescuento}
          compromisoId={compromisoId}
        />
      )}
      {compromisoId && (
        <DialogoCuotaEspecial
          abierto={dialogoCuota}
          onOpenChange={setDialogoCuota}
          compromisoId={compromisoId}
          estudiante={e?.nombre}
        />
      )}
      {compromisoId && (
        <DialogoRegistrarPago
          abierto={dialogoPago}
          onOpenChange={setDialogoPago}
          compromisoId={compromisoId}
          estudiante={e?.nombre}
        />
      )}
    </ContentLayout>
  );
};

export default CompromisoPagoRoute;
