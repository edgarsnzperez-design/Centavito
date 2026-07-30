/**
 * Interpretación de lo que manda el Atajo de iPhone.
 *
 * Vive en src/ y no junto a la función del API para que lo cubran los tests:
 * es todo lógica pura y es justo donde se esconden los errores caros. Un
 * monto mal leído no falla, entra torcido; una fecha en la zona equivocada
 * manda el gasto al mes que no es. api/atajo.ts importa de aquí.
 *
 * El principio que ordena todo el módulo: el campo de Atajos es texto libre
 * y el dictado de Siri mete símbolos y separadores sin avisar. Hay que
 * tragarse lo razonable en vez de rechazarlo, porque el usuario está en la
 * caja del súper y no va a depurar un JSON.
 */

export type TipoMovimiento = 'gasto' | 'ingreso';

export interface FilaConNombre {
  id: string;
  nombre: string;
}

/** Guatemala es UTC-6 todo el año, sin horario de verano. */
export const ZONA = 'America/Guatemala';

export function texto(valor: unknown): string {
  return typeof valor === 'string' ? valor.trim() : '';
}

/** Sin acentos, sin mayúsculas: «Comída» y «comida» tienen que casar. */
export function normalizar(s: string): string {
  return s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

/**
 * Acepta las palabras que salen naturales al dictar, no solo los dos valores
 * que guarda la base.
 */
export function tipoDe(valor: unknown): TipoMovimiento | null {
  const v = normalizar(texto(valor));
  if (['gasto', 'gastos', 'egreso', 'salida', 'compra', 'pago'].includes(v)) return 'gasto';
  if (['ingreso', 'ingresos', 'entrada', 'abono', 'deposito', 'sueldo'].includes(v)) {
    return 'ingreso';
  }
  return null;
}

/**
 * Convierte en número lo que teclee o dicte el usuario.
 *
 * Hay que aceptar «Q45.50», «45,50» y «1,234.56». La regla: el último
 * separador que aparezca es el decimal si le siguen una o dos cifras;
 * cualquier otro caso es separador de millares y se descarta.
 *
 * De ahí sale que «1.234» valga 1234 y no 1.23: el dinero no tiene tres
 * decimales, así que tres cifras detrás solo pueden ser millares. Es la
 * lectura que evita equivocarse por un factor de mil, que es el único error
 * de este módulo que costaría dinero de verdad.
 *
 * El valor absoluto es deliberado: el signo lo determina `tipo`, así que un
 * «-45» dictado por error no puede colarse como monto negativo y romper el
 * check de la columna.
 */
export function montoDe(valor: unknown): number | null {
  if (typeof valor === 'number') {
    return Number.isFinite(valor) ? redondear(Math.abs(valor)) : null;
  }

  const crudo = texto(valor);
  if (!crudo) return null;

  const limpio = crudo.replace(/[^\d.,-]/g, '');
  if (!limpio || !/\d/.test(limpio)) return null;

  const corte = Math.max(limpio.lastIndexOf('.'), limpio.lastIndexOf(','));

  let normalizado: string;
  if (corte === -1) {
    normalizado = limpio;
  } else {
    const decimales = limpio.length - corte - 1;
    if (decimales >= 1 && decimales <= 2) {
      normalizado = limpio.slice(0, corte).replace(/[.,]/g, '') + '.' + limpio.slice(corte + 1);
    } else {
      normalizado = limpio.replace(/[.,]/g, '');
    }
  }

  const n = Number(normalizado);
  return Number.isFinite(n) ? redondear(Math.abs(n)) : null;
}

/** La columna es numeric(14,2): más decimales los rechazaría Postgres. */
function redondear(n: number): number {
  return Math.round(n * 100) / 100;
}

/**
 * Devuelve 'AAAA-MM-DD'. Sin fecha, hoy en Guatemala — no en UTC: un gasto
 * de las ocho de la noche caería en el día siguiente y, el último día del
 * mes, en el mes equivocado.
 */
export function fechaDe(valor: unknown, ahora: Date = new Date()): string | null {
  const crudo = texto(valor);
  if (!crudo || normalizar(crudo) === 'hoy') return enGuatemala(ahora);
  if (/^\d{4}-\d{2}-\d{2}$/.test(crudo)) return crudo;

  // Atajos manda el instante completo si se usa la variable «Fecha actual».
  const t = Date.parse(crudo);
  if (Number.isNaN(t)) return null;
  return enGuatemala(new Date(t));
}

export function enGuatemala(d: Date): string {
  // 'en-CA' da exactamente AAAA-MM-DD.
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: ZONA,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(d);
}

/**
 * Exacto primero; solo si no hay, por prefijo y luego por contenido.
 *
 * El orden importa: con categorías «Ahorro» y «Ahorro largo plazo», dictar
 * «ahorro» tiene que dar la primera y no la que empiece igual por casualidad.
 */
export function buscarPorNombre<T extends FilaConNombre>(
  filas: T[],
  buscado: unknown,
): T | undefined {
  const objetivo = normalizar(texto(buscado));
  if (!objetivo) return undefined;

  return (
    filas.find((f) => normalizar(f.nombre) === objetivo) ??
    filas.find((f) => normalizar(f.nombre).startsWith(objetivo)) ??
    filas.find((f) => normalizar(f.nombre).includes(objetivo))
  );
}
