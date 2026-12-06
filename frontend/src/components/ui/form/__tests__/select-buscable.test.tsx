import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { rtlRender, screen, userEvent, within } from '@/testing/test-utils';

import { Select } from '../select';

// Plan de pruebas, filas 23, 24 y 40: con muchos docentes, un combo sin buscador no sirve.

const DOCENTES = [
  { label: 'María Fernández Ríos', value: 'maria', detalle: 'U20260004' },
  {
    label: 'Jorge Salas Medina',
    value: 'jorge',
    detalle: 'U20260012 · Tutor de 3.° A de secundaria',
    disabled: true,
  },
  { label: 'Ángel Ríos Pérez', value: 'angel', detalle: 'U20260013' },
  { label: 'Rosa Huamán Quispe', value: 'rosa', detalle: 'U20260014' },
];

const mostrar = () => {
  const cambiar = vi.fn();
  rtlRender(
    <Select
      label="Tutor *"
      placeholder="Elige un tutor"
      buscable="Buscar docente"
      options={DOCENTES}
      onChange={(e) => cambiar(e.target.value)}
    />,
  );
  return cambiar;
};

const abrir = () =>
  userEvent.click(screen.getByRole('combobox', { expanded: false }));

const buscador = () => screen.getByRole('combobox', { name: 'Buscar docente' });

/** Los nombres que muestra la lista, sin su detalle. */
const nombresVisibles = () =>
  within(screen.getByRole('listbox'))
    .queryAllByRole('option')
    .map((o) => o.querySelector('span')?.firstChild?.textContent);

test('al abrirse, el campo se vuelve un buscador con el foco puesto', async () => {
  mostrar();

  await abrir();

  expect(buscador()).toHaveFocus();
  expect(buscador()).toHaveAttribute('placeholder', 'Buscar docente');
  expect(nombresVisibles()).toHaveLength(4);
});

test('filtra sin importar tildes ni mayúsculas', async () => {
  mostrar();
  await abrir();

  await userEvent.type(buscador(), 'maria');

  expect(nombresVisibles()).toEqual(['María Fernández Ríos']);
});

test('busca cada palabra en cualquier orden, también en el detalle', async () => {
  mostrar();
  await abrir();

  await userEvent.type(buscador(), 'rios angel');
  expect(nombresVisibles()).toEqual(['Ángel Ríos Pérez']);

  await userEvent.clear(buscador());
  await userEvent.type(buscador(), 'U20260014');
  expect(nombresVisibles()).toEqual(['Rosa Huamán Quispe']);

  await userEvent.clear(buscador());
  await userEvent.type(buscador(), '3.° a');
  expect(nombresVisibles()).toEqual(['Jorge Salas Medina']);
});

test('sin coincidencias lo dice', async () => {
  mostrar();
  await abrir();

  await userEvent.type(buscador(), 'zzz');

  expect(nombresVisibles()).toEqual([]);
  expect(
    screen.getByText('Ninguna opción coincide con «zzz».'),
  ).toBeInTheDocument();
});

test('Enter elige la primera opción habilitada de lo filtrado y cierra el buscador', async () => {
  const cambiar = mostrar();
  await abrir();

  // "rios" encuentra a María y a Ángel; la primera es María.
  await userEvent.type(buscador(), 'rios{Enter}');

  expect(cambiar).toHaveBeenCalledWith('maria');
  expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
  expect(
    screen.queryByRole('combobox', { name: 'Buscar docente' }),
  ).not.toBeInTheDocument();
  expect(screen.getByRole('combobox', { expanded: false })).toHaveTextContent(
    'María Fernández Ríos',
  );
});

test('una opción deshabilitada aparece al buscarla, pero no se puede elegir', async () => {
  const cambiar = mostrar();
  await abrir();
  await userEvent.type(buscador(), 'jorge');

  const [jorge] = within(screen.getByRole('listbox')).getAllByRole('option');
  expect(jorge).toHaveAttribute('aria-disabled', 'true');
  expect(jorge).toHaveTextContent('Tutor de 3.° A de secundaria');
  await userEvent.click(jorge);

  expect(cambiar).not.toHaveBeenCalled();
});

test('escribir sobre el campo cerrado abre el buscador con esa letra', async () => {
  mostrar();
  screen.getByRole('combobox', { expanded: false }).focus();

  await userEvent.keyboard('r');

  expect(buscador()).toHaveValue('r');
  expect(nombresVisibles()).toEqual([
    'María Fernández Ríos',
    'Jorge Salas Medina',
    'Ángel Ríos Pérez',
    'Rosa Huamán Quispe',
  ]);
});

test('Escape cierra la lista y borra la búsqueda, pero no el modal que la contiene', async () => {
  const cerrarModal = vi.fn();
  rtlRender(
    <Dialog open onOpenChange={(abierto) => !abierto && cerrarModal()}>
      <DialogContent aria-describedby={undefined}>
        <DialogTitle>Asignar tutor</DialogTitle>
        <Select
          label="Tutor *"
          placeholder="Elige un tutor"
          buscable="Buscar docente"
          options={DOCENTES}
        />
      </DialogContent>
    </Dialog>,
  );
  await abrir();
  await userEvent.type(buscador(), 'rosa');

  await userEvent.keyboard('{Escape}');

  expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
  expect(cerrarModal).not.toHaveBeenCalled();
  expect(screen.getByRole('dialog')).toBeInTheDocument();
  await abrir();
  expect(buscador()).toHaveValue('');
});
