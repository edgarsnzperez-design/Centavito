import { Link, useLocation, useNavigate } from 'react-router-dom';
import { IconoAjustes, IconoBarras, IconoInicio, IconoLista, IconoMas } from './Iconos';

/**
 * Los cinco destinos del diseño: Inicio · Movs. · (+) · Reportes · Ajustes.
 *
 * Presupuestos y Exportar no tienen pestaña propia: se abren desde «Ver todos»
 * en Inicio y desde Ajustes. Mientras estás en ellas se mantiene encendida la
 * pestaña de la que colgaban, que es como lo muestra el diseño.
 */
const DESTINOS = [
  { ruta: '/', etiqueta: 'Inicio', Icono: IconoInicio, tambien: ['/presupuestos'] },
  { ruta: '/movimientos', etiqueta: 'Movs.', Icono: IconoLista, tambien: [] },
  { ruta: '/reportes', etiqueta: 'Reportes', Icono: IconoBarras, tambien: [] },
  { ruta: '/ajustes', etiqueta: 'Ajustes', Icono: IconoAjustes, tambien: ['/exportar'] },
] as const;

function estaActivo(actual: string, destino: (typeof DESTINOS)[number]) {
  if (destino.ruta === '/') return actual === '/' || destino.tambien.some((r) => actual === r);
  return actual === destino.ruta || destino.tambien.some((r) => actual.startsWith(r));
}

export function BarraPestanas() {
  const navegar = useNavigate();
  const { pathname } = useLocation();

  const opcion = (destino: (typeof DESTINOS)[number]) => {
    const activo = estaActivo(pathname, destino);
    return (
      <Link
        key={destino.ruta}
        to={destino.ruta}
        className="barra__opcion"
        aria-current={activo ? 'page' : undefined}
      >
        <destino.Icono />
        <span>{destino.etiqueta}</span>
      </Link>
    );
  };

  return (
    <nav className="barra" aria-label="Navegación principal">
      {opcion(DESTINOS[0])}
      {opcion(DESTINOS[1])}

      <div className="barra__centro">
        <button
          type="button"
          className="barra__fab"
          onClick={() => navegar('/nuevo')}
          aria-label="Registrar movimiento"
        >
          <IconoMas color="#f5ead8" />
        </button>
      </div>

      {opcion(DESTINOS[2])}
      {opcion(DESTINOS[3])}
    </nav>
  );
}
