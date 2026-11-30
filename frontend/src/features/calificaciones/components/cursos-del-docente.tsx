import { SummaryPanel } from '@/components/ui/summary-panel';
import { Tag } from '@/components/ui/tag';
import { CursoDocente, PeriodoCursoDocente } from '@/types/api';

type CursoConPeriodo = { curso: CursoDocente; periodo: PeriodoCursoDocente };

/** Cursos del año más reciente con su periodo en curso (los que no tienen periodo en curso no salen). */
export const cursosEnCurso = (cursos: CursoDocente[]): CursoConPeriodo[] => {
  const anio = Math.max(...cursos.map((c) => c.anio));
  return cursos
    .filter((c) => c.anio === anio)
    .flatMap((curso) => {
      const periodo = curso.periodos.find((p) => p.estado === 'EN_CURSO');
      return periodo ? [{ curso, periodo }] : [];
    });
};

type CursosDelDocenteProps = {
  cursos: CursoDocente[];
  hrefCalificaciones: string;
};

// Figma > 00 · Home — Docente > "Consolidado · Matemáticas 5.°". Sin un endpoint de promedios por alumno para el
// inicio, se muestran los cursos del docente en el periodo en curso: ítems, competencias y si el registro está abierto.
export const CursosDelDocente = ({
  cursos,
  hrefCalificaciones,
}: CursosDelDocenteProps) => {
  const filas = cursosEnCurso(cursos);
  return (
    <SummaryPanel
      title="Tus cursos"
      subtitle={
        filas[0]
          ? `${filas[0].periodo.nombre} · registro de calificaciones`
          : 'Registro de calificaciones'
      }
      empty="No tienes cursos con un periodo en curso."
      items={filas.slice(0, 4).map(({ curso, periodo }) => ({
        id: `${curso.planCursoId}-${curso.seccionId}`,
        title: `${curso.curso} · ${curso.grado} ${curso.seccion}`,
        detail: `${periodo.items} ${periodo.items === 1 ? 'ítem' : 'ítems'} · ${periodo.competencias} ${
          periodo.competencias === 1 ? 'competencia' : 'competencias'
        }`,
        tag: periodo.registroNotasAbierto ? (
          <Tag color="success" size="sm">
            Registro abierto
          </Tag>
        ) : (
          <Tag color="neutral" size="sm">
            Registro cerrado
          </Tag>
        ),
      }))}
      action={{ label: 'Ir a calificaciones', to: hrefCalificaciones }}
    />
  );
};
