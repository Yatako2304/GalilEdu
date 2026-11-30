import { Meta, StoryObj } from '@storybook/react';

import { StudentSelector } from './student-selector';

const meta: Meta<typeof StudentSelector> = {
  title: 'Components/StudentSelector',
  component: StudentSelector,
  args: {
    estudiantes: [
      {
        id: '1',
        nombre: 'Valeria Sánchez Ferrara',
        detalle: '5.° de secundaria · A',
      },
      {
        id: '2',
        nombre: 'Mateo Sánchez Ferrara',
        detalle: '2.° de primaria · B',
      },
    ],
    elegidoId: '1',
    onElegir: () => {},
  },
};

export default meta;
type Story = StoryObj<typeof StudentSelector>;

export const Default: Story = {};
