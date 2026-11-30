import { SummaryPanel } from '@/components/ui/summary-panel';
import { NotaNivel } from '@/components/ui/tag';
import { NotasApoderado } from '@/types/api';

/** El periodo en curso o, si no hay, el último que ya empezó. */
export const periodoActual = (notas: NotasApoderado) =>
  notas.periodos.find((p) => p.estado === 'EN_CURSO') ??
  [...notas.periodos].reverse().find((p) => p.estado === 'CERRADO');

type CalificacionesDelPeriodoProps = {
  notas: NotasApoderado;
  hrefCalificaciones: string;
};

// Figma > 00 · Home — Apoderado > "Calificaciones · III Bimestre": el resumen de cada curso en el periodo actual.
export const CalificacionesDelPeriodo = ({
  notas,
  hrefCalificaciones,
}: CalificacionesDelPeriodoProps) => {
  const periodo = periodoActual(notas);
  const cursos = periodo
    ? notas.cursos.flatMap((curso) => {
        const resultado = curso.periodos.find(
          (p) => p.periodoId === periodo.id,
        )?.resultado;
        return resultado?.nivel && !resultado.pendiente
          ? [{ curso, resultado }]
          : [];
      })
    : [];

  return (
    <SummaryPanel
      title={periodo ? `Calificaciones · ${periodo.nombre}` : 'Calificaciones'}
      subtitle={`${notas.estudiante} · ${notas.grado} ${notas.seccion}`}
      empty="Aún no hay calificaciones en este periodo."
      items={cursos.slice(0, 3).map(({ curso, resultado }) => ({
        id: curso.planCursoId,
        title: curso.curso,
        detail: curso.docente
          ? `Prof. ${curso.docente}`
          : 'Docente por asignar',
        tag: <NotaNivel nivel={resultado.nivel} size="sm" />,
      }))}
      action={{ label: 'Ver calificaciones', to: hrefCalificaciones }}
    />
  );
};
