import { Plus, Settings } from 'lucide-react';
import * as React from 'react';
import { Link } from 'react-router';

import { ContentLayout } from '@/components/layouts';
import { Button } from '@/components/ui/button';
import { paths } from '@/config/paths';
import { DialogoRetiroAlumno } from '@/features/matricula/components/dialogo-retiro-alumno';
import { DialogoCuotaMasiva } from '@/features/pagos/components/dialogo-cuota-masiva';
import { EstadoCuenta } from '@/features/pagos/components/estado-cuenta';
import { AlumnoEstadoCuenta } from '@/types/api';

// Figma > Personal Administrativo > "P2 · Estado de cuenta — Todos los alumnos" (HU-37)
const AdministrativoPensionesRoute = () => {
  const [retiro, setRetiro] = React.useState<AlumnoEstadoCuenta | null>(null);
  const [cuotaMasiva, setCuotaMasiva] = React.useState(false);
  return (
    <ContentLayout
      title="Estado de cuenta"
      breadcrumbs={['Pensiones', 'Estado de cuenta']}
      subtitle="Consulta los compromisos de pago de los alumnos, su historial por año escolar y las cuotas vencidas."
      actions={
        <>
          <Button asChild variant="tertiary">
            <Link to={paths.app.administrativo.tarifario.getHref()}>
              <Settings className="size-4" aria-hidden="true" />
              Configuración
            </Link>
          </Button>
          <Button
            variant="primary"
            icon={<Plus className="size-4" />}
            onClick={() => setCuotaMasiva(true)}
          >
            Cuota adicional masiva
          </Button>
        </>
      }
    >
      <EstadoCuenta onRegistrarRetiro={setRetiro} />
      <DialogoCuotaMasiva abierto={cuotaMasiva} onOpenChange={setCuotaMasiva} />
      {retiro && (
        <DialogoRetiroAlumno
          abierto
          onOpenChange={(abierto) => !abierto && setRetiro(null)}
          estudianteId={retiro.estudianteId}
          estudiante={retiro.nombre}
        />
      )}
    </ContentLayout>
  );
};

export default AdministrativoPensionesRoute;
