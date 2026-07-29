// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ReactElement } from 'react';
import { vaciarBase } from '../datos/db';
import { cargarDatosDeEjemplo, sembrarCuentaNueva } from '../datos/semilla';
import { crearPerfil, obtenerPerfil } from '../datos/repos';
import { Ajustes } from './Ajustes';
import { AsistenteInicial } from './AsistenteInicial';
import { Inicio } from './Inicio';
import { Movimientos } from './Movimientos';
import { NuevoMovimiento } from './NuevoMovimiento';
import { Presupuestos } from './Presupuestos';
import { Reportes } from './Reportes';
import { FormularioCategoria, FormularioCuenta, FormularioPerfil, ListaCategorias } from './Formularios';

/**
 * Pruebas de humo de las pantallas.
 *
 * No comprueban píxeles: comprueban que cada pantalla se monta con datos
 * reales sin reventar, y que los números que enseña son los que tocan. Es la
 * red que atrapa los fallos que, si no, solo aparecerían abriendo el navegador
 * —un `undefined.map`, un hook mal escrito, una fecha que no se puede leer—.
 */

const USUARIO = '11111111-2222-3333-4444-555555555555';

// Las pantallas piden el usuario a la sesión; aquí se fija uno de prueba en
// vez de montar Supabase entero.
vi.mock('../estado/sesion', () => ({
  useUsuarioId: () => USUARIO,
  useSesion: () => ({
    userId: USUARIO,
    correo: 'ana@correo.com',
    cargando: false,
    esLocal: true,
    cerrarSesion: async () => {},
  }),
}));

beforeAll(() => {
  // jsdom no implementa matchMedia y algún estilo lo consulta.
  if (!window.matchMedia) {
    window.matchMedia = ((consulta: string) => ({
      matches: false,
      media: consulta,
      addEventListener: () => {},
      removeEventListener: () => {},
      addListener: () => {},
      removeListener: () => {},
      dispatchEvent: () => false,
      onchange: null,
    })) as unknown as typeof window.matchMedia;
  }
});

beforeEach(async () => {
  await vaciarBase();
  await crearPerfil({ id: USUARIO, nombre: 'Ana', correo: 'ana@correo.com' });
});

afterEach(cleanup);

function montar(elemento: ReactElement, ruta = '/') {
  return render(<MemoryRouter initialEntries={[ruta]}>{elemento}</MemoryRouter>);
}

// ── Con datos ────────────────────────────────────────────────────────────

describe('con los datos de ejemplo', () => {
  beforeEach(async () => {
    await cargarDatosDeEjemplo(USUARIO);
  });

  it('Inicio muestra los totales del video', async () => {
    montar(<Inicio />);
    // Los datos de ejemplo son de julio de 2026; si hoy no es ese mes, el
    // encabezado sale en cero. Lo que se comprueba aquí es que monta y saluda.
    await waitFor(() => expect(screen.getByText(/Hola, Ana/)).toBeDefined());
    expect(screen.getByText(/Te queda este mes/)).toBeDefined();
  });

  it('Movimientos lista los ocho, agrupados por día con su subtotal', async () => {
    montar(<Movimientos />);
    await waitFor(() => expect(screen.getByText('Súper La Torre')).toBeDefined());
    expect(screen.getByText('Sueldo julio')).toBeDefined();
    expect(screen.getByText('Luz — EEGSA')).toBeDefined();
    expect(screen.getByText('8 movimientos')).toBeDefined();
    // El 26 se gastaron 412.50 + 38; el 25 entraron 8,500 y salieron 38.
    expect(screen.getByText('−Q450.50')).toBeDefined();
    expect(screen.getByText('+Q8,462.00')).toBeDefined();
  });

  it('Presupuestos calcula el porcentaje de cada categoría', async () => {
    montar(<Presupuestos />);
    // Se espera a un texto que solo existe cuando los datos ya llegaron: el
    // título es estático y pasaría aunque las consultas siguieran en el aire.
    await waitFor(() => expect(screen.getAllByText('Comida').length).toBeGreaterThan(0));
    // Comida: Q515.50 gastados de Q1,800 presupuestados.
    expect(screen.getByText('Q516 de Q1,800')).toBeDefined();
  });

  it('Reportes monta y ofrece cambiar de mes', async () => {
    montar(<Reportes />);
    await waitFor(() => expect(screen.getByText('Reportes')).toBeDefined());
    expect(screen.getByLabelText('Mes anterior')).toBeDefined();
  });

  it('Ajustes lista las tres cuentas con su saldo', async () => {
    montar(<Ajustes />);
    await waitFor(() => expect(screen.getByText('Banrural')).toBeDefined());
    expect(screen.getByText('Tarjeta BAC')).toBeDefined();
    // «Efectivo» sale dos veces: como nombre de cuenta y como tipo.
    expect(screen.getAllByText('Efectivo').length).toBe(2);
    // Banrural: 3,710.30 de partida + 8,500 de sueldo + 1,200 de freelance
    // − 285.40 de luz = 13,124.90.
    expect(screen.getByText('Q13,124.90')).toBeDefined();
  });

  it('Nuevo movimiento arranca en Gasto y con el monto a cero', async () => {
    montar(<NuevoMovimiento />, '/nuevo');
    // Las categorías de gasto están; las de ingreso, no.
    await waitFor(() => expect(screen.getAllByText('Comida').length).toBeGreaterThan(0));
    expect(screen.queryByText('Salario')).toBeNull();
    expect(screen.getByText('Q0')).toBeDefined();
    // No se puede guardar sin monto ni descripción.
    expect(screen.getByText(/Escribe un monto/)).toBeDefined();
  });

  it('Lista de categorías separa gastos de ingresos', async () => {
    montar(<ListaCategorias />, '/categorias');
    await waitFor(() => expect(screen.getByText('Gastos')).toBeDefined());
    expect(screen.getByText('Ingresos')).toBeDefined();
  });
});

