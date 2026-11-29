import {
  ArrowLeftRight,
  BookOpenCheck,
  Building2,
  CalendarCheck,
  CalendarDays,
  ClipboardList,
  GraduationCap,
  Contact,
  Home,
  KeyRound,
  Layers,
  type LucideIcon,
  Smile,
  Star,
  Users,
  Wallet,
} from 'lucide-react';

import { paths } from './paths';
import { ROLES } from './roles';

export type NavItem = {
  label: string;
  href: string;
  icon: LucideIcon;
  /** Solo se marca activo en la ruta exacta (para "Inicio"). */
  exact?: boolean;
};

export type NavSection = {
  title: string;
  items: NavItem[];
};

const inicioItem = (href: string): NavItem => ({
  label: 'Inicio',
  href,
  icon: Home,
  exact: true,
});

/** Sección "General" con Inicio (y otros accesos generales del rol). */
const inicio = (href: string, extra: NavItem[] = []): NavSection => ({
  title: 'General',
  items: [inicioItem(href), ...extra],
});

// Menú lateral por rol, copiado de las instancias "Sidebar" de cada página de Figma.
export const NAVIGATION: Record<ROLES, NavSection[]> = {
  [ROLES.ADMINISTRADOR]: [
    inicio(paths.app.admin.root.getHref()),
    {
      title: 'Seguridad',
      items: [
        {
          label: 'Usuarios',
          href: paths.app.admin.usuarios.getHref(),
          icon: Users,
        },
        // HU-2: no está en Figma (ver docs/decisiones/2026-11-19-scuro-star-inicio-sesion-google.md).
        {
          label: 'Configuración de acceso',
          href: paths.app.admin.configuracionAcceso.getHref(),
          icon: KeyRound,
        },
      ],
    },
    {
      // HU-43: no está en el menú del Administrador en Figma; el plan de pruebas lo pide para este rol.
      title: 'Infraestructura',
      items: [
        {
          label: 'Ambientes físicos',
          href: paths.app.admin.ambientes.getHref(),
          icon: Building2,
        },
      ],
    },
  ],
  [ROLES.PERSONAL_ADMINISTRATIVO]: [
    inicio(paths.app.administrativo.root.getHref(), [
      {
        label: 'Estudiantes',
        href: paths.app.administrativo.estudiantes.getHref(),
        icon: GraduationCap,
      },
    ]),
    {
      title: 'Académico y operaciones',
      items: [
        {
          label: 'Matrícula',
          href: paths.app.administrativo.matricula.getHref(),
          icon: ClipboardList,
        },
        {
          label: 'Pensiones',
          href: paths.app.administrativo.pensiones.getHref(),
          icon: Wallet,
        },
        {
          // HU-64: reporte institucional de notas (no hay frame; mismo ícono que en los demás roles).
          label: 'Calificaciones',
          href: paths.app.administrativo.calificaciones.getHref(),
          icon: Star,
        },
      ],
    },
    {
      title: 'Configuraciones',
      items: [
        {
          label: 'Año escolar',
          href: paths.app.administrativo.anioEscolar.getHref(),
          icon: CalendarDays,
        },
        {
          label: 'Competencias',
          href: paths.app.administrativo.competencias.getHref(),
          icon: BookOpenCheck,
        },
        {
          label: 'Ambientes físicos',
          href: paths.app.administrativo.ambientes.getHref(),
          icon: Building2,
        },
      ],
    },
  ],
  [ROLES.COORDINADOR]: [
    inicio(paths.app.coordinador.root.getHref()),
    {
      title: 'Académico y operaciones',
      items: [
        {
          label: 'Horarios',
          href: paths.app.coordinador.horarios.getHref(),
          icon: CalendarDays,
        },
        {
          label: 'Calificaciones',
          href: paths.app.coordinador.calificaciones.getHref(),
          icon: Star,
        },
        {
          // HU-52 a HU-54: no está en el menú del Coordinador en Figma; lo comparte con el Personal administrativo.
          label: 'Plan curricular',
          href: paths.app.coordinador.planCurricular.getHref(),
          icon: Layers,
        },
        {
          label: 'Plan de evaluación',
          href: paths.app.coordinador.planEvaluacion.getHref(),
          icon: BookOpenCheck,
        },
        {
          // HU-55: tabla de conversión de vigesimal a AD/A/B/C (tampoco está en el menú del Coordinador en Figma).
          label: 'Escala de calificación',
          href: paths.app.coordinador.escalaCalificacion.getHref(),
          icon: ArrowLeftRight,
        },
        {
          label: 'Reserva de espacios especiales',
          href: paths.app.coordinador.ambientes.getHref(),
          icon: Building2,
        },
      ],
    },
  ],
  [ROLES.DOCENTE]: [
    inicio(paths.app.docente.root.getHref()),
    {
      title: 'Académico',
      items: [
        {
          label: 'Horario',
          href: paths.app.docente.horario.getHref(),
          icon: CalendarDays,
        },
        {
          label: 'Calificaciones',
          href: paths.app.docente.calificaciones.getHref(),
          icon: Star,
        },
        {
          label: 'Asistencia',
          href: paths.app.docente.asistencia.getHref(),
          icon: CalendarCheck,
        },
      ],
    },
  ],
  [ROLES.TUTOR]: [
    inicio(paths.app.tutor.root.getHref()),
    {
      title: 'Académico',
      items: [
        {
          label: 'Horario',
          href: paths.app.tutor.horario.getHref(),
          icon: CalendarDays,
        },
        {
          label: 'Calificaciones',
          href: paths.app.tutor.calificaciones.getHref(),
          icon: Star,
        },
        {
          label: 'Asistencia',
          href: paths.app.tutor.asistencia.getHref(),
          icon: CalendarCheck,
        },
        {
          label: 'Conducta',
          href: paths.app.tutor.conducta.getHref(),
          icon: Smile,
        },
      ],
    },
  ],
  [ROLES.APODERADO]: [
    {
      title: 'General',
      items: [
        inicioItem(paths.app.apoderado.root.getHref()),
        // Figma > Apoderado > sidebar «Familia» → «Datos de la Familia» (antes este ítem era «Datos del Alumno»).
        {
          label: 'Familia',
          href: paths.app.apoderado.familia.getHref(),
          icon: Users,
        },
      ],
    },
    {
      title: 'Académico',
      items: [
        {
          label: 'Horarios',
          href: paths.app.apoderado.horarios.getHref(),
          icon: CalendarDays,
        },
        {
          label: 'Calificaciones',
          href: paths.app.apoderado.calificaciones.getHref(),
          icon: Star,
        },
      ],
    },
    {
      title: 'Matrícula y pensiones',
      items: [
        {
          label: 'Matrícula',
          href: paths.app.apoderado.matricula.getHref(),
          icon: GraduationCap,
        },
        {
          label: 'Pensiones',
          href: paths.app.apoderado.pensiones.getHref(),
          icon: Wallet,
        },
      ],
    },
  ],
  [ROLES.ESTUDIANTE]: [
    {
      title: 'General',
      items: [
        inicioItem(paths.app.estudiante.root.getHref()),
        {
          label: 'Datos del Alumno',
          href: paths.app.estudiante.datosAlumno.getHref(),
          icon: Contact,
        },
      ],
    },
    {
      title: 'Académico',
      items: [
        {
          label: 'Horarios',
          href: paths.app.estudiante.horarios.getHref(),
          icon: CalendarDays,
        },
        {
          label: 'Calificaciones',
          href: paths.app.estudiante.calificaciones.getHref(),
          icon: Star,
        },
      ],
    },
  ],
};
