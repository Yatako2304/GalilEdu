import { Pencil, Plus } from 'lucide-react';
import * as React from 'react';

import { ContentLayout } from '@/components/layouts';
import { Alert } from '@/components/ui/alert';
import { Avatar } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Select } from '@/components/ui/form';
import { useNotifications } from '@/components/ui/notifications';
import { ProgressBar } from '@/components/ui/progress-bar';
import {
  OpcionSegmentada,
  SegmentedControl,
} from '@/components/ui/segmented-control';
import { Spinner } from '@/components/ui/spinner';
import {
  TableBody,
  TableCell,
  TableElement,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Tabs } from '@/components/ui/tabs';
import { NotaNivel, SIGNIFICADO_NIVEL, Tag } from '@/components/ui/tag';
import {
  ConductaDelPeriodo,
  FilaConducta,
  NivelLogro,
  PeriodoConducta,
  SeccionConducta,
} from '@/types/api';

import {
  useConductaPeriodo,
  useRegistrarConducta,
  useSeccionesConducta,
} from '../api/conducta';

import {
  DialogoModificarConducta,
  nombreEstudiante,
} from './dialogo-modificar-conducta';

/** AD y A en verde, B en ámbar y C en rojo, como el nivel de logro de las competencias. */
const OPCIONES: OpcionSegmentada<NivelLogro>[] = [
  { value: 'AD', label: 'AD', color: 'success' },
  { value: 'A', label: 'A', color: 'success' },
  { value: 'B', label: 'B', color: 'warning' },
  { value: 'C', label: 'C', color: 'error' },
];

const TITULO = 'Conducta de la sección';

const fecha = (iso: string) => {
  const [anio, mes, dia] = iso.split('-');
  return `${dia}/${mes}/${anio}`;
};

/** El periodo en curso; si no hay, el último que ya empezó; si ninguno empezó, el primero. */
const periodoInicial = (periodos: PeriodoConducta[]) =>
  periodos.find((p) => p.estado === 'EN_CURSO') ??
  [...periodos].reverse().find((p) => p.modificable) ??
  periodos[0];

/**
 * HU-70 · El tutor o cotutor pone a cada estudiante de su sección una nota de conducta por periodo, con un nivel AD, A,
 * B o C. No hay frame en Figma: sigue la pantalla de asistencia (AS-01) y el registro de calificaciones (HU-59, HU-60).
 */
export const ConductaSeccion = () => {
  const secciones = useSeccionesConducta();
  const [seccionId, setSeccionId] = React.useState<string>();
  const seccion =
    secciones.data?.find((s) => s.id === seccionId) ?? secciones.data?.[0];

  if (secciones.isLoading) {
    return (
      <ContentLayout title={TITULO} breadcrumbs={['Conducta']}>
        <div className="flex h-48 items-center justify-center">
          <Spinner size="lg" />
        </div>
      </ContentLayout>
    );
  }
  if (!seccion) {
    return (
      <ContentLayout title={TITULO} breadcrumbs={['Conducta']}>
        <Alert type="default" title="No tienes una sección a cargo.">
          La conducta la registra el tutor o cotutor de una sección del año
          escolar activo.
        </Alert>
      </ContentLayout>
    );
  }
  return (
    <PantallaConducta
      key={seccion.id}
      secciones={secciones.data ?? []}
      seccion={seccion}
      onCambiarSeccion={setSeccionId}
    />
  );
};

