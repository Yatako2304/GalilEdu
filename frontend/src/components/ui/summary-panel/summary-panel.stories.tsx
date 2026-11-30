import { Meta, StoryObj } from '@storybook/react';

import { Tag } from '../tag';

import { SummaryPanel } from './summary-panel';

const meta: Meta<typeof SummaryPanel> = {
  title: 'Components/SummaryPanel',
  component: SummaryPanel,
  args: {
    title: 'Matrículas en proceso',
    subtitle: 'Matrícula 2027 · 3 en proceso',
    items: [
      {
        id: '1',
        title: 'Valentina Quispe Ramos',
        detail: 'DNI 78451236 · 2.° de secundaria · 2.° A',
        tag: (
          <Tag color="info" size="sm">
            Sección reservada
          </Tag>
        ),
      },
      {
        id: '2',
        title: 'Isabella Castillo Núñez',
        detail: 'DNI 77125896 · 4.° de secundaria',
        tag: (
          <Tag color="warning" size="sm">
            Pendiente de pago
          </Tag>
        ),
      },
    ],
    action: { label: 'Ver Matrícula 2027', to: '/' },
    className: 'w-96',
  },
};

export default meta;
type Story = StoryObj<typeof SummaryPanel>;

export const Default: Story = {};
export const SinFilas: Story = {
  args: { items: [], empty: 'No hay matrículas en proceso.' },
};
