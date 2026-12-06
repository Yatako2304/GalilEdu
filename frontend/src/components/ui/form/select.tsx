import { Check, ChevronDown } from 'lucide-react';
import * as React from 'react';
import { createPortal } from 'react-dom';
import { UseFormRegisterReturn } from 'react-hook-form';

import { cn } from '@/utils/cn';

import {
  EtiquetaFlotante,
  FieldWrapper,
  FieldWrapperPassThroughProps,
  fieldClassName,
} from './field-wrapper';

export type SelectOption = {
  label: React.ReactNode;
  value: string | number;
  /** Se ve, pero no se puede elegir (por ejemplo, un docente que ya es tutor de otra sección). */
  disabled?: boolean;
  /** Segunda línea, más tenue, de la opción en la lista (por ejemplo, "U20260004 · DNI 70000004"). El buscador la lee. */
  detalle?: string;
};

/** Minúsculas y sin tildes: "María" y "maria" son lo mismo para el buscador. */
const normalizar = (texto: string) =>
  texto
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();

/** Una opción coincide si contiene cada palabra buscada, en cualquier orden, en su texto o su detalle. */
const coincide = (opcion: SelectOption, busqueda: string) => {
  const palabras = normalizar(busqueda).split(/\s+/).filter(Boolean);
  const texto = normalizar(
    `${typeof opcion.label === 'string' ? opcion.label : ''} ${opcion.detalle ?? ''}`,
  );
  return palabras.every((palabra) => texto.includes(palabra));
};

type SelectFieldProps = FieldWrapperPassThroughProps &
  Omit<React.SelectHTMLAttributes<HTMLSelectElement>, 'children'> & {
    options: SelectOption[];
    placeholder?: string;
    /** Campo opcional: agrega el placeholder como primera opción para poder volver a "sin valor". */
    vaciable?: boolean;
    /**
     * Para listas largas (por ejemplo, docentes): al abrirse, el campo se vuelve un buscador que filtra las opciones
     * por su texto y su detalle, sin tildes ni mayúsculas. El texto es el placeholder del buscador.
     */
    buscable?: string;
    className?: string;
    wrapperClassName?: string;
    registration?: Partial<UseFormRegisterReturn>;
  };

// La lista se dibuja fuera del campo (en el <body>) con `position: fixed`: así flota sobre cualquier contenedor, aunque
// tenga `overflow` (un modal, un cajón, una tarjeta con scroll), sin empujar su contenido ni agregarle scroll.
const ALTO_MAXIMO_LISTA = 256; // 16 rem (antes `max-h-64`)
const ALTO_ESTIMADO_OPCION = 44;
const SEPARACION = 4;
const MARGEN_DE_PANTALLA = 8;

type PosicionLista = {
  left: number;
  width: number;
  top?: number;
  bottom?: number;
  maxHeight: number;
};

const unirRefs =
  <T,>(...refs: (React.Ref<T> | undefined)[]) =>
  (el: T | null) => {
    refs.forEach((r) => {
      if (typeof r === 'function') r(el);
      else if (r) (r as React.MutableRefObject<T | null>).current = el;
    });
  };