const PantallaConducta = ({
  secciones,
  seccion,
  onCambiarSeccion,
}: {
  secciones: SeccionConducta[];
  seccion: SeccionConducta;
  onCambiarSeccion: (id: string) => void;
}) => {
  const [periodoId, setPeriodoId] = React.useState(
    () => periodoInicial(seccion.periodos)?.id,
  );
  const conducta = useConductaPeriodo(seccion.id, periodoId);

  return (
    <ContentLayout
      title={TITULO}
      breadcrumbs={['Conducta']}
      subtitle={`${seccion.grado} · Sección ${seccion.nombre} · Año escolar ${seccion.anio}`}
    >
      <div className="flex flex-col gap-5">
        <Card className="flex flex-wrap items-center justify-between gap-4 p-4">
          <Tabs
            variant="pill"
            size="md"
            aria-label="Periodo"
            items={seccion.periodos.map((p) => ({
              value: p.id,
              label: p.nombre,
              disabled: !p.modificable,
              title: p.modificable ? undefined : 'El periodo aún no empieza',
            }))}
            value={periodoId ?? ''}
            onValueChange={setPeriodoId}
          />
          {secciones.length > 1 && (
            <Select
              label="Sección"
              value={seccion.id}
              options={secciones.map((s) => ({
                value: s.id,
                label: `${s.grado} ${s.nombre}${s.cargo === 'COTUTOR' ? ' (cotutor)' : ''}`,
              }))}
              onChange={(e) => onCambiarSeccion(e.target.value)}
              wrapperClassName="w-64"
            />
          )}
        </Card>

        {conducta.isLoading || !conducta.data ? (
          <div className="flex h-48 items-center justify-center">
            <Spinner size="lg" />
          </div>
        ) : (
          <ConductaDelPeriodoVista
            key={conducta.data.periodo.id}
            seccionId={seccion.id}
            conducta={conducta.data}
          />
        )}
      </div>
    </ContentLayout>
  );
};

const ConductaDelPeriodoVista = ({
  seccionId,
  conducta,
}: {
  seccionId: string;
  conducta: ConductaDelPeriodo;
}) => {
  const { periodo, estudiantes } = conducta;
  const { addNotification } = useNotifications();
  const registrar = useRegistrarConducta(seccionId, periodo.id);
  const [borrador, setBorrador] = React.useState<Record<string, NivelLogro>>(
    {},
  );
  const [modificando, setModificando] = React.useState<FilaConducta | null>(
    null,
  );
  const elegidas = estudiantes.filter(
    (f) => f.nivel === null && borrador[f.matriculaId],
  );
  const faltan = conducta.total - conducta.registrados;

  const guardar = () =>
    registrar.mutate(
      elegidas.map((f) => ({
        matriculaId: f.matriculaId,
        nivel: borrador[f.matriculaId],
      })),
      {
        onSuccess: (nueva) => {
          addNotification({
            type: 'success',
            title: 'Conducta registrada',
            message:
              elegidas.length === 1
                ? `Se guardó la nota de 1 estudiante del ${nueva.periodo.nombre}.`
                : `Se guardaron las notas de ${elegidas.length} estudiantes del ${nueva.periodo.nombre}.`,
          });
          setBorrador({});
        },
      },
    );

  return (
    <>
      <AvisoDelPeriodo periodo={periodo} faltan={faltan} />

      <Card className="flex flex-col gap-2 px-5 py-4">
        <span className="text-caption-1 text-content-tertiary">
          {conducta.registrados} de {conducta.total} estudiantes con nota de
          conducta en el {periodo.nombre}
        </span>
        <ProgressBar
          value={
            conducta.total ? (conducta.registrados / conducta.total) * 100 : 0
          }
          label="Estudiantes con nota de conducta"
          showLabel={false}
        />
      </Card>

      <Card className="overflow-hidden p-0">
        {estudiantes.length === 0 ? (
          <p className="py-10 text-center text-body-3 text-content-tertiary">
            La sección aún no tiene estudiantes matriculados.
          </p>
        ) : (
          <>
            <TableElement>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-16">N.°</TableHead>
                  <TableHead>Estudiante</TableHead>
                  <TableHead>Conducta</TableHead>
                  <TableHead className="w-40">Acciones</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {estudiantes.map((fila, indice) => (
                  <FilaEstudiante
                    key={fila.matriculaId}
                    numero={indice + 1}
                    fila={fila}
                    periodo={periodo}
                    elegido={borrador[fila.matriculaId] ?? null}
                    onElegir={(nivel) =>
                      setBorrador((actual) => ({
                        ...actual,
                        [fila.matriculaId]: nivel,
                      }))
                    }
                    onModificar={() => setModificando(fila)}
                  />
                ))}
              </TableBody>
            </TableElement>
            {periodo.abierto && faltan > 0 && (
              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-stroke-tertiary bg-surface-secondary px-5 py-4">
                <span className="text-caption-1 text-content-tertiary">
                  {elegidas.length === 0
                    ? 'Elige la conducta de cada estudiante y guarda. Puedes completar el resto después.'
                    : elegidas.length === 1
                      ? '1 nota sin guardar'
                      : `${elegidas.length} notas sin guardar`}
                </span>
                <div className="flex flex-wrap gap-3">
                  <Button
                    variant="tertiary"
                    onClick={() => setBorrador({})}
                    disabled={elegidas.length === 0}
                  >
                    Descartar
                  </Button>
                  <Button
                    variant="primary"
                    onClick={guardar}
                    isLoading={registrar.isPending}
                    disabled={elegidas.length === 0 || registrar.isPending}
                  >
                    Guardar conducta
                  </Button>
                </div>
              </div>
            )}
          </>
        )}
      </Card>

      {modificando && (
        <DialogoModificarConducta
          seccionId={seccionId}
          periodoId={periodo.id}
          periodo={periodo.nombre}
          fila={modificando}
          enPlazo={periodo.abierto}
          onCerrar={() => setModificando(null)}
        />
      )}
    </>
  );
};

