import { zodResolver } from '@hookform/resolvers/zod';
import { Search, Users } from 'lucide-react';
import * as React from 'react';
import { useForm } from 'react-hook-form';

import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from '@/components/ui/dialog';
import { Checkbox, Input, Radio, Select } from '@/components/ui/form';
import { IconBadge } from '@/components/ui/icon-badge';
import { useNotifications } from '@/components/ui/notifications';
import { Spinner } from '@/components/ui/spinner';
import { DestinatarioCuota } from '@/types/api';

import {
  useAgregarCuotaMasiva,
  useDestinatariosCuota,
} from '../api/cuotas-extraordinarias';

import {
  CamposCuotaExtraordinaria,
  esquemaCuotaExtraordinaria,
  ValoresCuotaExtraordinaria,
  valoresIniciales,
} from './campos-cuota-extraordinaria';
import { soles } from './formato';

export type Alcance = 'GRADO' | 'SECCION' | 'ALUMNOS';

const ALCANCES: { value: Alcance; label: string; ayuda: string }[] = [
  { value: 'GRADO', label: 'Todo un grado', ayuda: 'Todas sus secciones.' },
  { value: 'SECCION', label: 'Una sección', ayuda: 'Solo los de esa aula.' },
  {
    value: 'ALUMNOS',
    label: 'Alumnos elegidos',
    ayuda: 'Marca uno por uno.',
  },
];

/** Grados y secciones que tienen al menos un alumno con compromiso vigente, en el orden que llegan. */
const opciones = (alumnos: DestinatarioCuota[]) => {
  const grados = new Map<string, string>();
  const secciones = new Map<string, string>();
  for (const a of alumnos) {
    if (a.gradoCodigo && a.grado) grados.set(a.gradoCodigo, a.grado);
    if (a.seccionId) secciones.set(a.seccionId, `${a.grado} ${a.seccion}`);
  }
  return {
    grados: [...grados].map(([value, label]) => ({ value, label })),
    secciones: [...secciones].map(([value, label]) => ({ value, label })),
  };
};

/** Alumnos a los que se cobrará según el alcance elegido. */
export const destinatariosElegidos = (
  alumnos: DestinatarioCuota[],
  alcance: Alcance,
  grado: string,
  seccion: string,
  marcados: Set<string>,
) => {
  if (alcance === 'GRADO')
    return alumnos.filter((a) => a.gradoCodigo === grado);
  if (alcance === 'SECCION')
    return alumnos.filter((a) => a.seccionId === seccion);
  return alumnos.filter((a) => marcados.has(a.estudianteId));
};

const normalizar = (texto: string) =>
  texto.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

/**
 * «Cuota adicional masiva» (P2b, fila 31 del plan de pruebas): la misma cuota extraordinaria para todo un grado, una
 * sección o alumnos elegidos. Solo se cobra a quienes tienen el compromiso de pago vigente del año escolar activo; el
 * backend las agrupa en un lote. Figma solo tiene el botón: el modal sigue el de «Registrar pago».
 */
