import { SummaryPanel } from '@/components/ui/summary-panel';
import { Tag } from '@/components/ui/tag';
import { EstadoCuentaGeneral } from '@/types/api';

import { soles } from './formato';

type CuotasVencidasResumenProps = {
  estadoCuenta: EstadoCuentaGeneral;
  hrefEstadoCuenta: string;
};

// Figma > 00 · Home — Personal administrativo > "Cuotas vencidas": los tres alumnos con más deuda vencida.
// El estado de cuenta agrupa por alumno (no por cuota), así que cada fila dice cuántas cuotas debe.
export const CuotasVencidasResumen = ({
  estadoCuenta: e,
  hrefEstadoCuenta,
}: CuotasVencidasResumenProps) => {
  const alumnos = e.alumnos
    .filter((a) => a.cuotasVencidas > 0)
    .sort((a, b) => b.deudaVencida - a.deudaVencida)
    .slice(0, 3);

  return (
    <SummaryPanel
      title="Cuotas vencidas"
      subtitle={[
        e.anio && `Año escolar ${e.anio}`,
        `${e.cuotasVencidas} ${e.cuotasVencidas === 1 ? 'cuota vencida' : 'cuotas vencidas'}`,
        `${e.alumnosConDeuda} ${e.alumnosConDeuda === 1 ? 'alumno' : 'alumnos'}`,
      ]
        .filter(Boolean)
        .join(' · ')}
      empty="No hay cuotas vencidas."
      items={alumnos.map((a) => ({
        id: a.estudianteId,
        title: [a.nombre, a.seccion].filter(Boolean).join(' · '),
        detail: `${a.cuotasVencidas} ${
          a.cuotasVencidas === 1 ? 'cuota vencida' : 'cuotas vencidas'
        } · ${soles(a.deudaVencida)}`,
        tag: (
          <Tag color="error" size="sm">
            Vencida
          </Tag>
        ),
      }))}
      action={{ label: 'Ver estado de cuenta', to: hrefEstadoCuenta }}
    />
  );
};