const AvisoDelPeriodo = ({
  periodo,
  faltan,
}: {
  periodo: PeriodoConducta;
  faltan: number;
}) => {
  if (periodo.abierto) {
    return (
      <Alert
        type="info"
        title={`Registra la conducta hasta el ${fecha(periodo.fechaLimiteNotas)}.`}
      >
        Califica a cada estudiante con AD (logro destacado), A (logro esperado),
        B (en proceso) o C (en inicio). Una nota guardada se cambia con
        «Modificar» e indicando el motivo.
      </Alert>
    );
  }
  if (periodo.modificable) {
    return (
      <Alert
        type="warning"
        title={`La fecha límite de notas del ${periodo.nombre} fue el ${fecha(periodo.fechaLimiteNotas)}.`}
      >
        {faltan > 0
          ? 'Para registrar una nota que falta o cambiar una guardada, usa la acción de la fila e indica el motivo.'
          : 'Para cambiar una nota, usa «Modificar» e indica el motivo.'}
      </Alert>
    );
  }
  return null;
};

const FilaEstudiante = ({
  numero,
  fila,
  periodo,
  elegido,
  onElegir,
  onModificar,
}: {
  numero: number;
  fila: FilaConducta;
  periodo: PeriodoConducta;
  elegido: NivelLogro | null;
  onElegir: (nivel: NivelLogro) => void;
  onModificar: () => void;
}) => {
  const nombre = nombreEstudiante(fila);
  const porRegistrar = fila.nivel === null;
  return (
    <TableRow className={elegido ? 'bg-surface-accent-light' : undefined}>
      <TableCell className="text-content-tertiary">{numero}</TableCell>
      <TableCell>
        <div className="flex items-center gap-3">
          <Avatar name={nombre} size="sm" />
          <div className="flex flex-col">
            <span className="flex flex-wrap items-center gap-2 text-body-3 text-content-primary">
              {nombre}
              {fila.modificaciones > 0 && (
                <Tag size="sm" color="info">
                  Modificado
                </Tag>
              )}
            </span>
            <span className="text-caption-1 text-content-quartiary">
              Cód. {fila.documento}
            </span>
          </div>
        </div>
      </TableCell>
      <TableCell>
        {porRegistrar && periodo.abierto ? (
          <SegmentedControl
            label={`Conducta de ${nombre}`}
            options={OPCIONES}
            size="sm"
            value={elegido}
            onChange={onElegir}
          />
        ) : fila.nivel ? (
          <span className="inline-flex items-center gap-2 text-body-3 text-content-secondary">
            <NotaNivel nivel={fila.nivel} size="sm" />
            {SIGNIFICADO_NIVEL[fila.nivel]}
          </span>
        ) : (
          <span className="text-body-3 text-content-quartiary">
            Por registrar
          </span>
        )}
      </TableCell>
      <TableCell>
        {periodo.modificable && !(porRegistrar && periodo.abierto) && (
          <Button
            variant="tertiary"
            size="sm"
            icon={
              porRegistrar ? (
                <Plus className="size-4" aria-hidden="true" />
              ) : (
                <Pencil className="size-4" aria-hidden="true" />
              )
            }
            aria-label={`${porRegistrar ? 'Registrar' : 'Modificar'} la conducta de ${nombre}`}
            onClick={onModificar}
          >
            {porRegistrar ? 'Registrar' : 'Modificar'}
          </Button>
        )}
      </TableCell>
    </TableRow>
  );
};
