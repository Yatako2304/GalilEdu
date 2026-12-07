import { HttpResponse, http } from 'msw';

import { env } from '@/config/env';
import { ROLES } from '@/config/roles';
import { server } from '@/testing/mocks/server';
import {
  createUser,
  renderApp,
  screen,
  userEvent,
  waitFor,
  within,
} from '@/testing/test-utils';
import { FormularioPeriodoMatricula } from '@/types/api';

import AdministrativoPeriodoMatriculaRoute from '../periodo-matricula';
import AdministrativoPeriodoMatriculaEditarRoute from '../periodo-matricula-editar';

// /app/administrativo/matricula/periodos/:periodoId (ver) y .../editar (HU-23, pantalla 13)

const API = `${env.API_URL}/configuracion/periodos-matricula`;
const RUTA = '/app/administrativo/matricula/periodos/:periodoId';

const periodo = (
  extras: Partial<FormularioPeriodoMatricula> = {},
): FormularioPeriodoMatricula => ({
  id: 'periodo-2027',
  anioEscolarId: 'anio-2027',
  anio: 2027,
  titulo: 'Matrícula 2027',
  estado: 'PROGRAMADO',
  editable: true,
  eliminable: true,
  fechaInicio: '2026-12-01',
  horaInicio: '10:00:00',
  fechaCierre: '2027-02-15',
  horaCierre: '10:00:00',
  diasDelPeriodo: 76,
  montoMatricula: 450,
  tarifarioConfirmado: true,
  vacantesTotales: 0,
  matriculasRegistradas: 0,
  cantidadSecciones: 0,
  resumenSecciones: '',
  bloquearPorMorosidad: true,
  permitirExtemporanea: true,
  secciones: [],
  documentos: [],
  ...extras,
});

const servir = (datos: FormularioPeriodoMatricula) =>
  server.use(http.get(`${API}/periodo-2027`, () => HttpResponse.json(datos)));

const mostrar = async (Ruta: () => React.JSX.Element, sufijo = '') =>
  renderApp(<Ruta />, {
    user: await createUser({ roles: [ROLES.PERSONAL_ADMINISTRATIVO] }),
    path: `${RUTA}${sufijo}`,
    url: `/app/administrativo/matricula/periodos/periodo-2027${sufijo}`,
  });

test('ver: el título es el nombre del periodo, con el subtítulo de Figma y su camino de vuelta', async () => {
  servir(periodo());
  await mostrar(AdministrativoPeriodoMatriculaRoute);

  expect(
    await screen.findByRole('heading', { name: 'Matrícula 2027' }),
  ).toBeInTheDocument();
  expect(
    screen.getByText(
      'El periodo y los requisitos de la matrícula del año académico. Los apoderados pueden matricular a sus hijos.',
    ),
  ).toBeInTheDocument();
  const ruta = within(screen.getByRole('navigation', { name: 'Ruta' }));
  expect(
    ruta.getByRole('link', { name: 'Periodos de matrícula' }),
  ).toHaveAttribute('href', '/app/administrativo/matricula');
  expect(ruta.getByText('Matrícula 2027')).toHaveAttribute(
    'aria-current',
    'page',
  );
  expect(
    await screen.findByRole('link', {
      name: 'Volver a los periodos de matrícula',
    }),
  ).toBeInTheDocument();
});

test('editar: el título lleva el nombre del periodo y la miga vuelve a "Ver"', async () => {
  servir(periodo());
  await mostrar(AdministrativoPeriodoMatriculaEditarRoute, '/editar');

  expect(
    await screen.findByRole('heading', { name: 'Editar Matrícula 2027' }),
  ).toBeInTheDocument();
  const ruta = within(screen.getByRole('navigation', { name: 'Ruta' }));
  expect(ruta.getByRole('link', { name: 'Matrícula 2027' })).toHaveAttribute(
    'href',
    '/app/administrativo/matricula/periodos/periodo-2027',
  );
  expect(ruta.getByText('Editar')).toHaveAttribute('aria-current', 'page');
  expect(
    await screen.findByRole('button', { name: 'Guardar configuración' }),
  ).toBeInTheDocument();
});

