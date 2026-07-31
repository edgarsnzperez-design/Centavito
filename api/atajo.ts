/**
 * Endpoint para el Atajo de iPhone.
 *
 *   POST /api/atajo   registra un gasto o un ingreso
 *   GET  /api/atajo   devuelve las categorías y cuentas, para armar los menús
 *
 * Por qué existe: Atajos solo sabe hacer peticiones HTTP. No puede escribir
 * en el IndexedDB del navegador —que es donde vive la app— ni mantener viva
 * una sesión de Supabase, cuyo JWT caduca en una hora. Así que el Atajo manda
 * el movimiento aquí con un token largo y esta función lo escribe en Postgres
 * con la service_role.
 *
 * A partir de ahí no hay nada más que hacer: la bajada de src/sync pide cada
 * minuto «lo que cambió después de X» y recoge la fila sola, en todos los
 * dispositivos donde esté abierta la app.
 *
 * La interpretación de montos, fechas y nombres vive en src/atajos/entrada.ts
 * para que la cubran los tests; aquí solo queda el trato con la red y la base.
 */

import { createClient } from '@supabase/supabase-js';
import { createHash } from 'node:crypto';
import {
  buscarPorNombre,
  fechaDe,
  montoDe,
  texto,
  tipoDe,
  type FilaConNombre,
} from '../src/atajos/entrada.js';

/**
 * Las variables de entorno a veces llegan con un BOM al frente (queda pegado
 * cuando se copian desde un editor que guarda en UTF-8 con marca, como el
 * Bloc de notas de Windows). Un header HTTP no admite ese carácter — la API
 * de Headers lo rechaza con un error de ByteString bien distinto al del
 * problema real, así que conviene limpiarlo aquí antes de que llegue tan lejos.
 */
function limpiarEnv(valor: string | undefined): string | undefined {
  const limpio = valor?.replace(/^﻿/, '').trim();
  return limpio || undefined;
}

const URL_SUPABASE = limpiarEnv(process.env.SUPABASE_URL) ?? limpiarEnv(process.env.VITE_SUPABASE_URL);
const LLAVE_SERVICIO = limpiarEnv(process.env.SUPABASE_SERVICE_ROLE_KEY);

/**
 * Tope de peticiones por llave. Generoso a propósito: quien registra sus
 * gastos a mano no pasa de veinte o treinta al día, así que estos números no
 * los va a rozar nunca. Lo que cortan es el escenario feo —una llave
 * filtrada llenando la cuenta de basura— durante el rato que el usuario
 * tarda en darse cuenta y revocarla.
 *
 * Cuentan todas las peticiones, también los GET del catálogo. Un Atajo que
 * consulte el menú y luego registre gasta dos, y aun así caben doscientos
 * movimientos al día.
 */
const LIMITE_HORA = entero(process.env.ATAJO_LIMITE_HORA, 60);
const LIMITE_DIA = entero(process.env.ATAJO_LIMITE_DIA, 400);

interface Cuota {
  llave_id: string;
  usuario: string;
  permitido: boolean;
  motivo: string | null;
  espera_segundos: number;
}

interface Categoria extends FilaConNombre {
  tipo: string;
}

export async function GET(peticion: Request): Promise<Response> {
  return handler(peticion);
}

export async function POST(peticion: Request): Promise<Response> {
  return handler(peticion);
}

/**
 * Sin `export default`: cuando conviven un default y exports nombrados,
 * Vercel prefiere el default y lo invoca con la firma vieja `(req, res)`, que
 * rompe `new URL(peticion.url)` porque ahí `peticion.url` es solo la ruta.
 * GET/POST son el único punto de entrada; esto se exporta con nombre para
 * que las pruebas puedan llamarlo directo con un Request de verdad.
 */
