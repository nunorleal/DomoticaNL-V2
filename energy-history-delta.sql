begin;
create or replace function public.casa_read_energy_delta(p_house text,p_after bigint default 0) returns jsonb
language plpgsql stable security invoker set search_path='' as $$
declare r record; cutoff text; entries jsonb;
begin
 if auth.uid() is null then raise exception 'Authentication required' using errcode='42501';end if;
 if p_house not in ('t2','duplex') or p_after is null or p_after<0 then raise exception 'Invalid request';end if;
 select reading_at,snapshot into r from public.casa_energy_history where owner_id=auth.uid() and house=p_house;
 if not found then return null;end if;
 if p_after=0 or r.reading_at<p_after then return jsonb_build_object('reading_at',r.reading_at,'snapshot',r.snapshot,'partial',false);end if;
 cutoff:=to_char((to_timestamp(p_after/1000.0) at time zone 'Europe/Lisbon')::date-1,'YYYY-MM-DD');
 select coalesce(jsonb_object_agg(e.key,jsonb_build_object('last',e.value->'last','days',coalesce((select jsonb_object_agg(d.key,d.value) from jsonb_each(e.value->'days') d where d.key>=cutoff),'{}'::jsonb))),'{}'::jsonb) into entries from jsonb_each(r.snapshot->'entries') e;
 return jsonb_build_object('reading_at',r.reading_at,'partial',true,'snapshot',jsonb_build_object('schemaVersion',1,'entries',entries));
end;$$;
revoke all on function public.casa_read_energy_delta(text,bigint) from public,anon;
grant execute on function public.casa_read_energy_delta(text,bigint) to authenticated;
commit;
