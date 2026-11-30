import { CalendarDays, ClipboardList, Star } from 'lucide-react';

import { ContentLayout } from '@/components/layouts';
import { ShortcutSection } from '@/components/ui/shortcut-card';
import { Spinner } from '@/components/ui/spinner';
import { StatCard } from '@/components/ui/stat-card';
import { paths } from '@/config/paths';
import { useCursosDocente } from '@/features/calificaciones/api/calificaciones';
import {
  CursosDelDocente,
  cursosEnCurso,
} from '@/features/calificaciones/components/cursos-del-docente';
import { useHorarioDocente } from '@/features/horarios/api/horario-docente';
import { ClasesDeHoy } from '@/features/horarios/components/clases-de-hoy';
import { useUser } from '@/lib/auth';

const rutas = paths.app.docente;

// Figma > Docente > "00 · Home — Docente" (1044:16467). La asistencia propia del docente (aviso «Aún no registras
// tu entrada», «Tu asistencia de hoy» e historial) no tiene backend: no se muestra. Tampoco los accesos a
// «Consolidado de notas» e «Ítems de calificación», que son pestañas de Calificaciones, ni a Asistencia, que aún no
// tiene pantalla.
const ACCESOS = [
  {
    title: 'Horario',
    description: 'Tu horario semanal por año académico',
    to: rutas.horario.getHref(),
    icon: <CalendarDays />,
  },
  {
    title: 'Calificaciones',
    description: 'Registra y consulta notas por periodo',
    to: rutas.calificaciones.getHref(),
    icon: <Star />,
  },
];

const DocenteInicioRoute = () => {
  const usuario = useUser();
  const horario = useHorarioDocente();
  const cursos = useCursosDocente();

  const enCurso = cursosEnCurso(cursos.data ?? []);
  const primero = enCurso[0];
  const items = enCurso.reduce((suma, { periodo }) => suma + periodo.items, 0);
  const competencias = enCurso.reduce(
    (suma, { periodo }) => suma + periodo.competencias,
    0,
  );
  const anio = horario.data?.anio?.anio ?? cursos.data?.[0]?.anio;

  return (
    <ContentLayout
      breadcrumbs={['Inicio']}
      title={`Hola, ${usuario.data?.firstName.split(' ')[0] ?? ''}`.trim()}
      subtitle={['Docente', anio && `Año académico ${anio}`]
        .filter(Boolean)
        .join(' · ')}
    >
      {horario.isLoading || cursos.isLoading ? (
        <div
          className="flex min-h-48 items-center justify-center"
          data-testid="inicio-loading"
        >
          <Spinner size="lg" />
        </div>
      ) : (
        <>
          {primero && (
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <StatCard
                icon={<Star />}
                value={primero.periodo.nombre}
                label={`${primero.curso.curso} · ${primero.curso.grado} ${primero.curso.seccion}`}
                trend="En curso"
              />
              <StatCard
                icon={<ClipboardList />}
                value={items}
                label="Ítems de calificación"
                trend={`${competencias} ${competencias === 1 ? 'competencia' : 'competencias'}`}
              />
            </div>
          )}

          <div className="grid items-start gap-4 lg:grid-cols-2">
            {horario.data && (
              <ClasesDeHoy
                horario={horario.data}
                hrefHorario={rutas.horario.getHref()}
              />
            )}
            {cursos.data && (
              <CursosDelDocente
                cursos={cursos.data}
                hrefCalificaciones={rutas.calificaciones.getHref()}
              />
            )}
          </div>
        </>
      )}

      <ShortcutSection items={ACCESOS} />
    </ContentLayout>
  );
};

export default DocenteInicioRoute;