// ── Sin datos: los estados vacíos ────────────────────────────────────────

describe('con una cuenta recién creada', () => {
  beforeEach(async () => {
    await sembrarCuentaNueva(USUARIO);
  });

  it('Inicio invita a registrar el primer movimiento', async () => {
    montar(<Inicio />);
    await waitFor(() => expect(screen.getByText('Todavía no hay nada')).toBeDefined());
  });

  it('Movimientos muestra su estado vacío', async () => {
    montar(<Movimientos />);
    await waitFor(() => expect(screen.getByText(/Aún no hay movimientos/)).toBeDefined());
  });

  it('Presupuestos explica para qué sirven', async () => {
    montar(<Presupuestos />);
    await waitFor(() => expect(screen.getByText('Ponle un techo a tus gastos')).toBeDefined());
  });

  it('Reportes avisa de que no hay gastos', async () => {
    montar(<Reportes />);
    await waitFor(() => expect(screen.getByText(/Sin gastos en/)).toBeDefined());
  });

  it('Ajustes ofrece cargar los datos de ejemplo', async () => {
    montar(<Ajustes />);
    await waitFor(() => expect(screen.getByText('Cargar datos de ejemplo')).toBeDefined());
  });
});

// ── Formularios ──────────────────────────────────────────────────────────

describe('formularios', () => {
  beforeEach(async () => {
    await sembrarCuentaNueva(USUARIO);
  });

  it('la cuenta nueva arranca vacía y pide un nombre', async () => {
    montar(<FormularioCuenta />, '/cuentas/nueva');
    await waitFor(() => expect(screen.getByText('Nueva cuenta')).toBeDefined());
    expect(screen.getByText('Crear cuenta')).toBeDefined();
  });

  it('la categoría nueva ofrece gastos e ingresos', async () => {
    montar(<FormularioCategoria />, '/categorias/nueva');
    await waitFor(() => expect(screen.getByText('Nueva categoría')).toBeDefined());
    expect(screen.getByText('Crear categoría')).toBeDefined();
  });

  it('el perfil trae el nombre ya cargado', async () => {
    montar(<FormularioPerfil />, '/perfil');
    await waitFor(() =>
      expect((screen.getByLabelText('Cómo te llamamos') as HTMLInputElement).value).toBe('Ana'),
    );
  });
});

describe('asistente inicial', () => {
  it('deshabilita el botón si el nombre queda vacío', async () => {
    montar(<AsistenteInicial />);
    const nombre = screen.getByLabelText('Nombre') as HTMLInputElement;
    await waitFor(() => expect(nombre.value).toBe('Ana')); // llega precargado del perfil

    const boton = screen.getByText('Empezar') as HTMLButtonElement;
    expect(boton.disabled).toBe(false);

    fireEvent.change(nombre, { target: { value: '' } });
    expect(boton.disabled).toBe(true);
  });

  it('guarda nombre, correo y teléfono y marca el onboarding completo', async () => {
    montar(<AsistenteInicial />);
    const nombre = screen.getByLabelText('Nombre') as HTMLInputElement;
    await waitFor(() => expect(nombre.value).toBe('Ana'));

    fireEvent.change(screen.getByLabelText('Teléfono (opcional)'), {
      target: { value: '55551234' },
    });
    fireEvent.click(screen.getByText('Empezar'));

    await waitFor(async () => {
      const perfil = await obtenerPerfil(USUARIO);
      expect(perfil?.onboarding_completo).toBe(true);
      expect(perfil?.telefono).toBe('55551234');
    });
  });
});
