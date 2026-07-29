import { useCallback, useMemo, useState } from 'react';
import { IconoBorrar } from './Iconos';

/**
 * Teclado numérico propio.
 *
 * El diseño enseña el monto como un número grande en Caprasimo pero no incluye
 * forma de escribirlo. Se usa un teclado propio en vez del teclado del sistema
 * porque este último tapa media pantalla en el móvil y dejaría fuera de vista
 * las categorías y las cuentas, que es justo lo que hay que ver al registrar.
 */

const TECLAS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '.', '0', '⌫'] as const;

/**
 * Estado del monto como cadena, para que «1.5» no se convierta en «1.5» → 1.5
 * → «1.5» y se pierda el punto mientras se teclea.
 */
export function useMonto(inicial = 0) {
  const [texto, setTexto] = useState(() => (inicial > 0 ? String(inicial) : ''));

  const pulsar = useCallback((tecla: string) => {
    setTexto((actual) => {
      if (tecla === '⌫') return actual.slice(0, -1);

      if (tecla === '.') {
        if (actual.includes('.')) return actual;
        return actual === '' ? '0.' : `${actual}.`;
      }

      // Como mucho dos decimales.
      const punto = actual.indexOf('.');
      if (punto !== -1 && actual.length - punto > 2) return actual;

      // Nada de ceros a la izquierda: «0» + «5» debe dar «5», no «05».
      if (actual === '0') return tecla;

      // Tope defensivo para que no se pueda teclear un número absurdo.
      if (actual.replace('.', '').length >= 12) return actual;

      return actual + tecla;
    });
  }, []);

  const limpiar = useCallback(() => setTexto(''), []);

  /** Carga un monto existente, por ejemplo al abrir la hoja en modo edición. */
  const fijar = useCallback((valor: number) => {
    setTexto(valor > 0 ? String(valor) : '');
  }, []);

  const valor = texto === '' || texto === '.' ? 0 : Number(texto);
  const seguro = Number.isFinite(valor) ? valor : 0;

  // El objeto se memoiza para poder ponerlo en dependencias de efectos sin
  // provocar bucles de renderizado.
  return useMemo(
    () => ({ texto, valor: seguro, pulsar, limpiar, fijar, vacio: seguro === 0 }),
    [texto, seguro, pulsar, limpiar, fijar],
  );
}

/** Cómo se muestra el monto mientras se teclea, con separador de miles. */
export function montoEnPantalla(texto: string): string {
  if (texto === '') return 'Q0';
  const [enteros = '', decimales] = texto.split('.');
  const conComas = enteros === '' ? '0' : Number(enteros).toLocaleString('es-GT');
  return decimales === undefined ? `Q${conComas}` : `Q${conComas}.${decimales}`;
}

export function Teclado({ onTecla }: { onTecla: (tecla: string) => void }) {
  return (
    <div
      style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(3, 1fr)',
        gap: 8,
      }}
    >
      {TECLAS.map((tecla) => (
        <button
          key={tecla}
          type="button"
          className="limpio tecla"
          onClick={() => onTecla(tecla)}
          aria-label={tecla === '⌫' ? 'Borrar' : tecla}
        >
          {tecla === '⌫' ? (
            <IconoBorrar tam={22} className="tecla__icono" />
          ) : (
            tecla
          )}
        </button>
      ))}
    </div>
  );
}
