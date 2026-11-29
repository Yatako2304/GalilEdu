import { History, Smile } from 'lucide-react';
import * as React from 'react';

import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input, Select, Textarea } from '@/components/ui/form';
import { useNotifications } from '@/components/ui/notifications';
import { Spinner } from '@/components/ui/spinner';
import { SIGNIFICADO_NIVEL } from '@/components/ui/tag';
import { FilaConducta, ModificacionConducta, NivelLogro } from '@/types/api';

import { useHistorialConducta, useModificarConducta } from '../api/conducta';

import { MOTIVO_MINIMO } from './dialogo-modificar-calificacion';

const NIVELES: NivelLogro[] = ['AD', 'A', 'B', 'C'];

const texto = (nivel: NivelLogro | null) =>
  nivel ? `${nivel} · ${SIGNIFICADO_NIVEL[nivel]}` : 'Sin nota';

const fechaHora = (iso: string) =>
  new Date(iso).toLocaleString('es-PE', {
    dateStyle: 'short',
    timeStyle: 'short',
  });

export const nombreEstudiante = (fila: FilaConducta) =>
  `${fila.nombres} ${fila.apellidos}`;

type Props = {
  seccionId: string;
  periodoId: string;
  periodo: string;
  fila: FilaConducta;
  /** El periodo está dentro del plazo de registro (fecha límite de notas). */
  enPlazo: boolean;
  onCerrar: () => void;
};

/**
 * HU-70 · Cambiar la nota de conducta de un estudiante, o registrarla después de la fecha límite. No hay frame en
 * Figma: sigue el modal de «Modificar calificación» (HU-60). El motivo es obligatorio salvo al registrar por primera vez
 * dentro del plazo, y cada cambio queda en el historial.
 */
export const DialogoModificarConducta = ({
  seccionId,
  periodoId,
  periodo,
  fila,
  enPlazo,
  onCerrar,
}: Props) => {
  const registrada = fila.nivel !== null;
  const pideMotivo = registrada || !enPlazo;
  const [nivel, setNivel] = React.useState('');
  const [motivo, setMotivo] = React.useState('');
  const [error, setError] = React.useState<string>();
  const modificar = useModificarConducta(seccionId, periodoId);
  const historial = useHistorialConducta(
    seccionId,
    periodoId,
    fila.matriculaId,
  );
  const { addNotification } = useNotifications();
  const nombre = nombreEstudiante(fila);

  const guardar = async (evento: React.FormEvent) => {
    evento.preventDefault();
    if (!nivel) {
      setError('Elige el nivel de conducta.');
      return;
    }
    if (nivel === fila.nivel) {
      setError('La nueva nota es igual a la actual.');
      return;
    }
    if (pideMotivo && motivo.trim().length < MOTIVO_MINIMO) {
      setError(
        `Explica el motivo (al menos ${MOTIVO_MINIMO} caracteres): queda en el historial.`,
      );
      return;
    }
    setError(undefined);
    try {
      await modificar.mutateAsync({
        matriculaId: fila.matriculaId,
        nivel: nivel as NivelLogro,
        motivo: motivo.trim() || undefined,
      });
      addNotification({
        type: 'success',
        title: registrada ? 'Conducta modificada' : 'Conducta registrada',
        message: `${nombre} · ${periodo}`,
      });
      onCerrar();
    } catch {
      // El cliente HTTP muestra el mensaje específico del backend.
    }
  };

  return (
    <Dialog open onOpenChange={(abierto) => !abierto && onCerrar()}>
      <DialogContent className="flex max-h-[92vh] max-w-screen-sm flex-col gap-0 overflow-hidden rounded-xl border-stroke-tertiary bg-white p-0">
        <form
          noValidate
          onSubmit={guardar}
          className="flex min-h-0 flex-1 flex-col"
        >
          <div className="flex-1 space-y-5 overflow-y-auto p-6">
            <div>
              <DialogDescription className="mb-2 flex items-center gap-2 text-body-4 text-content-quartiary">
                <Smile className="size-4 text-icon-accent-primary" />
                Conducta · {periodo}
              </DialogDescription>
              <DialogTitle className="text-h6 font-semibold text-content-primary">
                {registrada ? 'Modificar conducta' : 'Registrar conducta'}
              </DialogTitle>
              <p className="mt-1 text-body-4 text-content-tertiary">{nombre}</p>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <Input
                label="Nota actual"
                value={texto(fila.nivel)}
                readOnly
                disabled
              />
              <Select
                label="Nuevo nivel *"
                value={nivel}
                placeholder="Selecciona"
                options={NIVELES.map((n) => ({ label: texto(n), value: n }))}
                onChange={(e) => setNivel(e.target.value)}
              />
            </div>
            <Textarea
              label={pideMotivo ? 'Motivo *' : 'Motivo (opcional)'}
              value={motivo}
              maxLength={500}
              showCount
              hint={
                pideMotivo
                  ? 'Queda registrado en el historial de la conducta.'
                  : 'Dentro del plazo, registrar una nota nueva no pide motivo.'
              }
              onChange={(e) => setMotivo(e.target.value)}
            />

            {error && (
              <p role="alert" className="text-body-4 text-content-error">
                {error}
              </p>
            )}

            <section aria-label="Historial de cambios" className="space-y-2">
              <h3 className="flex items-center gap-2 text-label-2 font-medium text-content-secondary">
                <History className="size-4 text-icon-accent-primary" />
                Historial de cambios
              </h3>
              <Historial
                cargando={historial.isLoading}
                cambios={historial.data ?? []}
              />
            </section>
          </div>
          <div className="flex justify-end gap-3 border-t border-stroke-tertiary px-6 py-4">
            <Button type="button" variant="primary-light" onClick={onCerrar}>
              Cancelar
            </Button>
            <Button
              type="submit"
              isLoading={modificar.isPending}
              disabled={modificar.isPending}
            >
              {registrada ? 'Guardar modificación' : 'Registrar'}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
};

const Historial = ({
  cargando,
  cambios,
}: {
  cargando: boolean;
  cambios: ModificacionConducta[];
}) => {
  if (cargando) return <Spinner size="sm" />;
  if (!cambios.length) {
    return (
      <p className="text-body-4 text-content-quartiary">
        Esta nota no tiene cambios registrados.
      </p>
    );
  }
  return (
    <ol className="divide-y divide-stroke-tertiary rounded-lg border border-stroke-tertiary">
      {cambios.map((cambio) => (
        <li
          key={`${cambio.modificadoEn}-${cambio.motivo}`}
          className="space-y-1 px-4 py-3"
        >
          <p className="text-label-2 font-medium text-content-primary">
            {cambio.nivelAnterior
              ? `${cambio.nivelAnterior} → ${cambio.nivelNuevo}`
              : `${cambio.nivelNuevo} (registrada fuera de plazo)`}
          </p>
          <p className="text-body-4 text-content-secondary">{cambio.motivo}</p>
          <p className="text-caption-1 text-content-quartiary">
            {cambio.modificadoPor} · {fechaHora(cambio.modificadoEn)}
          </p>
        </li>
      ))}
    </ol>
  );
};
