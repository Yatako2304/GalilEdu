import {
  BookOpenCheck,
  Building2,
  CalendarCheck,
  CalendarDays,
  ClipboardList,
  GraduationCap,
  TriangleAlert,
  Wallet,
} from 'lucide-react';

import { ContentLayout } from '@/components/layouts';
import { ShortcutSection } from '@/components/ui/shortcut-card';
import { Spinner } from '@/components/ui/spinner';
import { StatCard } from '@/components/ui/stat-card';
import { paths } from '@/config/paths';
import { useResumenAmbientes } from '@/features/catalogo-academico/api/ambientes';
import {
  useAnioEscolarActual,
  useAniosEscolares,
} from '@/features/configuracion/api/anios-escolares';
import { usePeriodosMatriculaTodos } from '@/features/configuracion/api/periodos-matricula';
import { ResumenAnioActual } from '@/features/configuracion/components/anio-escolar/resumen-anio-actual';
import { usePeriodoMatriculas } from '@/features/matricula/api/matriculas-periodo';
import { MatriculasEnProceso } from '@/features/matricula/components/matriculas-en-proceso';
import { useEstadoCuenta } from '@/features/pagos/api/estado-cuenta';
import { CuotasVencidasResumen } from '@/features/pagos/components/cuotas-vencidas-resumen';
import { soles } from '@/features/pagos/components/formato';
import { useUser } from '@/lib/auth';

const rutas = paths.app.administrativo;

// Figma > Personal Administrativo > "00 · Home — Personal administrativo" (1042:6949).
const ACCESOS = [
  {
    title: 'Estudiantes',
    description: 'Inscripción, listado y ficha del estudiante',
    to: rutas.estudiantes.getHref(),
    icon: <GraduationCap />,
  },
  {
    title: 'Matrícula',
    description: 'Periodos, vacantes y matrículas por estudiante',
    to: rutas.matricula.getHref(),
    icon: <ClipboardList />,
  },
  {
    title: 'Pensiones',
    description: 'Cuotas, pagos, morosidad y cuota adicional masiva',
    to: rutas.pensiones.getHref(),
    icon: <Wallet />,
  },
  {
    title: 'Año escolar',
    description: 'Periodos, secciones y estructura horaria',
    to: rutas.anioEscolar.getHref(),
    icon: <CalendarDays />,
  },
  {
    title: 'Competencias',
    description: 'Plan curricular, evaluación y escala',
    to: rutas.competencias.getHref(),
    icon: <BookOpenCheck />,
  },
  {
    title: 'Ambientes físicos',
    description: 'Aulas y espacios especiales',
    to: rutas.ambientes.getHref(),
    icon: <Building2 />,
  },
];

const AdministrativoInicioRoute = () => {
  const usuario = useUser();
  const anios = useAniosEscolares();
  const hayActivo = !!anios.data?.some((a) => a.estado === 'ACTIVO');
  const actual = useAnioEscolarActual(hayActivo);
  const periodos = usePeriodosMatriculaTodos();
  const vigente = periodos.data?.data.find((p) => p.vigente);
  const periodo = usePeriodoMatriculas(vigente?.id ?? '');
  const estadoCuenta = useEstadoCuenta();
  const ambientes = useResumenAmbientes();

  const cargando =
    anios.isLoading ||
    periodos.isLoading ||
    estadoCuenta.isLoading ||
    (hayActivo && actual.isLoading) ||
    (!!vigente && periodo.isLoading);

  const subtitulo = [
    'Personal administrativo',
    actual.data && `Año escolar ${actual.data.anio} (activo)`,
    vigente && `${vigente.nombre} en curso`,
  ]
    .filter(Boolean)
    .join(' · ');

  const indicadores = periodo.data?.indicadores;
  const e = estadoCuenta.data;

  return (
    <ContentLayout
      breadcrumbs={['Inicio']}
      title={`Hola, ${usuario.data?.firstName.split(' ')[0] ?? ''}`.trim()}
      subtitle={subtitulo}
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
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {vigente && indicadores && (
              <>
                <StatCard
                  icon={<CalendarCheck />}
                  value={indicadores.estudiantes}
                  label={`Estudiantes en Matrícula ${vigente.anio}`}
                  trend={`${indicadores.matriculados} matriculados`}
                />
                <StatCard
                  icon={<ClipboardList />}
                  value={indicadores.requierenAccion}
                  label="Matrículas requieren tu acción"
                  trend="Revisar"
                />
              </>
            )}
            {e && (
              <>
                <StatCard
                  icon={<TriangleAlert />}
                  value={soles(e.deudaVencida)}
                  label="Deuda vencida con recargo"
                  trend={`${e.alumnosConDeuda} ${e.alumnosConDeuda === 1 ? 'alumno' : 'alumnos'}`}
                />
                <StatCard
                  icon={<Wallet />}
                  value={`${e.porcentajeCobrado} %`}
                  label={`Cobrado del comprometido${e.anio ? ` ${e.anio}` : ''}`}
                  trend={soles(e.cobrado)}
                />
              </>
            )}
          </div>

          <div className="grid items-start gap-4 lg:grid-cols-2 xl:grid-cols-3">
            {vigente && indicadores && (
              <MatriculasEnProceso
                periodoId={vigente.id}
                anio={vigente.anio}
                enProceso={indicadores.enProceso}
                hrefPeriodo={rutas.matriculasDelPeriodo.getHref(vigente.id)}
              />
            )}
            {e && (
              <CuotasVencidasResumen
                estadoCuenta={e}
                hrefEstadoCuenta={rutas.pensiones.getHref()}
              />
            )}
            {actual.data && (
              <ResumenAnioActual
                actual={actual.data}
                ambientes={ambientes.data}
                hrefDetalle={rutas.anioEscolarDetalle.getHref(actual.data.id)}
              />
            )}
          </div>
        </>
      )}

      <ShortcutSection items={ACCESOS} />
    </ContentLayout>
  );
};

export default AdministrativoInicioRoute;
