-- ═══════════════════════════════════════════════════════════════════════
-- Centavo — esquema inicial
--
-- Pégalo entero en el editor SQL de Supabase (SQL Editor → New query → Run).
-- Es idempotente: se puede volver a ejecutar sin romper nada.
--
-- Tres cosas que conviene entender antes de tocarlo:
--
--  · Los ids los genera el cliente (crypto.randomUUID) para que un registro
--    hecho sin conexión ya nazca con su identidad definitiva y no haya que
--    reconciliar nada al sincronizar.
--
--  · `actualizado_en` es la columna sobre la que gira toda la sincronía: la
--    bajada pide «lo que cambió después de X» y los conflictos se resuelven
--    quedándose con la escritura más reciente. Por eso NO se toca con un
--    trigger que ponga now(): el valor bueno es el del dispositivo que hizo
--    el cambio, que puede haber sido hace horas y sin red.
--
--  · `borrado_en` es un borrado suave. Sin él, un borrado hecho sin conexión
--    no tendría forma de propagarse a los demás dispositivos.
-- ═══════════════════════════════════════════════════════════════════════

-- ── Perfiles ───────────────────────────────────────────────────────────

create table if not exists public.perfiles (
  id                uuid primary key references auth.users on delete cascade,
  nombre            text        not null default '',
  correo            text        not null default '',
  moneda            text        not null default 'GTQ',
  recordatorio_hora text,
  export_auto       boolean     not null default false,
  export_formato    text        not null default 'xlsx' check (export_formato in ('xlsx', 'csv')),
  export_centavos   boolean     not null default true,
  creado_en         timestamptz not null default now(),
  actualizado_en    timestamptz not null default now()
);

-- ── Cuentas ────────────────────────────────────────────────────────────

create table if not exists public.cuentas (
  id             uuid primary key,
  user_id        uuid        not null references auth.users on delete cascade,
  nombre         text        not null,
  tipo           text        not null check (tipo in ('ahorro', 'credito', 'efectivo')),
  saldo_inicial  numeric(14, 2) not null default 0,
  tinte          text        not null default 'var(--color-neutral-300)',
  corte_dia      smallint    check (corte_dia between 1 and 28),
  orden          smallint    not null default 1,
  creado_en      timestamptz not null default now(),
  actualizado_en timestamptz not null default now(),
  borrado_en     timestamptz
);

-- ── Categorías ─────────────────────────────────────────────────────────

create table if not exists public.categorias (
  id             uuid primary key,
  user_id        uuid        not null references auth.users on delete cascade,
  nombre         text        not null,
  tipo           text        not null check (tipo in ('gasto', 'ingreso')),
  color          text        not null,
  tinte          text        not null,
  tinta_icono    text        not null,
  orden          smallint    not null default 1,
  archivada      boolean     not null default false,
  creado_en      timestamptz not null default now(),
  actualizado_en timestamptz not null default now(),
  borrado_en     timestamptz
);

-- ── Presupuestos ───────────────────────────────────────────────────────

create table if not exists public.presupuestos (
  id             uuid primary key,
  user_id        uuid        not null references auth.users on delete cascade,
  categoria_id   uuid        not null,
  periodo        text        not null check (periodo ~ '^\d{4}-\d{2}$'),
  monto          numeric(14, 2) not null check (monto >= 0),
  creado_en      timestamptz not null default now(),
  actualizado_en timestamptz not null default now(),
  borrado_en     timestamptz
);

-- ── Movimientos ────────────────────────────────────────────────────────

create table if not exists public.movimientos (
  id             uuid primary key,
  user_id        uuid        not null references auth.users on delete cascade,
  fecha          date        not null,
  titulo         text        not null,
  nota           text,
  tipo           text        not null check (tipo in ('gasto', 'ingreso')),
  categoria_id   uuid,
  cuenta_id      uuid,
  -- El monto va siempre en positivo; el signo lo determina `tipo`.
  monto          numeric(14, 2) not null check (monto >= 0),
  creado_en      timestamptz not null default now(),
  actualizado_en timestamptz not null default now(),
  borrado_en     timestamptz
);

-- ── Exportaciones ──────────────────────────────────────────────────────