describe('ver: "Terminar periodo" en el encabezado', () => {
  const abierto = (extras: Partial<FormularioPeriodoMatricula> = {}) =>
    periodo({
      estado: 'ABIERTO',
      editable: false,
      eliminable: false,
      ...extras,
    });

  /** El encabezado de ContentLayout: el bloque del título y el subtítulo, y al lado sus acciones. */
  const encabezado = async () => {
    const titulo = await screen.findByRole('heading', {
      name: 'Matrícula 2027',
    });
    return titulo.parentElement!.parentElement!.parentElement as HTMLElement;
  };

  test('un periodo abierto se termina tras confirmar: cierra ahora y queda cerrado', async () => {
    let actual = abierto();
    const terminados: string[] = [];
    server.use(
      http.get(`${API}/periodo-2027`, () => HttpResponse.json(actual)),
      http.post(`${API}/periodo-2027/terminar`, () => {
        terminados.push('periodo-2027');
        actual = abierto({
          estado: 'CERRADO',
          fechaCierre: '2026-12-06',
          horaCierre: '19:00:00',
        });
        return HttpResponse.json(actual);
      }),
    );
    await mostrar(AdministrativoPeriodoMatriculaRoute);

    await userEvent.click(
      await screen.findByRole('button', { name: 'Terminar periodo' }),
    );
    const dialogo = await screen.findByRole('dialog', {
      name: '¿Terminar Matrícula 2027?',
    });
    expect(dialogo).toHaveTextContent(
      'El periodo cierra ahora y ya no recibe matrículas',
    );
    await userEvent.click(
      within(dialogo).getByRole('button', { name: 'Terminar periodo' }),
    );

    expect(
      await screen.findByText('Periodo de matrícula terminado'),
    ).toBeInTheDocument();
    expect(terminados).toEqual(['periodo-2027']);
    await waitFor(() =>
      expect(
        screen.queryByRole('button', { name: 'Terminar periodo' }),
      ).not.toBeInTheDocument(),
    );
    expect(await screen.findByText('01 dic – 06 dic')).toBeInTheDocument();
  });

  test('el botón está en el encabezado, junto al título', async () => {
    servir(abierto());
    await mostrar(AdministrativoPeriodoMatriculaRoute);

    const cabecera = await encabezado();
    expect(cabecera).toHaveTextContent('Los apoderados pueden matricular');
    expect(
      within(cabecera).getByRole('button', { name: 'Terminar periodo' }),
    ).toBeInTheDocument();
    // Ya no está abajo, junto a "Volver a los periodos de matrícula".
    expect(
      screen.getAllByRole('button', { name: 'Terminar periodo' }),
    ).toHaveLength(1);
  });

  test('cancelar no termina el periodo', async () => {
    const terminados: string[] = [];
    servir(abierto());
    server.use(
      http.post(`${API}/periodo-2027/terminar`, () => {
        terminados.push('periodo-2027');
        return HttpResponse.json(abierto({ estado: 'CERRADO' }));
      }),
    );
    await mostrar(AdministrativoPeriodoMatriculaRoute);

    await userEvent.click(
      await screen.findByRole('button', { name: 'Terminar periodo' }),
    );
    await userEvent.click(
      within(await screen.findByRole('dialog')).getByRole('button', {
        name: 'Cancelar',
      }),
    );

    await waitFor(() =>
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument(),
    );
    expect(terminados).toEqual([]);
  });

  test.each(['PROGRAMADO', 'CERRADO'] as const)(
    'un periodo %s no ofrece terminarlo',
    async (estado) => {
      servir(periodo({ estado }));
      await mostrar(AdministrativoPeriodoMatriculaRoute);

      expect(
        await screen.findByRole('link', {
          name: 'Volver a los periodos de matrícula',
        }),
      ).toBeInTheDocument();
      expect(
        screen.queryByRole('button', { name: 'Terminar periodo' }),
      ).not.toBeInTheDocument();
    },
  );
});
