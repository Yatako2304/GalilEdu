import { CalendarCheck, CalendarDays, Star, Users } from 'lucide-react';

import { ContentLayout } from '@/components/layouts';
import { ShortcutSection } from '@/components/ui/shortcut-card';
import { Spinner } from '@/components/ui/spinner';
import { StatCard } from '@/components/ui/stat-card';
import { paths } from '@/config/paths';
import {
  useAsistenciaDelDia,
  useSeccionesAsistencia,
} from '@/features/asistencia/api/asistencia';
import {
  AvisoAsistenciaPendiente,
  ComoRegistrarAsistencia,
  EstudiantesDeLaSeccion,
  faltaRegistrar,
  marcados,
} from '@/features/asistencia/components/resumen-asistencia';
import { fechaLarga, hoyEnLima } from '@/features/asistencia/lib/asistencia';
import { useSeccionesConducta } from '@/features/calificaciones/api/conducta';
import { useUser } from '@/lib/auth';

const rutas = paths.app.tutor;

// Figma > Tutor > "00 · Home — Tutor" (1044:17982).
const ACCESOS = [
  {
    title: 'Asistencia',
    description: 'Asistencia diaria y reporte mensual',
    to: rutas.asistencia.getHref(),
    icon: <CalendarCheck />,
  },
  {
    title: 'Calificaciones',
    description: 'Notas de la sección y descarga en PDF',
    to: rutas.calificaciones.getHref(),
    icon: <Star />,
  },
  {
    title: 'Horario',
    description: 'Horario semanal de clases',
    to: rutas.horario.getHref(),
    icon: <CalendarDays />,
  },
];

const TutorInicioRoute = () => {
  const usuario = useUser();
  const secciones = useSeccionesAsistencia();
  const seccion =
    secciones.data?.find((s) => s.cargo === 'TUTOR') ?? secciones.data?.[0];
  const hoy = hoyEnLima();
  const dia = useAsistenciaDelDia(seccion?.id, hoy);
  const conducta = useSeccionesConducta();
  const periodo = conducta.data
    ?.find((s) => s.id === seccion?.id)
    ?.periodos.find((p) => p.estado === 'EN_CURSO');

  const subtitulo = [
    'Tutor',
    seccion && `${seccion.grado}, Sección ${seccion.nombre}`,
    fechaLarga(hoy),
  ]
    .filter(Boolean)
    .join(' · ');

  const d = dia.data;

  return (
    <ContentLayout
      breadcrumbs={['Inicio']}
      title={`Hola, ${usuario.data?.firstName.split(' ')[0] ?? ''}`.trim()}
      subtitle={subtitulo}
    >
      {secciones.isLoading || (!!seccion && dia.isLoading) ? (
        <div
          className="flex min-h-48 items-center justify-center"
          data-testid="inicio-loading"
        >
          <Spinner size="lg" />
        </div>
      ) : (
        d && (
          <>
            <AvisoAsistenciaPendiente dia={d} />

            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              <StatCard
                icon={<Users />}
                value={d.resumen.total}
                label="Estudiantes en tu sección"
                trend={`${d.seccion.grado} ${d.seccion.nombre}`}
              />
              <StatCard
                icon={<CalendarCheck />}
                value={`${marcados(d)} / ${d.resumen.total}`}
                label="Asistencia de hoy marcada"
                trend={
                  d.motivoNoEscolar
                    ? 'Sin clases'
                    : faltaRegistrar(d)
                      ? 'Pendiente'
                      : 'Registrada'
                }
                trendTone={faltaRegistrar(d) ? 'error' : 'success'}
              />
              {periodo && (
                <StatCard
                  icon={<Star />}
                  value={periodo.nombre}
                  label="Notas de la sección"
                  trend="En curso"
                />
              )}
            </div>

            <div className="grid items-start gap-4 lg:grid-cols-2">
              <EstudiantesDeLaSeccion
                dia={d}
                hrefAsistencia={rutas.asistencia.getHref()}
              />
              <ComoRegistrarAsistencia
                hrefAsistencia={rutas.asistencia.getHref()}
              />
            </div>
          </>
        )
      )}

      <ShortcutSection items={ACCESOS} />
    </ContentLayout>
  );
};

export default TutorInicioRoute;
