import {
  CalendarDays,
  Contact,
  GraduationCap,
  Star,
  Users,
  Wallet,
} from 'lucide-react';
import * as React from 'react';

import { ContentLayout } from '@/components/layouts';
import { ShortcutSection } from '@/components/ui/shortcut-card';
import { Spinner } from '@/components/ui/spinner';
import { StatCard } from '@/components/ui/stat-card';
import { StudentSelector } from '@/components/ui/student-selector';
import { paths } from '@/config/paths';
import {
  useHijosCalificaciones,
  useNotasApoderado,
} from '@/features/calificaciones/api/reportes';
import { CalificacionesDelPeriodo } from '@/features/calificaciones/components/calificaciones-del-periodo';
import {
  useEstadoMatriculaApoderado,
  useHijosApoderado,
} from '@/features/matricula/api/estado-matricula';
import { fechaPeriodo } from '@/features/matricula/components/consulta-matricula';
import { ResumenMatricula } from '@/features/matricula/components/resumen-matricula';
import { useResumenPensiones } from '@/features/pagos/api/resumen-pensiones-apoderado';
import {
  AvisoCuotasVencidas,
  CuotasPendientes,
} from '@/features/pagos/components/cuotas-pendientes';
import { soles } from '@/features/pagos/components/formato';
import { useUser } from '@/lib/auth';

const rutas = paths.app.apoderado;

// Figma > Apoderado > "00 · Home — Apoderado" (1045:2068) > Accesos rápidos.
const ACCESOS = [
  {
    title: 'Matrícula',
    description: 'Estado, documentos y pago de matrícula',
    to: rutas.matricula.getHref(),
    icon: <GraduationCap />,
  },
  {
    title: 'Pensiones',
    description: 'Cronograma de cuotas y pagos en línea',
    to: rutas.pensiones.getHref(),
    icon: <Wallet />,
  },
  {
    title: 'Calificaciones',
    description: 'Notas por curso y competencia',
    to: rutas.calificaciones.getHref(),
    icon: <Star />,
  },
  {
    title: 'Horarios',
    description: 'Horario de clases de la sección',
    to: rutas.horarios.getHref(),
    icon: <CalendarDays />,
  },
  {
    title: 'Estudiante',
    description: 'Datos del estudiante',
    to: rutas.datosAlumno.getHref(),
    icon: <Contact />,
  },
  {
    title: 'Familia',
    description: 'Datos de la familia',
    to: rutas.familia.getHref(),
    icon: <Users />,
  },
];

/** "2026-10-05" → "5 oct" (tarjeta "Próximo vencimiento"). */
const diaMes = (fecha: string) =>
  new Intl.DateTimeFormat('es-PE', { day: 'numeric', month: 'short' })
    .format(new Date(`${fecha}T12:00:00`))
    .replace('.', '');

/** El año de notas a mostrar: el más reciente que ya empezó (no la matrícula del año siguiente) o, si no hay, el último. */
const anioDeNotas = (anios: number[], hoy = new Date()) => {
  const ordenados = [...anios].sort((a, b) => b - a);
  return ordenados.find((a) => a <= hoy.getFullYear()) ?? ordenados[0];
};

const ApoderadoInicioRoute = () => {
  const usuario = useUser();
  const hijos = useHijosApoderado();
  const [elegidoId, setElegidoId] = React.useState<string>();
  const estudianteId = elegidoId ?? hijos.data?.[0]?.id;

  const estado = useEstadoMatriculaApoderado(estudianteId);
  const pensiones = useResumenPensiones(estudianteId);
  const hijosNotas = useHijosCalificaciones();
  const anioNotas = anioDeNotas(
    hijosNotas.data
      ?.find((h) => h.estudianteId === estudianteId)
      ?.matriculas.map((m) => m.anio) ?? [],
  );
  const notas = useNotasApoderado(estudianteId, anioNotas);

  const cantidad = hijos.data?.length ?? 0;
  const cargando =
    hijos.isLoading ||
    estado.isLoading ||
    pensiones.cargando ||
    hijosNotas.isLoading ||
    (!!anioNotas && notas.isLoading);
  const { deuda, compromiso, porPagar, proxima } = pensiones;
  const cuotasVencidas = deuda?.cuotasVencidas ?? 0;
  const periodo = estado.data?.periodo;

  return (
    <ContentLayout
      breadcrumbs={['Inicio']}
      title={`Hola, ${usuario.data?.firstName.split(' ')[0] ?? ''}`.trim()}
      subtitle={`Apoderado · ${cantidad} ${cantidad === 1 ? 'estudiante' : 'estudiantes'} a tu cargo`}
    >
      {hijos.data && hijos.data.length > 0 && (
        <StudentSelector
          estudiantes={hijos.data.map((h) => ({
            id: h.id,
            nombre: h.nombre,
            detalle: h.grado,
          }))}
          elegidoId={estudianteId}
          onElegir={setElegidoId}
        />
      )}

      {cargando ? (
        <div
          className="flex min-h-48 items-center justify-center"
          data-testid="inicio-loading"
        >
          <Spinner size="lg" />
        </div>
      ) : (
        <>
          <AvisoCuotasVencidas
            cuotasVencidas={cuotasVencidas}
            saldo={deuda?.saldo ?? 0}
          />

          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {deuda && (
              <StatCard
                icon={<Wallet />}
                value={soles(deuda.saldo)}
                label="Saldo adeudado"
                trend={`${cuotasVencidas} ${
                  cuotasVencidas === 1 ? 'cuota vencida' : 'cuotas vencidas'
                }`}
                trendTone={cuotasVencidas > 0 ? 'error' : 'success'}
              />
            )}
            {compromiso && (
              <>
                <StatCard
                  icon={<CalendarDays />}
                  value={proxima ? diaMes(proxima.fechaVencimiento) : '—'}
                  label="Próximo vencimiento"
                  trend={
                    proxima
                      ? soles(proxima.montoFinal - proxima.montoPagado)
                      : undefined
                  }
                />
              </>
            )}
            {periodo && (
              <StatCard
                icon={<GraduationCap />}
                value={periodo.abierto ? 'Abierto' : 'Cerrado'}
                label={`Periodo de Matrícula ${periodo.anio}`}
                trend={`Hasta ${fechaPeriodo(periodo.cierre)}`}
              />
            )}
          </div>

          <div className="grid items-start gap-4 lg:grid-cols-2 xl:grid-cols-3">
            {compromiso && (
              <CuotasPendientes
                anio={compromiso.anio}
                porPagar={porPagar}
                hrefPensiones={`${rutas.pensiones.getHref()}?estudiante=${estudianteId}`}
              />
            )}
            {notas.data && (
              <CalificacionesDelPeriodo
                notas={notas.data}
                hrefCalificaciones={rutas.calificaciones.getHref()}
              />
            )}
            <ResumenMatricula estado={estado.data} />
          </div>
        </>
      )}

      <ShortcutSection items={ACCESOS} />
    </ContentLayout>
  );
};

export default ApoderadoInicioRoute;
