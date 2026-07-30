-- ═══════════════════════════════════════════════════════════════════════
-- Centavo — llaves para el Atajo de iPhone
--
-- Pégalo en el editor SQL de Supabase después de 0001_esquema.sql.
-- Es idempotente: se puede volver a ejecutar sin romper nada.
--
-- El problema que resuelve: Atajos de iPhone solo sabe hacer peticiones
-- HTTP. No puede iniciar sesión en Supabase ni renovar un JWT (que caduca
-- en una hora), así que necesita una credencial larga y estable.
--
-- Esa credencial es un token aleatorio de 32 bytes que se genera en el
-- navegador y se enseña UNA sola vez. Aquí solo se guarda su SHA-256: si
-- alguien se llevara esta tabla entera no podría reconstruir ningún token,
-- y si el usuario lo pierde no hay forma de recuperarlo — se revoca y se
-- genera otro, que es exactamente lo que debe pasar.
-- ═══════════════════════════════════════════════════════════════════════

create table if not exists public.llaves_atajo (
  id            uuid primary key,
  user_id       uuid        not null references auth.users on delete cascade,
  nombre        text        not null default 'Atajo de iPhone',
  -- SHA-256 del token, en hexadecimal minúscula. Nunca el token en claro.
  hash          text        not null unique,
  creado_en     timestamptz not null default now(),
  ultimo_uso_en timestamptz,
  revocado_en   timestamptz
);

create index if not exists llaves_atajo_user_idx
  on public.llaves_atajo (user_id, creado_en desc);

-- ── Seguridad a nivel de fila ──────────────────────────────────────────
--
-- La app entra con la clave anónima, así que sin esto cualquiera podría
-- leer los hashes de todo el mundo. La función /api/atajo NO pasa por
-- aquí: usa la service_role, que salta RLS a propósito, porque tiene que
-- resolver un token sin saber todavía de quién es.

alter table public.llaves_atajo enable row level security;

drop policy if exists "llaves propias" on public.llaves_atajo;
create policy "llaves propias" on public.llaves_atajo
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- ── Nota sobre la sincronía ────────────────────────────────────────────
--
-- Esta tabla queda fuera de la lista TABLAS de src/sync/sincronizar.ts a
-- propósito. Las llaves se gestionan siempre contra Supabase en directo:
-- no tiene sentido copiarlas a IndexedDB, donde solo serían una copia más
-- de un secreto que además no sirve de nada sin conexión.
