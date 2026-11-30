import { HttpResponse, http } from 'msw';

import { env } from '@/config/env';
import { server } from '@/testing/mocks/server';
import { renderApp, screen, userEvent, waitFor } from '@/testing/test-utils';
import { DestinatarioCuota } from '@/types/api';

import { DialogoCuotaEspecial } from '../dialogo-cuota-especial';
import {
  destinatariosElegidos,
  DialogoCuotaMasiva,
} from '../dialogo-cuota-masiva';

// Cuotas extraordinarias (fila 31 del plan de pruebas): paseos, excursiones y otras actividades.

const alumno = (datos: Partial<DestinatarioCuota>): DestinatarioCuota => ({
  estudianteId: 'sofia',
  compromisoId: 'compromiso-sofia',
  nombre: 'Sofía Paredes Rojas',
  numeroDocumento: '74125896',
  gradoCodigo: 'SEC-4',
  grado: '4.° de secundaria',
  seccionId: 'sec-4a',
  seccion: 'A',
  ...datos,
});

const alumnos = [
  alumno({}),
  alumno({
    estudianteId: 'lucas',
    compromisoId: 'compromiso-lucas',
    nombre: 'Lucas Torres Díaz',
    numeroDocumento: '74125800',
    seccionId: 'sec-4b',
    seccion: 'B',
  }),
  alumno({
    estudianteId: 'valeria',
    compromisoId: 'compromiso-valeria',
    nombre: 'Valeria Sánchez Ferrara',
    numeroDocumento: '71234567',
    gradoCodigo: 'SEC-5',
    grado: '5.° de secundaria',
    seccionId: 'sec-5a',
  }),
];

const llenarCampos = async () => {
  await userEvent.type(screen.getByLabelText('Detalle *'), 'Paseo a Paracas');
  await userEvent.type(screen.getByLabelText(/Monto \*/), '120.50');
  await userEvent.type(
    screen.getByLabelText('Fecha de vencimiento *'),
    '2099-10-30',
  );
  await userEvent.type(
    screen.getByLabelText('Motivo *'),
    'Excursión de fin de bimestre',
  );
};

test('la cuota especial se agrega al compromiso con su detalle, monto, vencimiento y motivo', async () => {
  let solicitud: Record<string, unknown> | undefined;
  server.use(
    http.post(
      `${env.API_URL}/pagos/compromisos/:id/cuotas-extraordinarias`,
      async ({ request }) => {
        solicitud = (await request.json()) as Record<string, unknown>;
        return HttpResponse.json(
          {
            cuotaId: 'cuota-1',
            compromisoId: 'compromiso-sofia',
            nombre: 'Paseo a Paracas',
            montoBase: 120.5,
            montoDescuento: 0,
            montoFinal: 120.5,
            fechaVencimiento: '2099-10-30',
          },
          { status: 201 },
        );
      },
    ),
  );

  await renderApp(
    <DialogoCuotaEspecial
      abierto
      onOpenChange={() => undefined}
      compromisoId="compromiso-sofia"
      estudiante="Sofía Paredes Rojas"
    />,
  );
  await llenarCampos();
  await userEvent.click(screen.getByRole('button', { name: 'Agregar cuota' }));

  await waitFor(() =>
    expect(solicitud).toEqual({
      detalle: 'Paseo a Paracas',
      monto: 120.5,
      fechaVencimiento: '2099-10-30',
      motivo: 'Excursión de fin de bimestre',
    }),
  );
  expect(await screen.findByText('Cuota agregada')).toBeInTheDocument();
});

test('la cuota especial pide todos los campos y no acepta un vencimiento pasado', async () => {
  const agregar = vi.fn();
  server.use(
    http.post(
      `${env.API_URL}/pagos/compromisos/:id/cuotas-extraordinarias`,
      () => {
        agregar();
        return HttpResponse.json({}, { status: 201 });
      },
    ),
  );

  await renderApp(
    <DialogoCuotaEspecial
      abierto
      onOpenChange={() => undefined}
      compromisoId="compromiso-sofia"
    />,
  );
  await userEvent.type(
    screen.getByLabelText('Fecha de vencimiento *'),
    '2020-01-01',
  );
  await userEvent.click(screen.getByRole('button', { name: 'Agregar cuota' }));

  expect(
    await screen.findByText('Ingresa el detalle de la cuota.'),
  ).toBeInTheDocument();
  expect(screen.getByText('Ingresa el monto.')).toBeInTheDocument();
  expect(
    screen.getByText('La fecha de vencimiento no puede ser anterior a hoy.'),
  ).toBeInTheDocument();
  expect(
    screen.getByText('Ingresa el motivo de la cuota.'),
  ).toBeInTheDocument();
  expect(agregar).not.toHaveBeenCalled();
});

