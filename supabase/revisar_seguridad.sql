-- Revisión de seguridad. Solo lee: no cambia nada.
-- Se ejecuta en Supabase > SQL Editor y devuelve una fila por tabla,
-- política y función con permisos elevados.

select 'tabla' as tipo,
       c.relname as nombre,
       case
         when not c.relrowsecurity then 'PELIGRO: sin RLS'
         when not exists (select 1 from pg_policies p where p.schemaname = 'public' and p.tablename = c.relname)
           then 'RLS sin políticas: la app no puede acceder'
         else 'RLS activada: revisar sus políticas'
       end as estado,
       null as detalle
from pg_class c
where c.relnamespace = 'public'::regnamespace and c.relkind in ('r', 'p')

union all

select 'política',
       tablename || ' / ' || policyname,
       cmd || ' para ' || array_to_string(roles, ', '),
       concat_ws(' | ', 'lee: ' || qual, 'escribe: ' || with_check)
from pg_policies
where schemaname = 'public'

union all

-- Estas funciones se saltan RLS: cada una debe filtrar por auth.uid()
select 'función',
       p.proname,
       case
         when p.prorettype = 'trigger'::regtype then 'trigger'
         when p.prosrc ilike '%auth.uid()%' then 'usa auth.uid()'
         else 'REVISAR: no usa auth.uid()'
       end,
       null
from pg_proc p
where p.pronamespace = 'public'::regnamespace and p.prosecdef

order by 1 desc, 2;
