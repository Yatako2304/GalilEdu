import { MemoryRouter } from 'react-router';

import { render, screen, userEvent, within } from '@/testing/test-utils';

import { ShortcutSection } from '../shortcut-card';
import { StudentSelector } from '../student-selector';
import { SummaryPanel } from '../summary-panel';

const conRouter = (ui: React.ReactNode) =>
  render(<MemoryRouter>{ui}</MemoryRouter>);

test('el panel de resumen muestra sus filas y el botón al pie', () => {
  conRouter(
    <SummaryPanel
      title="Cuotas vencidas"
      subtitle="3 alumnos"
      items={[
        { id: '1', title: 'Ana Pérez', detail: '2 cuotas', tag: 'Vencida' },
      ]}
      action={{ label: 'Ver estado de cuenta', to: '/pensiones' }}
    />,
  );

  const panel = screen.getByRole('region', { name: 'Cuotas vencidas' });
  expect(within(panel).getByText('Ana Pérez')).toBeInTheDocument();
  expect(within(panel).getByText('2 cuotas')).toBeInTheDocument();
  expect(within(panel).getByText('Vencida')).toBeInTheDocument();
  expect(
    within(panel).getByRole('link', { name: 'Ver estado de cuenta' }),
  ).toHaveAttribute('href', '/pensiones');
});

test('el panel de resumen sin filas muestra el texto de vacío', () => {
  conRouter(
    <SummaryPanel
      title="Tu horario"
      items={[]}
      empty="No tienes clases hoy."
    />,
  );
  expect(screen.getByText('No tienes clases hoy.')).toBeInTheDocument();
  expect(screen.queryByRole('listitem')).not.toBeInTheDocument();
});

test('los accesos rápidos enlazan a cada módulo', () => {
  conRouter(
    <ShortcutSection
      items={[
        { title: 'Horario', to: '/horario', icon: null },
        { title: 'Calificaciones', to: '/notas', icon: null },
      ]}
    />,
  );
  const seccion = screen.getByRole('region', { name: 'Accesos rápidos' });
  expect(within(seccion).getAllByRole('link')).toHaveLength(2);
  expect(
    within(seccion).getByRole('link', { name: /Calificaciones/ }),
  ).toHaveAttribute('href', '/notas');
});

test('el selector de estudiante muestra al elegido y avisa al cambiar', async () => {
  const onElegir = vi.fn();
  render(
    <StudentSelector
      estudiantes={[
        { id: '1', nombre: 'Valeria Sánchez', detalle: '5.° de secundaria' },
        { id: '2', nombre: 'Mateo Sánchez', detalle: '2.° de primaria' },
      ]}
      elegidoId="1"
      onElegir={onElegir}
    />,
  );

  const boton = screen.getByRole('button', { name: 'Seleccionar estudiante' });
  expect(boton).toHaveTextContent('Valeria Sánchez');
  await userEvent.click(boton);
  expect(screen.getByText('Estudiantes a tu cargo (2)')).toBeInTheDocument();
  await userEvent.click(
    screen.getByRole('menuitem', { name: /Mateo Sánchez/ }),
  );
  expect(onElegir).toHaveBeenCalledWith('2');
});
