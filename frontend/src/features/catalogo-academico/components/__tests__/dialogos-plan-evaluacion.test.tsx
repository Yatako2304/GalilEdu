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
import {
  DocenteOpcion,
  DocenteSeccion,
  PlanCursoResumen,
  PlanGrado,
} from '@/types/api';

import { DialogoDocentes } from '../dialogos-plan-evaluacion';

// Figma CI-17 > "Modal - Docentes de Álgebra". Plan de pruebas, fila 40: con muchos docentes el combo necesita
// buscador.

const API = env.API_URL;

const curso: PlanCursoResumen = {
  id: 'p1',
  cursoId: 'c1',
  curso: 'Álgebra',
  area: 'Matemática',
  horasSemanales: 3,
  competencias: 1,
  escala: 'VIGESIMAL',
  docentesAsignados: 0,
};

const plan = {
  anioEscolarId: 'a26',
  anio: 2026,
  gradoCodigo: 'SEC-1',
  grado: '1.° de secundaria',
} as PlanGrado;

const secciones: DocenteSeccion[] = [
  { seccionId: 's1', seccion: 'A', tutor: null, docenteId: null },
];

const docentes: DocenteOpcion[] = [
  {
    id: 'maria',
    nombre: 'María Fernández Ríos',
    codigo: 'U20260004',
    documento: '70000004',
  },
  {
    id: 'jorge',
    nombre: 'Jorge Salas Medina',
    codigo: 'U20260012',
    documento: '70000012',
  },
  {
    id: 'rosa',
    nombre: 'Rosa Huamán Quispe',
    codigo: 'U20260014',
    documento: '70000014',
  },
];

test('el docente de cada sección se busca por nombre o documento y se guarda', async () => {
  let cuerpo: unknown = null;
  server.use(
    http.get(`${API}/planes-evaluacion/docentes`, () =>
      HttpResponse.json(docentes),
    ),
    http.get(`${API}/planes-evaluacion/p1/docentes`, () =>
      HttpResponse.json(secciones),
    ),
    http.put(`${API}/planes-evaluacion/p1/docentes`, async ({ request }) => {
      cuerpo = await request.json();
      return HttpResponse.json(secciones);
    }),
  );
  await renderApp(
    <DialogoDocentes plan={plan} curso={curso} onCerrar={() => {}} />,
    { user: await createUser({ roles: [ROLES.PERSONAL_ADMINISTRATIVO] }) },
  );
  const dialogo = await screen.findByRole('dialog');
  await userEvent.click(
    await within(dialogo).findByRole('combobox', { expanded: false }),
  );

  const buscador = within(dialogo).getByRole('combobox', {
    name: 'Buscar por nombre, usuario o documento',
  });
  await userEvent.type(buscador, '70000012');
  const opciones = within(screen.getByRole('listbox')).getAllByRole('option');
  expect(opciones).toHaveLength(1);
  expect(opciones[0]).toHaveTextContent('Jorge Salas Medina');
  expect(opciones[0]).toHaveTextContent('U20260012 · Doc. 70000012');

  await userEvent.click(opciones[0]);
  await userEvent.click(
    within(dialogo).getByRole('button', { name: 'Guardar' }),
  );

  await waitFor(() =>
    expect(cuerpo).toEqual({
      asignaciones: [{ seccionId: 's1', docenteId: 'jorge' }],
    }),
  );
});
