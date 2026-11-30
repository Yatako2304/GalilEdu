import { SummaryPanel } from '@/components/ui/summary-panel';
import { Tag } from '@/components/ui/tag';

import { useMatriculasDelPeriodo } from '../api/matriculas-periodo';

import { ESTADOS_MATRICULA } from './matriculas-periodo';

const EN_PROCESO = ['SECCION_RESERVADA', 'EN_VALIDACION', 'PENDIENTE_PAGO'];

type MatriculasEnProcesoProps = {
  periodoId: string;
  anio: number;
  enProceso: number;
  hrefPeriodo: string;
};

// Figma > 00 · Home — Personal administrativo > "Matrículas en proceso": las tres matrículas tocadas hace menos
// tiempo que aún no terminan (sección reservada, en validación o pendiente de pago).
export const MatriculasEnProceso = ({
  periodoId,
  anio,
  enProceso,
  hrefPeriodo,
}: MatriculasEnProcesoProps) => {
  const matriculas = useMatriculasDelPeriodo(periodoId, {
    page: 1,
    size: 50,
    orden: 'reciente',
    direccion: 'desc',
  });
  const filas = (matriculas.data?.data ?? [])
    .filter((m) => EN_PROCESO.includes(m.estado))
    .slice(0, 3);

  return (
    <SummaryPanel
      title="Matrículas en proceso"
      subtitle={`Matrícula ${anio} · ${enProceso} en proceso`}
      empty="No hay matrículas en proceso."
      items={filas.map((m) => {
        const estado = ESTADOS_MATRICULA[m.estado];
        return {
          id: m.id,
          title: m.nombre,
          detail: [m.documento, m.grado, m.seccion].filter(Boolean).join(' · '),
          tag: estado && (
            <Tag color={estado.color} size="sm">
              {estado.etiqueta}
            </Tag>
          ),
        };
      })}
      action={{ label: `Ver Matrícula ${anio}`, to: hrefPeriodo }}
    />
  );
};
