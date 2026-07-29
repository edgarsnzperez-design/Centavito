import type { ReactNode } from 'react';
import type { Porcion } from '../dominio/calculos';
import { gradienteDona } from '../dominio/calculos';

/**
 * La dona del diseño no es un gráfico: es un círculo con `conic-gradient` y
 * otro círculo encima que hace el agujero. Se conserva tal cual porque así no
 * hace falta ninguna librería de gráficas y el resultado es idéntico al video.
 */
export function Dona({
  porciones,
  tam,
  hueco,
  children,
}: {
  porciones: Porcion[];
  /** Diámetro exterior. 112 en Inicio, 198 en Reportes. */
  tam: number;
  /** Diámetro del agujero. 70 en Inicio, 132 en Reportes. */
  hueco: number;
  children?: ReactNode;
}) {
  const vacia = porciones.every((p) => p.monto <= 0);

  return (
    <div
      role="img"
      aria-label={
        vacia
          ? 'Sin gastos registrados'
          : `Reparto del gasto: ${porciones.map((p) => `${p.nombre} ${p.pct}%`).join(', ')}`
      }
      style={{
        width: tam,
        height: tam,
        borderRadius: 999,
        flex: 'none',
        background: gradienteDona(porciones),
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <div
        style={{
          width: hueco,
          height: hueco,
          borderRadius: 999,
          background: 'var(--color-neutral-100)',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        {children}
      </div>
    </div>
  );
}
