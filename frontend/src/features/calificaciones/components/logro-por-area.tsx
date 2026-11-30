import { SummaryPanel } from '@/components/ui/summary-panel';
import { Tag } from '@/components/ui/tag';
import { ReporteInstitucional } from '@/types/api';

/** Por debajo de este porcentaje de logro esperado, el inicio del coordinador avisa (Figma: "solo 30 %"). */
export const UMBRAL_LOGRO_BAJO = 50;

type AreaConLogro = { area: string; porcentaje: number };

/** Áreas con calificaciones, de menor a mayor logro esperado. */
export const areasConLogro = (reporte: ReporteInstitucional): AreaConLogro[] =>
  reporte.areas
    .filter(
      (a): a is typeof a & { distribucion: { porcentajeLogro: number } } =>
        a.distribucion.porcentajeLogro !== null,
    )
    .map((a) => ({ area: a.area, porcentaje: a.distribucion.porcentajeLogro }))
    .sort((a, b) => a.porcentaje - b.porcentaje);

type LogroPorAreaProps = {
  reporte: ReporteInstitucional;
  hrefConsolidado: string;
};

// Figma > 00 · Home — Coordinador > "Consolidado · Matemáticas". El backend no da el consolidado por curso del
// colegio entero, así que se muestra el logro esperado por área del reporte institucional (HU-64).
export const LogroPorArea = ({
  reporte,
  hrefConsolidado,
}: LogroPorAreaProps) => (
  <SummaryPanel
    title="Consolidado · Logro por área"
    subtitle={`${reporte.periodo} · ${reporte.anio}`}
    empty="Aún no hay calificaciones en este periodo."
    items={areasConLogro(reporte).map(({ area, porcentaje }) => ({
      id: area,
      title: area,
      detail: `${porcentaje} % con logro esperado`,
      tag: (
        <Tag
          color={porcentaje < UMBRAL_LOGRO_BAJO ? 'error' : 'success'}
          size="sm"
        >
          {porcentaje} % logro
        </Tag>
      ),
    }))}
    action={{ label: 'Ver consolidado', to: hrefConsolidado }}
  />
);