export const DialogoCuotaMasiva = ({
  abierto,
  onOpenChange,
}: {
  abierto: boolean;
  onOpenChange: (abierto: boolean) => void;
}) => {
  const { addNotification } = useNotifications();
  const destinatarios = useDestinatariosCuota(abierto);
  const alumnos = React.useMemo(
    () => destinatarios.data?.alumnos ?? [],
    [destinatarios.data],
  );
  const { grados, secciones } = React.useMemo(
    () => opciones(alumnos),
    [alumnos],
  );
  const form = useForm<ValoresCuotaExtraordinaria>({
    resolver: zodResolver(esquemaCuotaExtraordinaria),
    defaultValues: valoresIniciales,
  });
  const [alcance, setAlcance] = React.useState<Alcance>('GRADO');
  const [grado, setGrado] = React.useState('');
  const [seccion, setSeccion] = React.useState('');
  const [marcados, setMarcados] = React.useState<Set<string>>(new Set());
  const [busqueda, setBusqueda] = React.useState('');
  const [sinAlumnos, setSinAlumnos] = React.useState(false);

  const elegidos = destinatariosElegidos(
    alumnos,
    alcance,
    grado,
    seccion,
    marcados,
  );
  const monto = Number(form.watch('monto')) || 0;
  const visibles = alumnos.filter((a) =>
    normalizar(`${a.nombre} ${a.numeroDocumento}`).includes(
      normalizar(busqueda.trim()),
    ),
  );

  const cerrar = () => {
    form.reset(valoresIniciales);
    setAlcance('GRADO');
    setGrado('');
    setSeccion('');
    setMarcados(new Set());
    setBusqueda('');
    setSinAlumnos(false);
    onOpenChange(false);
  };

  const agregar = useAgregarCuotaMasiva((lote) => {
    addNotification({
      type: 'success',
      title: 'Cuota adicional registrada',
      message: `Se agregó a ${lote.cuotas} alumno(s) por un total de ${soles(lote.total)}.`,
    });
    cerrar();
  });

  const enviar = form.handleSubmit((valores) => {
    if (!elegidos.length) {
      setSinAlumnos(true);
      return;
    }
    agregar.mutate({
      anio: destinatarios.data?.anio ?? null,
      detalle: valores.detalle,
      monto: Number(valores.monto),
      fechaVencimiento: valores.fechaVencimiento,
      motivo: valores.motivo,
      estudianteIds: elegidos.map((a) => a.estudianteId),
    });
  });

  const alternar = (id: string) => {
    setSinAlumnos(false);
    setMarcados((actual) => {
      const nuevo = new Set(actual);
      if (nuevo.has(id)) nuevo.delete(id);
      else nuevo.add(id);
      return nuevo;
    });
  };

  return (
    <Dialog open={abierto} onOpenChange={(open) => !open && cerrar()}>
      <DialogContent className="flex max-h-[92vh] max-w-screen-sm flex-col gap-0 overflow-hidden rounded-xl border-stroke-tertiary bg-white p-0">
        <form onSubmit={enviar} noValidate className="flex min-h-0 flex-col">
          <div className="space-y-5 overflow-y-auto p-6">
            <div className="space-y-3">
              <IconBadge color="accent" size="lg" shape="square">
                <Users aria-hidden="true" />
              </IconBadge>
              <div className="space-y-1">
                <DialogTitle className="text-h6 font-semibold text-content-primary">
                  Cuota adicional masiva
                </DialogTitle>
                <DialogDescription className="text-body-3 text-content-secondary">
                  Agrega la misma cuota extraordinaria (paseo, excursión u otra
                  actividad) a varios alumnos
                  {destinatarios.data
                    ? ` con compromiso de pago vigente en ${destinatarios.data.anio}`
                    : ''}
                  . No genera recargo por mora.
                </DialogDescription>
              </div>
            </div>

            <CamposCuotaExtraordinaria form={form} />

            <fieldset className="space-y-3">
              <legend className="text-label-1 font-semibold text-content-primary">
                ¿A quién se cobra? *
              </legend>
              <div className="grid gap-3 sm:grid-cols-3">
                {ALCANCES.map((a) => (
                  <Radio
                    key={a.value}
                    name="alcance"
                    label={a.label}
                    helperText={a.ayuda}
                    checked={alcance === a.value}
                    onChange={() => {
                      setAlcance(a.value);
                      setSinAlumnos(false);
                    }}
                  />
                ))}
              </div>

              {destinatarios.isLoading ? (
                <div className="flex h-24 items-center justify-center">
                  <Spinner />
                </div>
              ) : !alumnos.length ? (
                <p className="text-body-3 text-content-tertiary">
                  No hay alumnos con compromiso de pago vigente en el año
                  escolar activo.
                </p>
              ) : alcance === 'GRADO' ? (
                <Select
                  label="Grado *"
                  placeholder="Elige un grado"
                  options={grados}
                  value={grado}
                  onChange={(ev) => {
                    setGrado(ev.target.value);
                    setSinAlumnos(false);
                  }}
                />
              ) : alcance === 'SECCION' ? (
                <Select
                  label="Sección *"
                  placeholder="Elige una sección"
                  options={secciones}
                  value={seccion}
                  onChange={(ev) => {
                    setSeccion(ev.target.value);
                    setSinAlumnos(false);
                  }}
                />
              ) : (
                <div className="space-y-3">
                  <Input
                    aria-label="Buscar alumno"
                    placeholder="Buscar por nombre o DNI"
                    startAdornment={
                      <Search className="size-4" aria-hidden="true" />
                    }
                    value={busqueda}
                    onChange={(ev) => setBusqueda(ev.target.value)}
                  />
                  <ul className="max-h-60 divide-y divide-stroke-tertiary overflow-y-auto rounded-lg border border-stroke-tertiary">
                    {visibles.map((a) => (
                      <li key={a.estudianteId} className="px-4 py-3">
                        <Checkbox
                          label={a.nombre}
                          helperText={
                            a.grado
                              ? `DNI ${a.numeroDocumento} · ${a.grado} ${a.seccion}`
                              : `DNI ${a.numeroDocumento}`
                          }
                          checked={marcados.has(a.estudianteId)}
                          onChange={() => alternar(a.estudianteId)}
                        />
                      </li>
                    ))}
                    {!visibles.length && (
                      <li className="px-4 py-3 text-body-3 text-content-tertiary">
                        Ningún alumno coincide con la búsqueda.
                      </li>
                    )}
                  </ul>
                </div>
              )}
              {sinAlumnos && (
                <p className="text-label-3 text-content-error">
                  Elige al menos un alumno.
                </p>
              )}
            </fieldset>

            <div className="flex items-center justify-between rounded-lg bg-surface-secondary px-4 py-3">
              <p className="text-body-3 text-content-secondary">
                {elegidos.length
                  ? `${elegidos.length} alumno(s)`
                  : 'Ningún alumno elegido'}
              </p>
              <p className="text-h6 font-semibold text-content-primary">
                {soles(monto * elegidos.length)}
              </p>
            </div>
          </div>

          <div className="flex justify-end gap-3 border-t border-stroke-tertiary px-6 py-4">
            <Button
              type="button"
              variant="tertiary"
              onClick={cerrar}
              disabled={agregar.isPending}
            >
              Cancelar
            </Button>
            <Button type="submit" isLoading={agregar.isPending}>
              Agregar cuota
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
};
