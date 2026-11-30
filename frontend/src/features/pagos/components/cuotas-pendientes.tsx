import { Alert } from '@/components/ui/alert';
import { SummaryPanel } from '@/components/ui/summary-panel';
import { Tag } from '@/components/ui/tag';
import { CuotaDetalle } from '@/types/api';

import { fechaDia, soles } from './formato';

const DIA_MS = 24 * 60 * 60 * 1000;

/** Hoy en Lima como «AAAA-MM-DD» (el día del colegio, no el del navegador). */
const hoyEnLima = (ahora = new Date()) =>
  new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Lima',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(ahora);

/** Días de calendario que faltan para el vencimiento. */
const diasPara = (fecha: string) =>
  Math.round(
    (Date.parse(`${fecha}T00:00:00Z`) -
      Date.parse(`${hoyEnLima()}T00:00:00Z`)) /
      DIA_MS,
  );

const saldoDe = (cuota: CuotaDetalle) =>
  cuota.montoFinal + cuota.recargo - cuota.montoPagado;

// Figma > 00 · Home — Apoderado > aviso rojo "Tienes 2 cuotas vencidas".
export const AvisoCuotasVencidas = ({
  cuotasVencidas,
  saldo,
}: {
  cuotasVencidas: number;
  saldo: number;
}) =>
  cuotasVencidas > 0 ? (
    <Alert
      type="error"
      title={`Tienes ${cuotasVencidas} ${
        cuotasVencidas === 1 ? 'cuota vencida' : 'cuotas vencidas'
      }`}
    >
      Saldo pendiente: {soles(saldo)}. Puedes pagarlas en línea desde Pensiones.
    </Alert>
  ) : null;

type CuotasPendientesProps = {
  anio: number;
  porPagar: CuotaDetalle[];
  hrefPensiones: string;
};

// Figma > 00 · Home — Apoderado > "Cuotas pendientes": las tres próximas cuotas por pagar.
export const CuotasPendientes = ({
  anio,
  porPagar,
  hrefPensiones,
}: CuotasPendientesProps) => (
  <SummaryPanel
    title="Cuotas pendientes"
    subtitle={`Cronograma de cuotas ${anio}`}
    empty="No tienes cuotas pendientes."
    items={porPagar.slice(0, 3).map((c) => {
      const dias = diasPara(c.fechaVencimiento);
      return {
        id: c.id,
        title: c.nombre,
        detail: `${c.vencida ? 'Venció' : 'Vence'} el ${fechaDia(c.fechaVencimiento)} · ${soles(saldoDe(c))}`,
        tag: c.vencida ? (
          <Tag color="error" size="sm">
            Vencida
          </Tag>
        ) : (
          <Tag color="warning" size="sm">
            {dias <= 0
              ? 'Vence hoy'
              : `En ${dias} ${dias === 1 ? 'día' : 'días'}`}
          </Tag>
        ),
      };
    })}
    action={
      porPagar.length > 0
        ? { label: 'Pagar cuotas', to: hrefPensiones }
        : { label: 'Ver pensiones', to: hrefPensiones }
    }
  />
);
