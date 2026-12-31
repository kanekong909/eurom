-- Resultados, combinaciones y ciclos de la Bonoloto, cada usuario los suyos.
-- También permite registrar jugadas de Bonoloto en el balance.
-- Requiere haber ejecutado antes codigos_fijos.sql.
-- Se ejecuta una vez en Supabase > SQL Editor. Repetirlo no cambia nada.
begin;

create table if not exists public.bonoloto_sorteos (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  fecha_sorteo date not null,
  numeros_ganadores integer[] not null
    check (array_length(numeros_ganadores, 1) = 6
           and 1 <= all (numeros_ganadores) and 49 >= all (numeros_ganadores)),
  complementario integer not null check (complementario between 1 and 49),
  reintegro integer not null check (reintegro between 0 and 9),
  created_at timestamptz not null default now(),
  unique (user_id, fecha_sorteo)
);

alter table public.bonoloto_sorteos enable row level security;

drop policy if exists bonoloto_sorteos_propios on public.bonoloto_sorteos;
create policy bonoloto_sorteos_propios on public.bonoloto_sorteos
  for all to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

grant select, insert, update, delete on public.bonoloto_sorteos to authenticated;

-- Importes de los premios de cada sorteo
alter table public.bonoloto_sorteos add column if not exists premios jsonb;

create table if not exists public.bonoloto_combinaciones (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  numeros integer[] not null
    check (array_length(numeros, 1) = 6 and 1 <= all (numeros) and 49 >= all (numeros)),
  reintegro integer check (reintegro between 0 and 9),
  categoria text not null default 'mixta',
  codigo_num integer,
  created_at timestamptz not null default now(),
  updated_at timestamptz
);

alter table public.bonoloto_combinaciones enable row level security;

drop policy if exists bonoloto_combinaciones_propias on public.bonoloto_combinaciones;
create policy bonoloto_combinaciones_propias on public.bonoloto_combinaciones
  for all to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

grant select, insert, update, delete on public.bonoloto_combinaciones to authenticated;

-- Código fijo B001, B002...
drop trigger if exists asignar_codigo on public.bonoloto_combinaciones;
create trigger asignar_codigo before insert on public.bonoloto_combinaciones
for each row execute function public.asignar_codigo('bono');

-- Ciclos: cada combinación se juega una vez por ciclo
create table if not exists public.bonoloto_ciclos (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  numero_ciclo integer not null,
  estado text not null default 'activo' check (estado in ('activo', 'completado')),
  created_at timestamptz not null default now(),
  unique (user_id, numero_ciclo)
);

create table if not exists public.bonoloto_ciclo_combinaciones (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  ciclo_id uuid not null references public.bonoloto_ciclos (id) on delete cascade,
  combinacion_id uuid not null references public.bonoloto_combinaciones (id) on delete cascade,
  posicion integer not null,
  estado text not null default 'pendiente' check (estado in ('pendiente', 'jugada')),
  fecha_jugada timestamptz,
  unique (ciclo_id, combinacion_id)
);

alter table public.bonoloto_ciclos enable row level security;
alter table public.bonoloto_ciclo_combinaciones enable row level security;

drop policy if exists bonoloto_ciclos_propios on public.bonoloto_ciclos;
create policy bonoloto_ciclos_propios on public.bonoloto_ciclos
  for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists bonoloto_turnos_propios on public.bonoloto_ciclo_combinaciones;
create policy bonoloto_turnos_propios on public.bonoloto_ciclo_combinaciones
  for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

grant select, insert, update, delete on public.bonoloto_ciclos to authenticated;
grant select, insert, update, delete on public.bonoloto_ciclo_combinaciones to authenticated;

-- Las funciones no se saltan RLS: solo tocan filas del usuario que las llama
create or replace function public.crear_ciclo_bonoloto()
returns void
language plpgsql
set search_path = ''
as $$
declare
  nuevo uuid;
begin
  if exists (select 1 from public.bonoloto_ciclos where user_id = auth.uid() and estado = 'activo') then
    raise exception 'Ya hay un ciclo en curso.';
  end if;
  if not exists (select 1 from public.bonoloto_combinaciones where user_id = auth.uid()) then
    raise exception 'Guarda alguna combinación antes de crear un ciclo.';
  end if;

  insert into public.bonoloto_ciclos (user_id, numero_ciclo)
  select auth.uid(), coalesce(max(numero_ciclo), 0) + 1
  from public.bonoloto_ciclos where user_id = auth.uid()
  returning id into nuevo;

  insert into public.bonoloto_ciclo_combinaciones (user_id, ciclo_id, combinacion_id, posicion)
  select auth.uid(), nuevo, id, row_number() over (order by created_at, id::text)
  from public.bonoloto_combinaciones where user_id = auth.uid();
end;
$$;

create or replace function public.marcar_combinacion_bonoloto_jugada(p_ciclo_combinacion_id uuid)
returns void
language plpgsql
set search_path = ''
as $$
declare
  ciclo uuid;
begin
  update public.bonoloto_ciclo_combinaciones
  set estado = 'jugada', fecha_jugada = now()
  where id = p_ciclo_combinacion_id and user_id = auth.uid() and estado = 'pendiente'
  returning ciclo_id into ciclo;

  if ciclo is null then
    raise exception 'Esa combinación ya estaba jugada o no existe.';
  end if;

  update public.bonoloto_ciclos set estado = 'completado'
  where id = ciclo and not exists (
    select 1 from public.bonoloto_ciclo_combinaciones
    where ciclo_id = ciclo and estado = 'pendiente'
  );
end;
$$;

-- Una combinación nueva entra al final del ciclo en curso
create or replace function public.agregar_al_ciclo_bonoloto()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  ciclo uuid;
begin
  select id into ciclo from public.bonoloto_ciclos
  where user_id = new.user_id and estado = 'activo';

  if found then
    insert into public.bonoloto_ciclo_combinaciones (user_id, ciclo_id, combinacion_id, posicion)
    select new.user_id, ciclo, new.id, coalesce(max(posicion), 0) + 1
    from public.bonoloto_ciclo_combinaciones where ciclo_id = ciclo;
  end if;
  return new;
end;
$$;

drop trigger if exists agregar_al_ciclo on public.bonoloto_combinaciones;
create trigger agregar_al_ciclo after insert on public.bonoloto_combinaciones
for each row execute function public.agregar_al_ciclo_bonoloto();

-- Si al borrar una combinación no queda nada pendiente, el ciclo se cierra
create or replace function public.cerrar_ciclo_bonoloto()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  update public.bonoloto_ciclos set estado = 'completado'
  where id = old.ciclo_id and not exists (
    select 1 from public.bonoloto_ciclo_combinaciones
    where ciclo_id = old.ciclo_id and estado = 'pendiente'
  );
  return old;
end;
$$;

drop trigger if exists cerrar_ciclo on public.bonoloto_ciclo_combinaciones;
create trigger cerrar_ciclo after delete on public.bonoloto_ciclo_combinaciones
for each row execute function public.cerrar_ciclo_bonoloto();

-- El balance admite jugadas de Bonoloto
do $$
declare
  regla record;
begin
  for regla in
    select conname from pg_constraint
    where conrelid = 'public.boletos'::regclass and contype = 'c'
      and pg_get_constraintdef(oid) ilike '%juego%'
  loop
    execute format('alter table public.boletos drop constraint %I', regla.conname);
  end loop;
end;
$$;
alter table public.boletos add constraint boletos_juego_check check (juego in ('euro', 'primi', 'bono'));

commit;
