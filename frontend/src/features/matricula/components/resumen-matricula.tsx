import { SummaryPanel } from '@/components/ui/summary-panel';
import { paths } from '@/config/paths';
import { EstadoMatriculaApoderado } from '@/types/api';

import { fechaPeriodo } from './consulta-matricula';

// Figma > 00 · Home — Apoderado > "Matrícula 2027": grado, fecha límite y pasos del periodo.
export const ResumenMatricula = ({
  estado,
}: {
  estado?: EstadoMatriculaApoderado;
}) => {
  if (!estado) return null;

  return (
    <SummaryPanel
      title={`Matrícula ${estado.periodo.anio}`}
      subtitle={
        estado.periodo.abierto
          ? 'El periodo está abierto'
          : 'El periodo está cerrado'
      }
      items={[
        {
          id: 'grado',
          title: 'Grado',
          detail: `${estado.matricula?.grado ?? estado.estudiante.grado} · ${
            estado.matricula?.seccionAsignada?.etiqueta ??
            'sección al confirmar'
          }`,
        },
        {
          id: 'limite',
          title: 'Fecha límite',
          detail: fechaPeriodo(estado.periodo.cierre),
        },
        {
          id: 'pasos',
          title: 'Pasos',
          detail: 'Estado → Documentos → Pago',
        },
      ]}
      action={{
        label: estado.puedeContinuar
          ? 'Continuar matrícula'
          : 'Consultar matrícula',
        to: paths.app.apoderado.matricula.getHref(),
      }}
    />
  );
};
