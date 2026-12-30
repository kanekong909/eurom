-- Una combinación nueva entra al final del ciclo en curso, en los dos juegos.
-- Se ejecuta en Supabase > SQL Editor. Repetirlo no duplica nada.
-- Si algo falla, no se aplica ningún cambio.
begin;

create or replace function public.agregar_al_ciclo()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  ciclo record;
begin
  select id, estado into ciclo
  from public.ciclos
  where user_id = new.user_id and estado = 'activo'
  limit 1;

  if found then
    insert into public.ciclo_combinaciones (ciclo_id, combinacion_id, posicion, estado)
    select ciclo.id, new.id, coalesce(max(posicion), 0) + 1, 'pendiente'
    from public.ciclo_combinaciones where ciclo_id = ciclo.id;
  end if;
  return new;
end;
$$;

create or replace function public.agregar_al_ciclo_primitiva()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  ciclo record;
begin
  -- La app muestra el ciclo de número más alto: solo se amplía si sigue en curso
  select id, estado into ciclo
  from public.primitiva_ciclos
  where user_id = new.user_id
  order by numero_ciclo desc
  limit 1;

  if found and ciclo.estado = 'activo' then
    insert into public.primitiva_ciclo_combinaciones (user_id, ciclo_id, combinacion_id, posicion, estado)
    select new.user_id, ciclo.id, new.id, coalesce(max(posicion), 0) + 1, 'pendiente'
    from public.primitiva_ciclo_combinaciones where ciclo_id = ciclo.id;
  end if;
  return new;
end;
$$;

drop trigger if exists agregar_al_ciclo on public.combinaciones;
create trigger agregar_al_ciclo after insert on public.combinaciones
for each row execute function public.agregar_al_ciclo();

drop trigger if exists agregar_al_ciclo on public.primitiva_combinaciones;
create trigger agregar_al_ciclo after insert on public.primitiva_combinaciones
for each row execute function public.agregar_al_ciclo_primitiva();

-- Las que ya se quedaron fuera del ciclo en curso
insert into public.ciclo_combinaciones (ciclo_id, combinacion_id, posicion, estado)
select ci.id,
       co.id,
       coalesce((select max(posicion) from public.ciclo_combinaciones x where x.ciclo_id = ci.id), 0)
         + row_number() over (partition by ci.id order by co.created_at, co.id::text),
       'pendiente'
from public.ciclos ci
join public.combinaciones co on co.user_id = ci.user_id
where ci.estado = 'activo'
  and not exists (
    select 1 from public.ciclo_combinaciones x
    where x.ciclo_id = ci.id and x.combinacion_id = co.id
  );

with ultimo as (
  select distinct on (user_id) id, user_id, estado
  from public.primitiva_ciclos
  order by user_id, numero_ciclo desc
)
insert into public.primitiva_ciclo_combinaciones (user_id, ciclo_id, combinacion_id, posicion, estado)
select u.user_id,
       u.id,
       co.id,
       coalesce((select max(posicion) from public.primitiva_ciclo_combinaciones x where x.ciclo_id = u.id), 0)
         + row_number() over (partition by u.id order by co.created_at, co.id::text),
       'pendiente'
from ultimo u
join public.primitiva_combinaciones co on co.user_id = u.user_id
where u.estado = 'activo'
  and not exists (
    select 1 from public.primitiva_ciclo_combinaciones x
    where x.ciclo_id = u.id and x.combinacion_id = co.id
  );

commit;