export async function handler(peticion: Request): Promise<Response> {
  if (!URL_SUPABASE || !LLAVE_SERVICIO) {
    return json(500, {
      ok: false,
      error: 'El servidor no tiene configuradas SUPABASE_URL y SUPABASE_SERVICE_ROLE_KEY.',
    });
  }

  if (peticion.method !== 'POST' && peticion.method !== 'GET') {
    return json(405, { ok: false, error: 'Usa POST para registrar o GET para consultar.' });
  }

  let cuerpo: Record<string, unknown> = {};
  if (peticion.method === 'POST') {
    try {
      const crudo = await peticion.text();
      cuerpo = crudo ? (JSON.parse(crudo) as Record<string, unknown>) : {};
    } catch {
      return json(400, { ok: false, error: 'El cuerpo no es JSON válido.' });
    }
  }

  const url = new URL(peticion.url);
  const token = tokenDe(peticion, cuerpo, url);
  if (!token) return json(401, { ok: false, error: 'Falta el token.' });

  const supabase = clienteDeServicio(URL_SUPABASE, LLAVE_SERVICIO);

  // ── Resolver la llave y consumir cuota, en un solo paso ────────────
  //
  // Va junto porque separarlo abriría una carrera: dos peticiones a la vez
  // leerían el mismo contador y el límite se saltaría solo. La función de
  // Postgres lo hace bajo `for update` (ver 0003_limite_atajos.sql).
  const hash = createHash('sha256').update(token, 'utf8').digest('hex');

  const { data, error: errorCuota } = await supabase.rpc('consumir_llave_atajo', {
    p_hash: hash,
    p_limite_hora: LIMITE_HORA,
    p_limite_dia: LIMITE_DIA,
  });

  if (errorCuota) return json(500, { ok: false, error: errorCuota.message });

  const cuota = (data as Cuota[] | null)?.[0];

  // Cero filas es token inexistente o revocado, y se contestan igual: decir
  // «existe pero está revocado» confirmaría que alguna vez fue válido.
  //
  // No hace falta comparar en tiempo constante: se busca por igualdad exacta
  // sobre un índice único y lo comparado es el SHA-256, no el token. Nadie
  // puede acercarse a un hash válido midiendo respuestas sin controlar la
  // preimagen.
  if (!cuota) {
    return json(401, { ok: false, error: 'Token no válido o revocado.' });
  }

  if (!cuota.permitido) {
    const espera = Math.max(1, cuota.espera_segundos);
    return json(
      429,
      {
        ok: false,
        error:
          cuota.motivo === 'hora'
            ? `Llegaste al límite de ${LIMITE_HORA} peticiones por hora. Vuelve a intentar en ${minutos(espera)}.`
            : `Llegaste al límite de ${LIMITE_DIA} peticiones por día. Vuelve a intentar en ${minutos(espera)}.`,
        espera_segundos: espera,
      },
      // Atajos no la respeta sola, pero cualquier otro cliente sí, y deja
      // constancia legible de cuándo se abre la ventana.
      { 'retry-after': String(espera) },
    );
  }

  const userId = cuota.usuario;

  // ── GET: catálogo para los menús del Atajo ─────────────────────────
  if (peticion.method === 'GET') {
    const [categorias, cuentas] = await Promise.all([
      categoriasDe(supabase, userId),
      cuentasDe(supabase, userId),
    ]);

    return json(200, {
      ok: true,
      categorias: {
        gasto: categorias.filter((c) => c.tipo === 'gasto').map((c) => c.nombre),
        ingreso: categorias.filter((c) => c.tipo === 'ingreso').map((c) => c.nombre),
      },
      cuentas: cuentas.map((c) => c.nombre),
    });
  }

  // ── POST: registrar el movimiento ──────────────────────────────────
  const tipo = tipoDe(cuerpo.tipo);
  if (!tipo) {
    return json(400, { ok: false, error: 'El campo «tipo» tiene que ser «gasto» o «ingreso».' });
  }

  const monto = montoDe(cuerpo.monto ?? url.searchParams.get('monto'));
  if (monto === null) {
    return json(400, { ok: false, error: 'El campo «monto» no es un número válido.' });
  }
  if (monto <= 0) {
    return json(400, { ok: false, error: 'El monto tiene que ser mayor que cero.' });
  }

  const fecha = fechaDe(cuerpo.fecha ?? url.searchParams.get('fecha'));
  if (!fecha) return json(400, { ok: false, error: 'La fecha tiene que ser AAAA-MM-DD.' });

  // Categoría y cuenta se buscan por nombre, que es lo único que el Atajo
  // puede ofrecer cómodamente en un menú. Si no cuadra ninguna, el movimiento
  // entra igual sin categoría: perder el registro por no acertar el nombre
  // sería el peor resultado posible.
  const [categorias, cuentas] = await Promise.all([
    categoriasDe(supabase, userId, tipo),
    cuentasDe(supabase, userId),
  ]);

  const categoria = buscarPorNombre(categorias, cuerpo.categoria ?? url.searchParams.get('categoria'));
  const cuenta = buscarPorNombre(cuentas, cuerpo.cuenta ?? url.searchParams.get('cuenta')) ?? cuentas[0];

  const titulo =
    texto(cuerpo.titulo ?? url.searchParams.get('titulo')) || categoria?.nombre || (tipo === 'gasto' ? 'Gasto' : 'Ingreso');

  const instante = new Date().toISOString();
  const id = crypto.randomUUID();

  const { error: errorInsercion } = await supabase.from('movimientos').insert({
    id,
    user_id: userId,
    fecha,
    titulo,
    nota: texto(cuerpo.nota) || null,
    tipo,
    categoria_id: categoria?.id ?? null,
    cuenta_id: cuenta?.id ?? null,
    monto,
    creado_en: instante,
    actualizado_en: instante,
    borrado_en: null,
  });

  if (errorInsercion) return json(500, { ok: false, error: errorInsercion.message });

  // `ultimo_uso_en` ya lo puso consumir_llave_atajo: es parte del mismo acto
  // de usar la llave y no merece un viaje aparte.

  const etiqueta = tipo === 'gasto' ? 'Gasto' : 'Ingreso';
  return json(200, {
    ok: true,
    id,
    mensaje:
      `${etiqueta} de Q${monto.toFixed(2)} — ${titulo}` +
      (categoria ? ` · ${categoria.nombre}` : '') +
      (cuenta ? ` · ${cuenta.nombre}` : ''),
  });
}

