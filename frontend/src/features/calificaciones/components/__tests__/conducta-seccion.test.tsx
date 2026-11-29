import { HttpResponse, http } from 'msw';

import { env } from '@/config/env';
import { server } from '@/testing/mocks/server';
import {
  renderApp,
  screen,
  userEvent,
  waitFor,
  within,
} from '@/testing/test-utils';
import {
  ConductaDelPeriodo,
  FilaConducta,
  NivelLogro,
  PeriodoConducta,
  SeccionConducta,
} from '@/types/api';

import { ConductaSeccion } from '../conducta-seccion';

// HU-70: el tutor pone la nota de conducta de cada estudiante por periodo (AD, A, B o C).

const API = `${env.API_URL}/conducta/secciones`;

const periodo = (
  id: string,
  numero: number,
  nombre: string,
  cambios: Partial<PeriodoConducta> = {},
): PeriodoConducta => ({
  id,
  numero,
  nombre,
  fechaInicio: '2026-08-03',
  fechaFin: '2026-10-09',
  fechaLimiteNotas: '2026-10-16',
  estado: 'EN_CURSO',
  abierto: true,
  modificable: true,
  ...cambios,
});

const periodos = [
  periodo('p2', 2, 'II Bimestre', {
    fechaLimiteNotas: '2026-07-31',
    estado: 'CERRADO',
    abierto: false,
  }),
  periodo('p3', 3, 'III Bimestre'),
  periodo('p4', 4, 'IV Bimestre', {
    estado: 'PLANIFICADO',
    abierto: false,
    modificable: false,
  }),
];

const seccion: SeccionConducta = {
  id: 'seccion-1',
  anio: 2026,
  grado: '1.° de secundaria',
  nombre: 'A',
  cargo: 'TUTOR',
  periodos,
};

const fila = (
  matriculaId: string,
  nombres: string,
  apellidos: string,
  nivel: NivelLogro | null = null,
  modificaciones = 0,
): FilaConducta => ({
  matriculaId,
  estudianteId: `e-${matriculaId}`,
  nombres,
  apellidos,
  documento: '99006101',
  nivel,
  significado: nivel ? 'Logro esperado' : null,
  modificaciones,
});

const conducta = (
  periodoId: string,
  niveles: (NivelLogro | null)[] = [null, null, null],
): ConductaDelPeriodo => {
  const estudiantes = [
    fila('m1', 'Ana Lucía', 'García López', niveles[0]),
    fila('m2', 'Diego José', 'Quispe Mendoza', niveles[1]),
    fila('m3', 'Camila Sofía', 'Torres Vargas', niveles[2]),
  ];
  return {
    seccionId: seccion.id,
    periodo: periodos.find((p) => p.id === periodoId)!,
    registrados: estudiantes.filter((e) => e.nivel).length,
    total: estudiantes.length,
    estudiantes,
  };
};

const usarConducta = (
  niveles: Record<string, (NivelLogro | null)[]> = {},
  secciones: SeccionConducta[] = [seccion],
) => {
  const lotes: unknown[] = [];
  const modificaciones: unknown[] = [];
  server.use(
    http.get(API, () => HttpResponse.json(secciones)),
    http.get(`${API}/:seccion/periodos/:periodo`, ({ params }) =>
      HttpResponse.json(
        conducta(params.periodo as string, niveles[params.periodo as string]),
      ),
    ),
    http.put(
      `${API}/:seccion/periodos/:periodo`,
      async ({ request, params }) => {
        lotes.push(await request.json());
        return HttpResponse.json(
          conducta(params.periodo as string, ['AD', 'B', null]),
        );
      },
    ),
    http.put(
      `${API}/:seccion/periodos/:periodo/estudiantes/:matricula`,
      async ({ request }) => {
        modificaciones.push(await request.json());
        return HttpResponse.json(
          fila('m1', 'Ana Lucía', 'García López', 'A', 1),
        );
      },
    ),
    http.get(
      `${API}/:seccion/periodos/:periodo/estudiantes/:matricula/historial`,
      () =>
        HttpResponse.json([
          {
            nivelAnterior: 'B',
            nivelNuevo: 'A',
            motivo: 'Mejoró tras la reunión con sus padres',
            modificadoPor: 'María Fernández Ríos',
            modificadoEn: '2026-09-15T10:00:00-05:00',
          },
        ]),
    ),
  );
  return { lotes, modificaciones };
};

const grupo = (nombre: string) =>
  screen.getByRole('radiogroup', { name: `Conducta de ${nombre}` });

