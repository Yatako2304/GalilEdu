import { Alert } from '@/components/ui/alert';
import { SummaryPanel } from '@/components/ui/summary-panel';
import { Tag } from '@/components/ui/tag';
import { AsistenciaDelDia } from '@/types/api';

import { COLOR_ESTADO, ETIQUETA_ESTADO } from '../lib/asistencia';

/** Estudiantes con la asistencia de hoy marcada. */
export const marcados = (dia: AsistenciaDelDia) =>
  dia.resumen.total - dia.resumen.sinMarcar;

/** Hay que registrar la asistencia: es día escolar, aún no hay registro y se puede editar. */
export const faltaRegistrar = (dia: AsistenciaDelDia) =>
  !dia.registro && !dia.motivoNoEscolar && dia.editable;

// Figma > 00 · Home — Tutor > aviso "Aún no registras la asistencia de hoy".
export const AvisoAsistenciaPendiente = ({ dia }: { dia: AsistenciaDelDia }) =>
  faltaRegistrar(dia) ? (
    <Alert type="warning" title="Aún no registras la asistencia de hoy">
      {marcados(dia)} de {dia.resumen.total} estudiantes marcados. Solo puedes
      corregirla durante el día.
    </Alert>
  ) : null;

type EstudiantesDeLaSeccionProps = {
  dia: AsistenciaDelDia;
  hrefAsistencia: string;
};

const MOSTRADOS = 4;

// Figma > 00 · Home — Tutor > "Estudiantes de tu sección": los primeros cuatro con su marca de hoy.
export const EstudiantesDeLaSeccion = ({
  dia,
  hrefAsistencia,
}: EstudiantesDeLaSeccionProps) => {
  const total = dia.estudiantes.length;
  return (
    <SummaryPanel
      title="Estudiantes de tu sección"
      subtitle={`${dia.seccion.grado} · Sección ${dia.seccion.nombre} · Mostrando ${Math.min(
        MOSTRADOS,
        total,
      )} de ${total}`}
      empty="La sección aún no tiene estudiantes matriculados."
      items={dia.estudiantes.slice(0, MOSTRADOS).map((e) => ({
        id: e.matriculaId,
        title: `${e.nombres} ${e.apellidos}`,
        detail: `Doc. ${e.documento}`,
        tag: e.estado ? (
          <Tag color={COLOR_ESTADO[e.estado]} size="sm">
            {ETIQUETA_ESTADO[e.estado]}
          </Tag>
        ) : (
          <Tag color="neutral" size="sm">
            Sin marcar
          </Tag>
        ),
      }))}
      action={{
        label: faltaRegistrar(dia) ? 'Marcar asistencia' : 'Ver asistencia',
        to: hrefAsistencia,
      }}
    />
  );
};

// Figma > 00 · Home — Tutor > "Asistencia de la sección · Cómo registrarla" (texto fijo del diseño).
export const ComoRegistrarAsistencia = ({
  hrefAsistencia,
}: {
  hrefAsistencia: string;
}) => (
  <SummaryPanel
    title="Asistencia de la sección"
    subtitle="Cómo registrarla"
    items={[
      {
        id: 'marcar',
        title: 'Marca a cada estudiante',
        detail: 'Presente, tardanza o falta',
      },
      {
        id: 'todos',
        title: '¿Casi todos asistieron?',
        detail:
          'Usa "Marcar todos como presentes" y cambia solo las excepciones',
      },
      {
        id: 'reporte',
        title: 'Reporte mensual',
        detail: 'Consulta el resumen del mes desde Asistencia',
      },
    ]}
    action={{ label: 'Ir a asistencia', to: hrefAsistencia }}
  />
);