// ── Consultas ────────────────────────────────────────────────────────

/**
 * El cliente se crea aquí y el tipo se deriva de esta misma función. Escribir
 * `ReturnType<typeof createClient>` a pelo da una instanciación genérica
 * distinta de la que sale de la llamada real, y los tipos dejan de casar.
 */
function clienteDeServicio(url: string, llave: string) {
  return createClient(url, llave, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

type Cliente = ReturnType<typeof clienteDeServicio>;

async function categoriasDe(
  supabase: Cliente,
  userId: string,
  tipo?: string,
): Promise<Categoria[]> {
  let consulta = supabase
    .from('categorias')
    .select('id, nombre, tipo')
    .eq('user_id', userId)
    .is('borrado_en', null)
    .eq('archivada', false)
    .order('orden');

  if (tipo) consulta = consulta.eq('tipo', tipo);

  const { data } = await consulta;
  return (data ?? []) as unknown as Categoria[];
}

async function cuentasDe(supabase: Cliente, userId: string): Promise<FilaConNombre[]> {
  const { data } = await supabase
    .from('cuentas')
    .select('id, nombre')
    .eq('user_id', userId)
    .is('borrado_en', null)
    .order('orden');

  return (data ?? []) as unknown as FilaConNombre[];
}

// ── Utilidades ───────────────────────────────────────────────────────

function json(estado: number, cuerpo: unknown, extra: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(cuerpo), {
    status: estado,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      // Nada de esto debe quedar en ninguna caché intermedia.
      'cache-control': 'no-store',
      ...extra,
    },
  });
}

/** Lee un límite del entorno; si no es un entero positivo, usa el de casa. */
function entero(valor: string | undefined, porDefecto: number): number {
  const n = Number(valor);
  return Number.isInteger(n) && n > 0 ? n : porDefecto;
}

/** «3 minutos», «1 hora y 5 minutos» — para que el error diga algo útil. */
function minutos(segundos: number): string {
  const total = Math.ceil(segundos / 60);
  if (total < 60) return total === 1 ? '1 minuto' : `${total} minutos`;

  const horas = Math.floor(total / 60);
  const resto = total % 60;
  const parteHoras = horas === 1 ? '1 hora' : `${horas} horas`;
  if (resto === 0) return parteHoras;
  return `${parteHoras} y ${resto === 1 ? '1 minuto' : `${resto} minutos`}`;
}

/** El token puede venir en el cuerpo, en Authorization o en la query. */
function tokenDe(peticion: Request, cuerpo: Record<string, unknown>, url: URL): string {
  const cabecera = peticion.headers.get('authorization') ?? '';
  const bearer = cabecera.toLowerCase().startsWith('bearer ') ? cabecera.slice(7).trim() : '';
  return texto(cuerpo.token) || bearer || (url.searchParams.get('token') ?? '').trim();
}
