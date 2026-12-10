import * as React from 'react';

import { ContentLayout } from '@/components/layouts';
import { Alert } from '@/components/ui/alert';
import { Card } from '@/components/ui/card';
import { Select } from '@/components/ui/form';
import { Spinner } from '@/components/ui/spinner';

import { useSeccionesConducta } from '../api/conducta';

import { DetalleSeccion } from './detalle-seccion';

const TITULO = 'Calificaciones';

/**
 * HU-70 · Notas de la sección a cargo del tutor o cotutor: la nota oficial de cada competencia de cada estudiante, por
 * periodo o en todo el año, sus ítems y su libreta. Solo lectura: las notas las registra el docente de cada curso. Es
 * el mismo detalle de sección que ve el Coordinador; el frame `476:12624` de Figma aún no se revisó.
 */
export const CalificacionesTutor = () => {
  const secciones = useSeccionesConducta();
  const [seccionId, setSeccionId] = React.useState<string>();
  const seccion =
    secciones.data?.find((s) => s.id === seccionId) ?? secciones.data?.[0];

  if (secciones.isLoading) {
    return (
      <ContentLayout title={TITULO} breadcrumbs={[TITULO]}>
        <div className="flex h-48 items-center justify-center">
          <Spinner size="lg" />
        </div>
      </ContentLayout>
    );
  }
  if (!seccion) {
    return (
      <ContentLayout title={TITULO} breadcrumbs={[TITULO]}>
        <Alert type="default" title="No tienes una sección a cargo.">
          Aquí verás las notas de los estudiantes de la sección que tutoras en
          el año escolar activo.
        </Alert>
      </ContentLayout>
    );
  }
  return (
    <ContentLayout
      title={TITULO}
      breadcrumbs={[TITULO]}
      subtitle={`${seccion.grado} · Sección ${seccion.nombre} · Año escolar ${seccion.anio}`}
    >
      <div className="flex flex-col gap-5">
        {secciones.data && secciones.data.length > 1 && (
          <Card className="p-4">
            <Select
              label="Sección"
              value={seccion.id}
              options={secciones.data.map((s) => ({
                value: s.id,
                label: `${s.grado} ${s.nombre}${s.cargo === 'COTUTOR' ? ' (cotutor)' : ''}`,
              }))}
              onChange={(e) => setSeccionId(e.target.value)}
              wrapperClassName="w-64"
            />
          </Card>
        )}
        <DetalleSeccion
          key={seccion.id}
          seccionId={seccion.id}
          lector="tutor"
          periodos={seccion.periodos.map((p) => ({
            id: p.id,
            nombre: p.nombre,
            empezo: p.modificable,
          }))}
        />
      </div>
    </ContentLayout>
  );
};
