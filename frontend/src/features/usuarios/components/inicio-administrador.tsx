import { CalendarDays, UserPlus, UserRoundCog, Users } from 'lucide-react';

import { ShortcutSection } from '@/components/ui/shortcut-card';
import { Spinner } from '@/components/ui/spinner';
import { StatCard } from '@/components/ui/stat-card';
import { SummaryPanel } from '@/components/ui/summary-panel';
import { Tag } from '@/components/ui/tag';
import { formatDay } from '@/utils/format';

import { useResumenUsuarios } from '../api/get-usuario';

import { NOMBRE_ROL } from './rol-tag';

type InicioAdministradorProps = {
  hrefUsuarios: string;
  hrefNuevoUsuario: string;
  hrefInactivos: string;
};

// Figma > Administrador > "00 · Home — Administrador"
export const InicioAdministrador = ({
  hrefUsuarios,
  hrefNuevoUsuario,
  hrefInactivos,
}: InicioAdministradorProps) => {
  const resumen = useResumenUsuarios();

  if (resumen.isLoading) {
    return (
      <div className="flex h-60 items-center justify-center">
        <Spinner />
      </div>
    );
  }
  const r = resumen.data;
  if (!r) return null;

  return (
    <>
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <StatCard
          icon={<Users />}
          value={r.total}
          label="Usuarios registrados"
          trend={`${r.activos} activos`}
        />
        <StatCard
          icon={<UserRoundCog />}
          value={r.inactivos}
          label={r.inactivos === 1 ? 'Usuario inactivo' : 'Usuarios inactivos'}
          trend={r.cuentasInactivas[0]?.nombre}
        />
        <StatCard
          icon={<CalendarDays />}
          value={r.ultimoAcceso ? formatDay(r.ultimoAcceso.fecha) : '—'}
          label="Último acceso registrado"
        />
      </div>

      <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-2">
        <SummaryPanel
          title="Usuarios por rol"
          subtitle="Distribución actual de cuentas"
          items={r.porRol.map((g) => ({
            id: g.rol,
            title: NOMBRE_ROL[g.rol],
            detail: (
              <span className="block truncate">{g.usuarios.join(', ')}</span>
            ),
            tag: (
              <Tag color="info" size="sm" className="rounded-full">
                {g.cantidad}
              </Tag>
            ),
          }))}
          action={{ label: 'Ver usuarios', to: hrefUsuarios }}
        />
        <SummaryPanel
          title="Cuentas inactivas"
          subtitle="No pueden iniciar sesión hasta que las reactives"
          empty="No hay cuentas inactivas."
          items={r.cuentasInactivas.slice(0, 4).map((u) => ({
            id: u.id,
            title: u.nombre,
            detail: `${u.correo} · ${u.roles.map((rol) => NOMBRE_ROL[rol]).join(', ')}`,
            tag: (
              <Tag color="neutral" size="sm" className="rounded-full">
                Inactivo
              </Tag>
            ),
          }))}
          action={{ label: 'Revisar cuentas', to: hrefInactivos }}
        />
      </div>

      <ShortcutSection
        items={[
          {
            to: hrefUsuarios,
            icon: <Users />,
            title: 'Usuarios',
            description: 'Consulta, edita y activa o desactiva cuentas',
          },
          {
            to: hrefNuevoUsuario,
            icon: <UserPlus />,
            title: 'Nuevo usuario',
            description: 'Crea una cuenta y asigna su rol',
          },
        ]}
      />
    </>
  );
};
