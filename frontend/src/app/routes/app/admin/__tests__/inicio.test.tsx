import { HttpResponse, http } from 'msw';

import { env } from '@/config/env';
import { ROLES } from '@/config/roles';
import { server } from '@/testing/mocks/server';
import { createUser, renderApp, screen, within } from '@/testing/test-utils';

import AdminInicioRoute from '../inicio';

// Figma > Administrador > "00 · Home — Administrador" (1044:5400)

const API = env.API_URL;

beforeEach(() => {
  server.use(
    http.get(`${API}/usuarios/resumen`, () =>
      HttpResponse.json({
        total: 6,
        activos: 5,
        inactivos: 1,
        ultimoAcceso: { nombre: 'Selene', fecha: '2026-06-05T10:00:00Z' },
        porRol: [
          {
            rol: ROLES.DOCENTE,
            nombre: 'Docente',
            cantidad: 2,
            usuarios: ['María Fernández', 'Valeria Acevedo'],
          },
        ],
        cuentasInactivas: [
          {
            id: 'u9',
            nombre: 'Leonardo Montoya',
            correo: 'leo@galiledu.edu.pe',
            roles: [ROLES.ADMINISTRADOR],
          },
        ],
      }),
    ),
  );
});

test('muestra los indicadores, los usuarios por rol y las cuentas inactivas', async () => {
  await renderApp(<AdminInicioRoute />, {
    user: await createUser({
      firstName: 'Selene',
      roles: [ROLES.ADMINISTRADOR],
    }),
  });

  expect(await screen.findByText('Usuarios registrados')).toBeInTheDocument();
  expect(screen.getByText('5 activos')).toBeInTheDocument();

  const porRol = screen.getByRole('region', { name: 'Usuarios por rol' });
  expect(
    within(porRol).getByText('María Fernández, Valeria Acevedo'),
  ).toBeInTheDocument();

  const inactivas = screen.getByRole('region', { name: 'Cuentas inactivas' });
  expect(within(inactivas).getByText('Leonardo Montoya')).toBeInTheDocument();
  expect(
    within(inactivas).getByRole('link', { name: 'Revisar cuentas' }),
  ).toHaveAttribute('href', '/app/admin/usuarios?estado=INACTIVO');

  const accesos = screen.getByRole('region', { name: 'Accesos rápidos' });
  expect(within(accesos).getAllByRole('link')).toHaveLength(2);
});
