-- Adds the Christmas tree to the supported activity list without changing access or ownership rules.
do $migration$
declare definition text; target regprocedure;
begin
  target := coalesce(to_regprocedure('public.casa_check_energy_activity(jsonb)'),
                     to_regprocedure('public.casa_publish_energy_and_activity(text,uuid,bigint,jsonb,jsonb)'));
  if target is null then raise exception 'Install activity synchronization first'; end if;
  select pg_get_functiondef(target) into definition;
  if position('jsonb_array_length(p_activity) > 17' in definition)>0 then
    execute replace(definition,'jsonb_array_length(p_activity) > 17','jsonb_array_length(p_activity) > 18');
  elsif position('jsonb_array_length(p_activity) > 18' in definition)=0 then
    raise exception 'Unexpected activity limit';
  end if;
end $migration$;
