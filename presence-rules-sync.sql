-- Allow presence rules in the existing owner-scoped preferences table.
-- Preserve the installed constraint and all RLS, grants and revision guards.
do $migration$
declare previous text;
begin
 select pg_get_constraintdef(oid) into previous from pg_constraint
 where conrelid='public.casa_plant_preferences'::regclass
 and conname='casa_plant_preferences_editable_check';
 if previous is null then raise exception 'Missing preferences constraint'; end if;
 if position('presence-rules' in previous)>0 then return; end if;
 previous := regexp_replace(previous, '^CHECK ', '');
 execute 'alter table public.casa_plant_preferences drop constraint casa_plant_preferences_editable_check';
 execute 'alter table public.casa_plant_preferences add constraint casa_plant_preferences_editable_check CHECK (('
 ||previous||$check$ OR
 (setting='presence-rules' and pg_column_size(value)<=262144
 and jsonb_typeof(value)='object' and value->>'version'='1'
 and jsonb_typeof(value->'enabled')='boolean'
 and jsonb_typeof(value->'rules')='array'
 and jsonb_array_length(value->'rules')<=64)) IS TRUE)$check$;
end $migration$;
select relrowsecurity as rls_enabled,
 exists(select 1 from pg_constraint where conrelid='public.casa_plant_preferences'::regclass
 and conname='casa_plant_preferences_editable_check' and position('presence-rules' in pg_get_constraintdef(oid))>0) as presence_rules_supported
from pg_class where oid='public.casa_plant_preferences'::regclass;