test('elige a quién se cobra por grado, por sección o alumno por alumno', () => {
  const ids = (lista: DestinatarioCuota[]) => lista.map((a) => a.estudianteId);
  expect(
    ids(destinatariosElegidos(alumnos, 'GRADO', 'SEC-4', '', new Set())),
  ).toEqual(['sofia', 'lucas']);
  expect(
    ids(destinatariosElegidos(alumnos, 'SECCION', '', 'sec-4b', new Set())),
  ).toEqual(['lucas']);
  expect(
    ids(
      destinatariosElegidos(alumnos, 'ALUMNOS', '', '', new Set(['valeria'])),
    ),
  ).toEqual(['valeria']);
});

test('la cuota masiva se cobra a todo el grado elegido y muestra el total', async () => {
  let solicitud: Record<string, unknown> | undefined;
  server.use(
    http.get(`${env.API_URL}/pagos/cuotas-extraordinarias/destinatarios`, () =>
      HttpResponse.json({ anio: 2026, alumnos }),
    ),
    http.post(
      `${env.API_URL}/pagos/cuotas-extraordinarias/lotes`,
      async ({ request }) => {
        solicitud = (await request.json()) as Record<string, unknown>;
        return HttpResponse.json(
          { loteId: 'lote-1', anio: 2026, cuotas: 2, total: 241 },
          { status: 201 },
        );
      },
    ),
  );

  await renderApp(
    <DialogoCuotaMasiva abierto onOpenChange={() => undefined} />,
  );
  expect(
    await screen.findByText(/con compromiso de pago vigente en 2026/),
  ).toBeInTheDocument();
  await llenarCampos();
  await userEvent.selectOptions(screen.getByLabelText('Grado *'), 'SEC-4');

  expect(screen.getByText('2 alumno(s)')).toBeInTheDocument();
  expect(screen.getByText('S/ 241.00')).toBeInTheDocument();

  await userEvent.click(screen.getByRole('button', { name: 'Agregar cuota' }));
  await waitFor(() =>
    expect(solicitud).toEqual({
      anio: 2026,
      detalle: 'Paseo a Paracas',
      monto: 120.5,
      fechaVencimiento: '2099-10-30',
      motivo: 'Excursión de fin de bimestre',
      estudianteIds: ['sofia', 'lucas'],
    }),
  );
  expect(
    await screen.findByText('Cuota adicional registrada'),
  ).toBeInTheDocument();
});

test('la cuota masiva pide al menos un alumno y permite buscarlos por nombre', async () => {
  const agregar = vi.fn();
  server.use(
    http.get(`${env.API_URL}/pagos/cuotas-extraordinarias/destinatarios`, () =>
      HttpResponse.json({ anio: 2026, alumnos }),
    ),
    http.post(`${env.API_URL}/pagos/cuotas-extraordinarias/lotes`, () => {
      agregar();
      return HttpResponse.json({}, { status: 201 });
    }),
  );

  await renderApp(
    <DialogoCuotaMasiva abierto onOpenChange={() => undefined} />,
  );
  await screen.findByLabelText('Grado *');
  await llenarCampos();
  await userEvent.click(
    screen.getByRole('radio', { name: /Alumnos elegidos/ }),
  );
  await userEvent.click(screen.getByRole('button', { name: 'Agregar cuota' }));
  expect(
    await screen.findByText('Elige al menos un alumno.'),
  ).toBeInTheDocument();
  expect(agregar).not.toHaveBeenCalled();

  await userEvent.type(screen.getByLabelText('Buscar alumno'), 'valeria');
  expect(
    screen.queryByRole('checkbox', { name: /Sofía Paredes/ }),
  ).not.toBeInTheDocument();
  await userEvent.click(
    screen.getByRole('checkbox', { name: /Valeria Sánchez/ }),
  );
  expect(screen.getByText('1 alumno(s)')).toBeInTheDocument();
});