// Figma > Componentes > Select + Dropdown Item List / Dropdown Item (Size = Medium).
// El <select> nativo sigue en el formulario (oculto) para que react-hook-form, `value` y `onChange`
// funcionen igual; encima se dibuja el botón y la lista de Figma, porque la lista nativa no se puede estilizar.
export const Select = React.forwardRef<HTMLSelectElement, SelectFieldProps>(
  (
    {
      label,
      hint,
      options,
      error,
      className,
      wrapperClassName,
      placeholder,
      vaciable,
      buscable,
      registration,
      disabled,
      ...props
    },
    ref,
  ) => {
    // En la lista visible, "sin valor" va primero y es elegible; el valor vacío no es una opción real.
    const todas: SelectOption[] =
      vaciable && placeholder
        ? [{ label: placeholder, value: '' }, ...options]
        : options;
    const [busqueda, setBusqueda] = React.useState('');
    // Con buscador, la lista muestra solo lo que coincide; los índices (`activo`) son de esta lista filtrada.
    const items = busqueda
      ? todas.filter((opcion) => coincide(opcion, busqueda))
      : todas;
    const buscador = React.useRef<HTMLInputElement>(null);
    // Controlado y sin valor: `value` existe y no corresponde a ninguna opción (por ejemplo, '').
    const sinValor =
      props.value !== undefined &&
      !options.some((o) => String(o.value) === String(props.value));
    const nativo = React.useRef<HTMLSelectElement | null>(null);
    const contenedor = React.useRef<HTMLDivElement>(null);
    const boton = React.useRef<HTMLButtonElement>(null);
    const lista = React.useRef<HTMLUListElement>(null);
    const id = React.useId();
    const [abierto, setAbierto] = React.useState(false);
    const [activo, setActivo] = React.useState(0);
    const [valor, setValor] = React.useState('');
    const [posicion, setPosicion] = React.useState<PosicionLista | null>(null);

    // Al cerrar se borra la búsqueda y, si el buscador tenía el foco, vuelve al campo.
    const cerrar = React.useCallback((devolverFoco = true) => {
      const conFoco = document.activeElement === buscador.current;
      setAbierto(false);
      setBusqueda('');
      if (devolverFoco && conFoco)
        requestAnimationFrame(() => boton.current?.focus());
    }, []);

    // El valor puede cambiar por fuera (reset, setValue, prop `value`): se lee del <select> en cada render.
    // Va sin dependencias a propósito; el if evita el bucle.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    React.useLayoutEffect(() => {
      const actual = nativo.current?.value ?? '';
      if (actual !== valor) setValor(actual);
    });

    // Coloca la lista pegada al campo: abajo y, si no cabe y arriba hay más sitio, hacia arriba. Sigue al campo si la
    // ventana cambia de tamaño o algún contenedor se desplaza.
    const medir = React.useCallback(() => {
      const campo = boton.current;
      if (!campo) return;
      const r = campo.getBoundingClientRect();
      const abajo =
        window.innerHeight - r.bottom - SEPARACION - MARGEN_DE_PANTALLA;
      const arriba = r.top - SEPARACION - MARGEN_DE_PANTALLA;
      const necesario = Math.min(
        ALTO_MAXIMO_LISTA,
        lista.current?.scrollHeight ?? items.length * ALTO_ESTIMADO_OPCION + 8,
      );
      const haciaArriba = abajo < necesario && arriba > abajo;
      setPosicion({
        left: r.left,
        width: r.width,
        maxHeight: Math.max(
          ALTO_ESTIMADO_OPCION,
          Math.min(ALTO_MAXIMO_LISTA, haciaArriba ? arriba : abajo),
        ),
        ...(haciaArriba
          ? { bottom: window.innerHeight - r.top + SEPARACION }
          : { top: r.bottom + SEPARACION }),
      });
    }, [items.length]);

    React.useLayoutEffect(() => {
      if (!abierto) {
        setPosicion(null);
        return;
      }
      medir();
      window.addEventListener('resize', medir);
      window.addEventListener('scroll', medir, true);
      return () => {
        window.removeEventListener('resize', medir);
        window.removeEventListener('scroll', medir, true);
      };
    }, [abierto, medir]);

    React.useEffect(() => {
      if (!abierto) return;
      const alClickFuera = (e: MouseEvent) => {
        const destino = e.target as Node;
        // La lista vive fuera del campo: un clic en ella tampoco es "fuera".
        if (
          !contenedor.current?.contains(destino) &&
          !lista.current?.contains(destino)
        )
          cerrar(false);
      };
      document.addEventListener('mousedown', alClickFuera);
      return () => document.removeEventListener('mousedown', alClickFuera);
    }, [abierto, cerrar]);

    // La lista cuelga del <body>, fuera de un modal de Radix, que bloquea la rueda y el gesto táctil fuera de él (así
    // la página de atrás no se mueve). Sin esto la lista no se podría desplazar dentro de un modal: sus eventos de
    // desplazamiento no suben hasta ese bloqueo, y la lista se desplaza como siempre.
    const hayLista = abierto && posicion !== null;
    React.useEffect(() => {
      const elemento = lista.current;
      if (!hayLista || !elemento) return;
      const noSubir = (e: Event) => e.stopPropagation();
      elemento.addEventListener('wheel', noSubir, { passive: true });
      elemento.addEventListener('touchmove', noSubir, { passive: true });
      return () => {
        elemento.removeEventListener('wheel', noSubir);
        elemento.removeEventListener('touchmove', noSubir);
      };
    }, [hayLista]);

    React.useEffect(() => {
      if (abierto && posicion)
        lista.current
          ?.querySelector(`[data-indice="${activo}"]`)
          ?.scrollIntoView?.({ block: 'nearest' });
    }, [abierto, activo, posicion]);

    const elegido = options.find((o) => String(o.value) === valor);

    const abrir = (textoInicial = '') => {
      if (disabled) return;
      const i = textoInicial
        ? 0
        : todas.findIndex((o) => String(o.value) === valor);
      setBusqueda(textoInicial);
      setActivo(i < 0 ? 0 : i);
      setAbierto(true);
    };

    const elegir = (opcion: SelectOption) => {
      if (opcion.disabled) return;
      const select = nativo.current;
      if (select) {
        select.value = String(opcion.value);
        // Dispara el mismo evento que el <select> nativo: lo reciben register() y onChange.
        select.dispatchEvent(new Event('change', { bubbles: true }));
        setValor(select.value);
      }
      cerrar();
    };

    // El buscador ocupa el lugar del botón: recibe el foco apenas aparece.
    const conBuscador = abierto && !!buscable;
    React.useLayoutEffect(() => {
      if (conBuscador) buscador.current?.focus();
    }, [conBuscador]);

    // Escape cierra solo la lista. Se escucha en la captura de `window`, antes que un modal de Radix (que escucha en
    // `document`), para que no cierre también el modal.
    React.useEffect(() => {
      if (!abierto) return;
      const alEscape = (e: KeyboardEvent) => {
        if (e.key !== 'Escape') return;
        e.stopPropagation();
        e.preventDefault();
        cerrar();
      };
      window.addEventListener('keydown', alEscape, true);
      return () => window.removeEventListener('keydown', alEscape, true);
    }, [abierto, cerrar]);

    // La opción habilitada más cercana en esa dirección; si no hay, se queda donde está.
    const vecina = (desde: number, paso: 1 | -1) => {
      for (let i = desde + paso; i >= 0 && i < items.length; i += paso) {
        if (!items[i].disabled) return i;
      }
      return desde;
    };

    const alTeclear = (e: React.KeyboardEvent) => {
      if (!abierto) {
        if (['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(e.key)) {
          e.preventDefault();
          abrir();
        } else if (
          buscable &&
          e.key.length === 1 &&
          !e.ctrlKey &&
          !e.metaKey &&
          !e.altKey
        ) {
          // Escribir sobre el campo cerrado abre el buscador con esa letra.
          e.preventDefault();
          abrir(e.key);
        }
        return;
      }
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setActivo((i) => vecina(i, 1));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setActivo((i) => vecina(i, -1));
      } else if (e.key === 'Enter' || (e.key === ' ' && !conBuscador)) {
        // Con buscador, el espacio se escribe: solo Enter elige.
        e.preventDefault();
        if (items[activo]) elegir(items[activo]);
      } else if (e.key === 'Tab') {
        cerrar(false);
      }
    };

    return (
      <FieldWrapper hint={hint} error={error} className={wrapperClassName}>
        <div ref={contenedor} className="relative">
          <select
            tabIndex={-1}
            className="sr-only"
            aria-invalid={!!error}
            disabled={disabled}
            {...registration}
            {...props}
            ref={unirRefs(ref, nativo, registration?.ref)}
          >
            {/* Un campo controlado "sin valor" (value="" o uno que no es de ninguna opción) necesita una opción vacía:
                sin ella, React elige la primera opción y el campo nunca puede quedar vacío. Sin placeholder va oculta
                y deshabilitada. Un campo sin controlar (react-hook-form) no la lleva: sigue como siempre. */}
            {(placeholder || sinValor) && (
              <option value="" disabled={!vaciable} hidden={!placeholder}>
                {placeholder}
              </option>
            )}
            {options.map(({ label, value, disabled }) => (
              <option key={String(value)} value={value} disabled={disabled}>
                {label}
              </option>
            ))}
          </select>
          {conBuscador && (
            // Va dentro del campo (no en la lista flotante): un modal de Radix devuelve el foco a su contenido si se
            // va a un elemento fuera de él.
            <input
              ref={buscador}
              type="text"
              role="combobox"
              aria-label={buscable}
              aria-autocomplete="list"
              aria-expanded
              aria-controls={id}
              aria-activedescendant={
                items[activo] ? `${id}-${activo}` : undefined
              }
              autoComplete="off"
              placeholder={buscable}
              value={busqueda}
              onChange={(e) => {
                const texto = e.target.value;
                const filtradas = texto
                  ? todas.filter((opcion) => coincide(opcion, texto))
                  : todas;
                setBusqueda(texto);
                setActivo(
                  Math.max(
                    0,
                    filtradas.findIndex((o) => !o.disabled),
                  ),
                );
              }}
              onKeyDown={alTeclear}
              className={cn(
                fieldClassName(!!error),
                'absolute inset-x-0 top-0 h-11 border-stroke-focus pr-10 ring-2 ring-deep-blue-100',
              )}
            />
          )}
          <button
            ref={boton}
            type="button"
            disabled={disabled}
            tabIndex={conBuscador ? -1 : undefined}
            aria-hidden={conBuscador || undefined}
            role="combobox"
            aria-haspopup="listbox"
            aria-expanded={abierto}
            aria-controls={abierto ? id : undefined}
            aria-activedescendant={abierto ? `${id}-${activo}` : undefined}
            onClick={() => (abierto ? cerrar() : abrir())}
            onKeyDown={alTeclear}
            // react-hook-form busca el campo por el name del destino: va el <select> nativo, no el botón.
            onBlur={() =>
              registration?.onBlur?.({ target: nativo.current, type: 'blur' })
            }
            className={cn(
              fieldClassName(!!error),
              'flex h-11 items-center pr-10 text-left',
              abierto && 'border-stroke-focus ring-2 ring-deep-blue-100',
              !elegido && 'text-content-placeholder',
              className,
            )}
          >
            <span className="truncate">{elegido?.label ?? placeholder}</span>
          </button>
          {label && (
            // Sin elegir nada, cerrado y sin placeholder, la etiqueta descansa dentro como el placeholder.
            <EtiquetaFlotante
              error={!!error}
              reposo={!elegido && !abierto && !placeholder}
            >
              {label}
            </EtiquetaFlotante>
          )}
          <ChevronDown
            className={cn(
              'pointer-events-none absolute right-3 top-[22px] size-4 -translate-y-1/2 text-content-tertiary transition-transform',
              abierto && 'rotate-180',
            )}
            aria-hidden="true"
          />
          {abierto &&
            posicion &&
            createPortal(
              <ul
                ref={lista}
                id={id}
                role="listbox"
                // z-[60]: por encima de los modales (z-50). `pointer-events: auto` porque un modal de Radix deja el
                // <body> sin eventos de puntero y esta lista, que cuelga del <body>, tiene que seguir respondiendo.
                style={{ ...posicion, pointerEvents: 'auto' }}
                className="fixed z-[60] overflow-y-auto rounded-lg border border-stroke-secondary bg-surface-primary p-1 shadow-card-elevation"
              >
                {items.map((opcion, i) => {
                  const seleccionada = String(opcion.value) === valor;
                  return (
                    // El teclado se maneja en el botón (patrón listbox con aria-activedescendant).
                    // eslint-disable-next-line jsx-a11y/click-events-have-key-events
                    <li
                      key={String(opcion.value)}
                      id={`${id}-${i}`}
                      role="option"
                      aria-selected={seleccionada}
                      aria-disabled={opcion.disabled || undefined}
                      data-indice={i}
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => elegir(opcion)}
                      onMouseEnter={() => !opcion.disabled && setActivo(i)}
                      className={cn(
                        'flex items-center gap-2 rounded px-2 py-3 text-label-2 text-content-secondary',
                        opcion.disabled
                          ? 'cursor-not-allowed text-content-disabled-alt'
                          : 'cursor-pointer',
                        i === activo &&
                          !opcion.disabled &&
                          'bg-surface-primary-hover text-content-primary',
                      )}
                    >
                      <span className="min-w-0 flex-1">
                        {opcion.label}
                        {opcion.detalle && (
                          <span className="mt-0.5 block text-body-3 text-content-tertiary">
                            {opcion.detalle}
                          </span>
                        )}
                      </span>
                      {seleccionada && (
                        <Check
                          className="size-4 shrink-0 text-content-accent-primary"
                          aria-hidden="true"
                        />
                      )}
                    </li>
                  );
                })}
                {items.length === 0 && (
                  <li
                    role="presentation"
                    className="px-2 py-3 text-body-3 text-content-tertiary"
                  >
                    Ninguna opción coincide con «{busqueda}».
                  </li>
                )}
              </ul>,
              document.body,
            )}
        </div>
      </FieldWrapper>
    );
  },
);
Select.displayName = 'Select';