create table if not exists public.exportaciones (
  id             uuid primary key,
  user_id        uuid        not null references auth.users on delete cascade,
  nombre         text        not null,
  formato        text        not null check (formato in ('xlsx', 'csv')),
  bytes          integer     not null default 0,
  generado_en    timestamptz not null default now(),
  creado_en      timestamptz not null default now(),
  actualizado_en timestamptz not null default now(),
  borrado_en     timestamptz
);

-- ═══════════════════════════════════════════════════════════════════════
-- Claves foráneas de las relaciones internas
--
-- Van aparte y como NOT VALID + VALIDATE para que el script se pueda volver
-- a correr sobre una base que ya tenga datos sin quedarse bloqueado.
-- ═══════════════════════════════════════════════════════════════════════

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'presupuestos_categoria_fk') then
    alter table public.presupuestos
      add constraint presupuestos_categoria_fk
      foreign key (categoria_id) references public.categorias (id) on delete cascade;
  end if;

  if not exists (select 1 from pg_constraint where conname = 'movimientos_categoria_fk') then
    alter table public.movimientos
      add constraint movimientos_categoria_fk
      foreign key (categoria_id) references public.categorias (id) on delete set null;
  end if;

  if not exists (select 1 from pg_constraint where conname = 'movimientos_cuenta_fk') then
    alter table public.movimientos
      add constraint movimientos_cuenta_fk
      foreign key (cuenta_id) references public.cuentas (id) on delete set null;
  end if;
end $$;

-- ═══════════════════════════════════════════════════════════════════════
-- Índices
--
-- Todos incluyen `actualizado_en` porque la consulta que más se repite, con
-- diferencia, es la de la bajada: «dame lo mío que cambió después de X».
-- ═══════════════════════════════════════════════════════════════════════

create index if not exists cuentas_sync_idx       on public.cuentas       (user_id, actualizado_en);
create index if not exists categorias_sync_idx    on public.categorias    (user_id, actualizado_en);
create index if not exists presupuestos_sync_idx  on public.presupuestos  (user_id, actualizado_en);
create index if not exists movimientos_sync_idx   on public.movimientos   (user_id, actualizado_en);
create index if not exists exportaciones_sync_idx on public.exportaciones (user_id, actualizado_en);

create index if not exists movimientos_periodo_idx on public.movimientos (user_id, fecha desc);
create unique index if not exists presupuestos_unico_idx
  on public.presupuestos (user_id, categoria_id, periodo)
  where borrado_en is null;

-- ═══════════════════════════════════════════════════════════════════════
-- Seguridad a nivel de fila
--
-- Es lo que garantiza que una cuenta jamás vea los datos de otra. Sin esto,
-- la clave anónima que va en el navegador dejaría leer toda la tabla.
-- ═══════════════════════════════════════════════════════════════════════

alter table public.perfiles      enable row level security;
alter table public.cuentas       enable row level security;
alter table public.categorias    enable row level security;
alter table public.presupuestos  enable row level security;
alter table public.movimientos   enable row level security;
alter table public.exportaciones enable row level security;

-- El perfil se identifica por `id`; el resto de tablas, por `user_id`.
do $$
declare
  t text;
begin
  drop policy if exists "perfil propio" on public.perfiles;
  create policy "perfil propio" on public.perfiles
    for all using (auth.uid() = id) with check (auth.uid() = id);

  foreach t in array array['cuentas', 'categorias', 'presupuestos', 'movimientos', 'exportaciones']
  loop
    execute format('drop policy if exists %I on public.%I', 'datos propios', t);
    execute format(
      'create policy %I on public.%I for all using (auth.uid() = user_id) with check (auth.uid() = user_id)',
      'datos propios', t
    );
  end loop;
end $$;

-- ═══════════════════════════════════════════════════════════════════════
-- Alta automática del perfil
--
-- Cuando Supabase crea un usuario, se le crea su fila de perfil. La app
-- también sabe crearla, pero tenerlo aquí evita el hueco entre el registro y
-- la primera sincronía.
-- ═══════════════════════════════════════════════════════════════════════

create or replace function public.crear_perfil_al_registrarse()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.perfiles (id, correo, nombre)
  values (
    new.id,
    coalesce(new.email, ''),
    initcap(split_part(coalesce(new.email, 'Tú'), '@', 1))
  )
  on conflict (id) do nothing;
  return new;
end $$;

drop trigger if exists al_crear_usuario on auth.users;
create trigger al_crear_usuario
  after insert on auth.users
  for each row execute function public.crear_perfil_al_registrarse();