test('registra en lote la conducta del periodo en curso', async () => {
  const { lotes } = usarConducta();
  await renderApp(<ConductaSeccion />);

  expect(
    await screen.findByText('Registra la conducta hasta el 16/10/2026.'),
  ).toBeInTheDocument();
  expect(
    screen.getByRole('tab', { name: 'III Bimestre', selected: true }),
  ).toBeInTheDocument();
  expect(screen.getByRole('tab', { name: 'IV Bimestre' })).toBeDisabled();
  expect(
    screen.getByRole('button', { name: 'Guardar conducta' }),
  ).toBeDisabled();

  await userEvent.click(
    within(grupo('Ana Lucía García López')).getByRole('radio', { name: 'AD' }),
  );
  await userEvent.click(
    within(grupo('Diego José Quispe Mendoza')).getByRole('radio', {
      name: 'B',
    }),
  );
  expect(screen.getByText('2 notas sin guardar')).toBeInTheDocument();
  await userEvent.click(
    screen.getByRole('button', { name: 'Guardar conducta' }),
  );

  await waitFor(() => expect(lotes).toHaveLength(1));
  expect(lotes[0]).toEqual({
    notas: [
      { matriculaId: 'm1', nivel: 'AD' },
      { matriculaId: 'm2', nivel: 'B' },
    ],
  });
  expect(await screen.findByText('Conducta registrada')).toBeInTheDocument();
  expect(
    screen.getByText(
      '2 de 3 estudiantes con nota de conducta en el III Bimestre',
    ),
  ).toBeInTheDocument();
  // La que falta se sigue eligiendo en la tabla; las guardadas se cambian con «Modificar».
  expect(grupo('Camila Sofía Torres Vargas')).toBeInTheDocument();
  expect(
    screen.getByRole('button', {
      name: 'Modificar la conducta de Ana Lucía García López',
    }),
  ).toBeInTheDocument();
});

test('modificar una nota guardada pide el motivo y muestra el historial', async () => {
  const { modificaciones } = usarConducta({ p3: ['B', 'A', 'A'] });
  await renderApp(<ConductaSeccion />);

  await userEvent.click(
    await screen.findByRole('button', {
      name: 'Modificar la conducta de Ana Lucía García López',
    }),
  );
  const modal = await screen.findByRole('dialog');
  expect(
    await within(modal).findByText('Mejoró tras la reunión con sus padres'),
  ).toBeInTheDocument();
  expect(within(modal).getByText('B → A')).toBeInTheDocument();

  await userEvent.selectOptions(
    within(modal).getByLabelText('Nuevo nivel *'),
    'A',
  );
  await userEvent.type(within(modal).getByLabelText('Motivo *'), 'corto');
  await userEvent.click(
    within(modal).getByRole('button', { name: 'Guardar modificación' }),
  );
  expect(
    within(modal).getByText(
      'Explica el motivo (al menos 10 caracteres): queda en el historial.',
    ),
  ).toBeInTheDocument();
  expect(modificaciones).toHaveLength(0);

  await userEvent.type(
    within(modal).getByLabelText('Motivo *'),
    ' pero ahora sí es suficiente',
  );
  await userEvent.click(
    within(modal).getByRole('button', { name: 'Guardar modificación' }),
  );
  await waitFor(() => expect(modificaciones).toHaveLength(1));
  expect(modificaciones[0]).toEqual({
    nivel: 'A',
    motivo: 'corto pero ahora sí es suficiente',
  });
  expect(await screen.findByText('Conducta modificada')).toBeInTheDocument();
});

test('después de la fecha límite solo se registra con motivo desde la fila', async () => {
  usarConducta({ p2: ['A', null, null] });
  await renderApp(<ConductaSeccion />);

  await userEvent.click(
    await screen.findByRole('tab', { name: 'II Bimestre' }),
  );
  expect(
    await screen.findByText(
      'La fecha límite de notas del II Bimestre fue el 31/07/2026.',
    ),
  ).toBeInTheDocument();
  expect(screen.queryByRole('radiogroup')).not.toBeInTheDocument();
  expect(
    screen.queryByRole('button', { name: 'Guardar conducta' }),
  ).not.toBeInTheDocument();
  expect(screen.getAllByText('Por registrar')).toHaveLength(2);

  await userEvent.click(
    screen.getByRole('button', {
      name: 'Registrar la conducta de Diego José Quispe Mendoza',
    }),
  );
  const modal = await screen.findByRole('dialog');
  expect(
    within(modal).getByRole('heading', { name: 'Registrar conducta' }),
  ).toBeInTheDocument();
  expect(within(modal).getByLabelText('Motivo *')).toBeInTheDocument();
});

test('sin sección a cargo lo dice', async () => {
  usarConducta({}, []);
  await renderApp(<ConductaSeccion />);
  expect(
    await screen.findByText('No tienes una sección a cargo.'),
  ).toBeInTheDocument();
});
