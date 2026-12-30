-- Código fijo por combinación (C001, P001...): borrar una no renumera las demás
-- y un número usado no se vuelve a asignar.
-- Se ejecuta una vez en Supabase > SQL Editor. Repetirlo no cambia nada.
begin;

alter table public.combinaciones add column if not exists codigo_num integer;
alter table public.primitiva_combinaciones add column if not exists codigo_num integer;

-- Último número entregado a cada usuario en cada juego
create table if not exists public.codigos_contador (
  user_id uuid not null,
  juego text not null,
  ultimo integer not null,
  primary key (user_id, juego)
);
-- RLS sin políticas: desde la app no se puede leer ni escribir
alter table public.codigos_contador enable row level security;

-- Las combinaciones que ya existen conservan el número que muestra hoy la app
with numeradas as (
  select id, row_number() over (partition by user_id order by created_at, id::text) as n
  from public.combinaciones
)
update public.combinaciones c set codigo_num = numeradas.n
from numeradas where numeradas.id = c.id and c.codigo_num is null;

with numeradas as (
  select id, row_number() over (partition by user_id order by created_at, id::text) as n
  from public.primitiva_combinaciones
)
update public.primitiva_combinaciones c set codigo_num = numeradas.n
from numeradas where numeradas.id = c.id and c.codigo_num is null;

insert into public.codigos_contador (user_id, juego, ultimo)
select user_id, 'euro', max(codigo_num) from public.combinaciones group by user_id
union all
select user_id, 'primi', max(codigo_num) from public.primitiva_combinaciones group by user_id
on conflict (user_id, juego) do nothing;

create or replace function public.asignar_codigo()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.codigos_contador as c (user_id, juego, ultimo)
  values (new.user_id, tg_argv[0], 1)
  on conflict (user_id, juego) do update set ultimo = c.ultimo + 1
  returning c.ultimo into new.codigo_num;
  return new;
end;
$$;

drop trigger if exists asignar_codigo on public.combinaciones;
create trigger asignar_codigo before insert on public.combinaciones
for each row execute function public.asignar_codigo('euro');

drop trigger if exists asignar_codigo on public.primitiva_combinaciones;
create trigger asignar_codigo before insert on public.primitiva_combinaciones
for each row execute function public.asignar_codigo('primi');

commit;
