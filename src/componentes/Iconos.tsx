/**
 * Los paths salen tal cual del documento de diseño. El color se hereda por
 * `stroke: currentColor` o se fija desde CSS, según dónde se use el icono.
 */

type Props = {
  tam?: number;
  className?: string;
};

const base = (tam: number) => ({
  width: tam,
  height: tam,
  viewBox: '0 0 24 24',
  fill: 'none' as const,
  strokeWidth: 2.75,
  strokeLinecap: 'round' as const,
});

export function IconoInicio({ tam = 23, className }: Props) {
  return (
    <svg {...base(tam)} strokeLinejoin="round" className={className}>
      <path d="M3 10.5 12 3l9 7.5V21H3z" />
    </svg>
  );
}

export function IconoLista({ tam = 23, className }: Props) {
  return (
    <svg {...base(tam)} className={className}>
      <path d="M5 7h14M5 12h14M5 17h9" />
    </svg>
  );
}

export function IconoBarras({ tam = 23, className }: Props) {
  return (
    <svg {...base(tam)} className={className}>
      <path d="M5 20V11M12 20V5M19 20v-6" />
    </svg>
  );
}

export function IconoAjustes({ tam = 23, className }: Props) {
  return (
    <svg {...base(tam)} className={className}>
      <circle cx="12" cy="12" r="3.2" />
      <path d="M12 3v2.4M12 18.6V21M3 12h2.4M18.6 12H21M5.6 5.6l1.7 1.7M16.7 16.7l1.7 1.7M18.4 5.6l-1.7 1.7M7.3 16.7l-1.7 1.7" />
    </svg>
  );
}

export function IconoMas({ tam = 24, className, color }: Props & { color?: string }) {
  return (
    <svg {...base(tam)} strokeWidth={3} stroke={color} className={className}>
      <path d="M12 5v14M5 12h14" />
    </svg>
  );
}

export function IconoBuscar({ tam = 17, className }: Props) {
  return (
    <svg {...base(tam)} className={className}>
      <circle cx="11" cy="11" r="7" />
      <path d="M16.5 16.5 21 21" />
    </svg>
  );
}

export function IconoDescargar({ tam = 19, className }: Props) {
  return (
    <svg {...base(tam)} strokeLinejoin="round" className={className}>
      <path d="M12 4v11M7.5 11 12 15.5 16.5 11M5 19.5h14" />
    </svg>
  );
}

export function IconoChevron({ tam = 14, className }: Props) {
  return (
    <svg
      width={(tam * 8) / 14}
      height={tam}
      viewBox="0 0 24 24"
      fill="none"
      strokeWidth={3}
      strokeLinecap="round"
      className={className}
    >
      <path d="M9 5l7 7-7 7" />
    </svg>
  );
}

export function IconoChevronAbajo({ tam = 12, className }: Props) {
  return (
    <svg {...base(tam)} strokeWidth={3} className={className}>
      <path d="M6 9l6 6 6-6" />
    </svg>
  );
}

export function IconoPalomita({ tam = 13, className }: Props) {
  return (
    <svg {...base(tam)} strokeWidth={3.4} strokeLinejoin="round" className={className}>
      <path d="M5 12.5l4.5 4.5L19 7" />
    </svg>
  );
}

export function IconoAtras({ tam = 15, className }: Props) {
  return (
    <svg
      width={(tam * 9) / 15}
      height={tam}
      viewBox="0 0 24 24"
      fill="none"
      strokeWidth={3}
      strokeLinecap="round"
      className={className}
    >
      <path d="M15 5l-7 7 7 7" />
    </svg>
  );
}

export function IconoBasura({ tam = 18, className }: Props) {
  return (
    <svg {...base(tam)} strokeLinejoin="round" className={className}>
      <path d="M4 7h16M9.5 7V4.5h5V7M6.5 7l1 13h9l1-13M10 11v5M14 11v5" />
    </svg>
  );
}

export function IconoLapiz({ tam = 18, className }: Props) {
  return (
    <svg {...base(tam)} strokeLinejoin="round" className={className}>
      <path d="M4 20h4L20 8l-4-4L4 16z" />
    </svg>
  );
}

export function IconoBorrar({ tam = 22, className }: Props) {
  return (
    <svg {...base(tam)} strokeLinejoin="round" className={className}>
      <path d="M20 6H9.5L4 12l5.5 6H20z" />
      <path d="M13 10l4 4M17 10l-4 4" />
    </svg>
  );
}

export function IconoNube({ tam = 17, className }: Props) {
  return (
    <svg {...base(tam)} strokeLinejoin="round" className={className}>
      <path d="M7 18a4 4 0 0 1 0-8 5.5 5.5 0 0 1 10.6-1.4A3.8 3.8 0 0 1 17.5 18z" />
    </svg>
  );
}
