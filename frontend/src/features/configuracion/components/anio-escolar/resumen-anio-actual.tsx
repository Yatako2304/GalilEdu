import { SummaryPanel } from '@/components/ui/summary-panel';
import { Tag } from '@/components/ui/tag';
import { AnioEscolarActual } from '@/types/api';
import { formatDay } from '@/utils/format';

import {
  alumnosMatriculados,
  codigosDeEstructuras,
  nombreRegimen,
} from './formato';

type ResumenAnioActualProps = {
  actual: AnioEscolarActual;
  /** Ambientes físicos activos y registrados (vienen del catálogo académico). */
  ambientes?: { activos: number; total: number };
  hrefDetalle: string;
};

const Cantidad = ({ valor }: { valor: number | string }) => (
  <Tag color="neutral" size="sm" className="rounded-full">
    {valor}
  </Tag>
);

// Figma > 00 · Home — Personal administrativo > "Año escolar 2026": secciones, estructuras, ambientes y avance.
export const ResumenAnioActual = ({
  actual,
  ambientes,
  hrefDetalle,
}: ResumenAnioActualProps) => (
  <SummaryPanel
    title={`Año escolar ${actual.anio}`}
    subtitle={`Del ${formatDay(actual.fechaInicio)} al ${formatDay(actual.fechaFin)} · Régimen ${nombreRegimen(
      actual.regimen,
    ).toLowerCase()}`}
    items={[
      {
        id: 'secciones',
        title: 'Secciones activas',
        detail: alumnosMatriculados(actual.alumnosMatriculados),
        tag: <Cantidad valor={actual.seccionesActivas} />,
      },
      {
        id: 'estructuras',
        title: 'Estructuras horarias',
        detail: codigosDeEstructuras(actual.codigosEstructuras),
        tag: <Cantidad valor={actual.estructurasHorarias} />,
      },
      ...(ambientes
        ? [
            {
              id: 'ambientes',
              title: 'Ambientes físicos activos',
              detail: `De ${ambientes.total} registrados`,
              tag: <Cantidad valor={ambientes.activos} />,
            },
          ]
        : []),
      {
        id: 'avance',
        title: 'Avance del año escolar',
        detail: actual.periodoEnCurso
          ? `${actual.periodoEnCurso.nombre} en curso`
          : 'Sin periodo en curso',
        tag: (
          <Tag color="info" size="sm" className="rounded-full">
            {actual.avance} %
          </Tag>
        ),
      },
    ]}
    action={{ label: 'Ver año escolar', to: hrefDetalle }}
  />
);
