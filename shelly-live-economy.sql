begin;
create table if not exists public.casa_shelly_receipts(owner_id uuid not null references auth.users(id) on delete cascade,house text not null check(house in ('t2','duplex')),server text not null,observations jsonb not null,primary key(owner_id,house,server));
alter table public.casa_shelly_receipts enable row level security;
revoke all on public.casa_shelly_receipts from public,anon,authenticated;
grant select on public.casa_shelly_receipts to authenticated;
create policy casa_shelly_receipts_owner on public.casa_shelly_receipts for select to authenticated using(owner_id=(select auth.uid()));
create or replace function public.casa_publish_shelly_live_economy(p_house text,p_writer uuid,p_server text,p_rows jsonb) returns text
language plpgsql security definer set search_path='' as $$
declare caller uuid:=auth.uid(); item jsonb; current_writer uuid; expires timestamptz; versions jsonb:='[]'::jsonb; version_at bigint;
begin
 if caller is null then raise exception 'Authentication required' using errcode='42501';end if;
 if p_house is null or p_house not in ('t2','duplex') or p_writer is null or p_server is null or p_server !~ '^https://shelly-[a-zA-Z0-9-]+[.]shelly[.]cloud$'
  or p_rows is null or jsonb_typeof(p_rows)<>'array' or jsonb_array_length(p_rows) not between 1 and 10 or octet_length(p_rows::text)>524288
 then raise exception 'Invalid observations' using errcode='22023';end if;
 -- Same row lock as writer transfer: an old emitter cannot publish after takeover.
 select writer_key,writer_expires_at into current_writer,expires from public.casa_energy_history where owner_id=caller and house=p_house for update;
 if not found or current_writer is distinct from p_writer or expires<=clock_timestamp() or expires is null then return 'other_writer';end if;
 for item in select value from jsonb_array_elements(p_rows) loop
  if item->>'id' is null or item->>'id' !~ '^([a-f0-9]{6,32}|xb[0-9]{1,15})$' or jsonb_typeof(item->'at') is distinct from 'number'
   or (item->>'at')::numeric<>trunc((item->>'at')::numeric) or (item->>'at')::numeric<=0 or (item->>'at')::numeric>extract(epoch from now())*1000+300000
   or not(item ? 'device') or jsonb_typeof(item->'device') not in ('object','null') or (jsonb_typeof(item->'device')='object' and item->'device'->>'id' is distinct from item->>'id')
  then raise exception 'Invalid observation' using errcode='22023';end if;
  insert into public.casa_shelly_live(owner_id,house,server,device_id,observed_at,device)
   values(caller,p_house,p_server,item->>'id',(item->>'at')::bigint,nullif(item->'device','null'::jsonb))
  on conflict(owner_id,house,server,device_id) do update set observed_at=excluded.observed_at,device=excluded.device where excluded.observed_at>casa_shelly_live.observed_at and excluded.device is distinct from casa_shelly_live.device;
  select observed_at into version_at from public.casa_shelly_live where owner_id=caller and house=p_house and server=p_server and device_id=item->>'id';
  versions:=versions||jsonb_build_array(jsonb_build_object('id',item->>'id','at',(item->>'at')::bigint,'version',version_at));
 end loop;
 insert into public.casa_shelly_receipts(owner_id,house,server,observations) values(caller,p_house,p_server,versions) on conflict(owner_id,house,server) do update set observations=(select jsonb_agg(v) from (select distinct on (v->>'id') v from jsonb_array_elements(casa_shelly_receipts.observations||excluded.observations) v order by v->>'id',(v->>'at')::bigint desc) latest);
 -- Bound obsolete associations without retaining an extra history.

 return 'saved';
end;$$;

revoke all on function public.casa_publish_shelly_live_economy(text,uuid,text,jsonb) from public,anon;
grant execute on function public.casa_publish_shelly_live_economy(text,uuid,text,jsonb) to authenticated;
alter publication supabase_realtime add table public.casa_shelly_receipts;
commit;
