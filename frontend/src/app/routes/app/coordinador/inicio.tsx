import {
  ArrowLeftRight,
  BookOpenCheck,
  Building2,
  CalendarDays,
  Clock,
  Layers,
  Star,
} from 'lucide-react';

import { ContentLayout } from '@/components/layouts';
import { Alert } from '@/components/ui/alert';
import { ShortcutSection } from '@/components/ui/shortcut-card';
import { Spinner } from '@/components/ui/spinner';
import { StatCard } from '@/components/ui/stat-card';
import { paths } from '@/config/paths';
import {
  useAniosReporte,
  useUltimoReporteInstitucional,
} from '@/features/calificaciones/api/reportes';
import {
  areasConLogro,
  LogroPorArea,
  UMBRAL_LOGRO_BAJO,
} from '@/features/calificaciones/components/logro-por-area';
import { useResumenHorariosCoordinador } from '@/features/horarios/api/resumen-coordinador';
import {
  duracionBloque,
  JornadaResumen,
  ReservasResumen,
} from '@/features/horarios/components/resumen-coordinador';
import { useUser } from '@/lib/auth';
import { formatDay } from '@/utils/format';

const rutas = paths.app.coordinador;

// Figma > Coordinador > "00 · Home — Coordinador" (1044:9290). Solo los accesos con pantalla: «Estructura horaria»,
// «Subgrupos de taller» y «Cruces de horario» se trabajan dentro de Horarios.
const ACCESOS = [
  {
    title: 'Asignación de horarios',
    description: 'Docente, curso y aula por bloque',
    to: rutas.horarios.getHref(),
    icon: <CalendarDays />,
  },
  {
    title: 'Reserva de espacios',
    description: 'Laboratorios y espacios especiales',
    to: rutas.ambientes.getHref(),
    icon: <Building2 />,
  },
  {
    title: 'Competencias por curso',
    description: 'Criterios de evaluación por curso',
    to: rutas.planEvaluacion.getHref(),
    icon: <BookOpenCheck />,
  },
  {
    title: 'Consolidado de notas',
    description: 'Promedios por competencia y sección',
    to: rutas.calificaciones.getHref(),
    icon: <Star />,
  },
  {
    title: 'Plan curricular',
    description: 'Áreas, competencias y cursos',
    to: rutas.planCurricular.getHref(),
    icon: <Layers />,
  },
  {
    title: 'Escala de calificación',
    description: 'Conversión de vigesimal a AD, A, B y C',
    to: rutas.escalaCalificacion.getHref(),
    icon: <ArrowLeftRight />,
  },
];

const CoordinadorInicioRoute = () => {
  const usuario = useUser();
  const horarios = useResumenHorariosCoordinador();
  const aniosReporte = useAniosReporte();
  const anioReporte =
    aniosReporte.data?.find((a) => a.estado === 'ACTIVO') ??
    aniosReporte.data?.[0];
  const ultimo = useUltimoReporteInstitucional(anioReporte);

  const cargando =
    horarios.cargando || aniosReporte.isLoading || ultimo.cargando;

  const areas = ultimo.reporte ? areasConLogro(ultimo.reporte) : [];
  const peor = areas[0];
  const mejor = areas[areas.length - 1];
  const pendientes = horarios.reservas.filter((r) => r.estado === 'PENDIENTE');
  const proxima = [...pendientes].sort((a, b) =>
    a.fecha.localeCompare(b.fecha),
  )[0];
  const anio = horarios.anio?.anio ?? anioReporte?.anio;

  return (
    <ContentLayout
      breadcrumbs={['Inicio']}
      title={`Hola, ${usuario.data?.firstName.split(' ')[0] ?? ''}`.trim()}
      subtitle={['Coordinador', anio && `Año académico ${anio}`]
        .filter(Boolean)
        .join(' · ')}
    >
      {cargando ? (
        <div
          className="flex min-h-48 items-center justify-center"
          data-testid="inicio-loading"
        >
          <Spinner size="lg" />
        </div>
      ) : (
        <>
          {peor && peor.porcentaje < UMBRAL_LOGRO_BAJO && ultimo.reporte && (
            <Alert
              type="warning"
              title={`${peor.area}: solo ${peor.porcentaje} % con logro esperado`}
            >
              Consolidado institucional · {ultimo.reporte.periodo}.
            </Alert>
          )}

          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {horarios.horario && (
              <StatCard
                icon={<Clock />}
                value={horarios.horario.jornada.bloques.length}
                label={`Bloques por día · Horario ${
                  horarios.horario.seccion.nivel === 'SECUNDARIA'
                    ? 'secundaria'
                    : 'primaria'
                } ${anio ?? ''}`.trim()}
                trend={`${duracionBloque(horarios.horario)} min`}
              />
            )}
            <StatCard
              icon={<Building2 />}
              value={pendientes.length}
              label={
                pendientes.length === 1
                  ? 'Reserva de espacio pendiente'
                  : 'Reservas de espacio pendientes'
              }
              trend={proxima ? formatDay(proxima.fecha) : undefined}
            />
            {mejor && ultimo.reporte && (
              <StatCard
                icon={<Star />}
                value={`${mejor.porcentaje} %`}
                label={`Logro esperado en ${mejor.area}`}
                trend={ultimo.reporte.periodo}
              />
            )}
            {peor && peor !== mejor && ultimo.reporte && (
              <StatCard
                icon={<Star />}
                value={`${peor.porcentaje} %`}
                label={`Logro esperado en ${peor.area}`}
                trend={ultimo.reporte.periodo}
                trendTone={
                  peor.porcentaje < UMBRAL_LOGRO_BAJO ? 'error' : 'success'
                }
              />
            )}
          </div>

          <div className="grid items-start gap-4 lg:grid-cols-2 xl:grid-cols-3">
            <ReservasResumen
              reservas={horarios.reservas}
              hrefReservas={rutas.ambientes.getHref()}
            />
            {ultimo.reporte && (
              <LogroPorArea
                reporte={ultimo.reporte}
                hrefConsolidado={rutas.calificaciones.getHref()}
              />
            )}
            {horarios.horario && anio && (
              <JornadaResumen
                horario={horarios.horario}
                anio={anio}
                hrefHorarios={rutas.horarios.getHref()}
              />
            )}
          </div>
        </>
      )}

      <ShortcutSection items={ACCESOS} />
    </ContentLayout>
  );
};

export default CoordinadorInicioRoute;
