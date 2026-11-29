import { UseFormReturn } from 'react-hook-form';
import { z } from 'zod';

import { Input, Textarea } from '@/components/ui/form';

/** Hoy en la zona del navegador, como "2026-11-27". */
export const hoy = () => new Date().toLocaleDateString('en-CA');

/** Campos comunes de la cuota extraordinaria; las mismas reglas que valida el backend. */
export const esquemaCuotaExtraordinaria = z.object({
  detalle: z
    .string()
    .trim()
    .min(1, 'Ingresa el detalle de la cuota.')
    .max(80, 'El detalle tiene como máximo 80 caracteres.'),
  monto: z
    .string()
    .trim()
    .min(1, 'Ingresa el monto.')
    .regex(
      /^\d{1,8}(\.\d{1,2})?$/,
      'Ingresa un monto válido, con hasta dos decimales.',
    )
    .refine((valor) => Number(valor) > 0, 'El monto debe ser mayor que cero.'),
  fechaVencimiento: z
    .string()
    .min(1, 'Ingresa la fecha de vencimiento.')
    .refine(
      (valor) => valor >= hoy(),
      'La fecha de vencimiento no puede ser anterior a hoy.',
    ),
  motivo: z
    .string()
    .trim()
    .min(1, 'Ingresa el motivo de la cuota.')
    .max(500, 'El motivo tiene como máximo 500 caracteres.'),
});

export type ValoresCuotaExtraordinaria = z.infer<
  typeof esquemaCuotaExtraordinaria
>;

export const valoresIniciales: ValoresCuotaExtraordinaria = {
  detalle: '',
  monto: '',
  fechaVencimiento: '',
  motivo: '',
};

/** Detalle, monto, vencimiento y motivo: «Cuota especial» (P8) y «Cuota adicional masiva» (P2b). */
export const CamposCuotaExtraordinaria = <
  T extends ValoresCuotaExtraordinaria,
>({
  form,
}: {
  form: UseFormReturn<T>;
}) => {
  // Los dos formularios extienden ValoresCuotaExtraordinaria: se trabaja con esos campos.
  const f = form as unknown as UseFormReturn<ValoresCuotaExtraordinaria>;
  const errores = f.formState.errors;
  return (
    <>
      <Input
        label="Detalle *"
        placeholder="Ej.: Paseo a Paracas"
        maxLength={80}
        registration={f.register('detalle')}
        error={errores.detalle}
      />
      <div className="grid gap-4 sm:grid-cols-2">
        <Input
          type="number"
          inputMode="decimal"
          step="0.01"
          min={0}
          label="Monto *"
          startAdornment="S/"
          registration={f.register('monto')}
          error={errores.monto}
        />
        <Input
          type="date"
          label="Fecha de vencimiento *"
          min={hoy()}
          registration={f.register('fechaVencimiento')}
          error={errores.fechaVencimiento}
        />
      </div>
      <Textarea
        label="Motivo *"
        placeholder="Ej.: Excursión de fin de bimestre aprobada por la dirección"
        maxLength={500}
        showCount
        registration={f.register('motivo')}
        error={errores.motivo}
      />
    </>
  );
};
