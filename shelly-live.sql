begin;
-- Current observations only. Historical ledgers and writer transfers remain separate.
create table if not exists public.casa_shelly_live (
 owner_id uuid not null references auth.users(id) on delete cascade default auth.uid(),
 house text not null check(house in ('t2','duplex')),
 server text not null check(server ~ '^https://shelly-[a-zA-Z0-9-]+[.]shelly[.]cloud$'),
 device_id text not null check(device_id ~ '^([a-f0-9]{6,32}|xb[0-9]{1,15})$'),
 observed_at bigint not null check(observed_at>0), device jsonb,
 primary key(owner_id,house,server,device_id)
);
create table if not exists public.casa_shelly_refresh (
 owner_id uuid not null references auth.users(id) on delete cascade default auth.uid(),
 house text not null check(house in ('t2','duplex')),
 server text not null check(server ~ '^https://shelly-[a-zA-Z0-9-]+[.]shelly[.]cloud$'),
 device_id text not null check(device_id ~ '^([a-f0-9]{6,32}|xb[0-9]{1,15})$'),
 requested_at timestamptz not null default now(), primary key(owner_id,house,server,device_id)
);
alter table public.casa_shelly_live enable row level security;
alter table public.casa_shelly_refresh enable row level security;
revoke all on public.casa_shelly_live,public.casa_shelly_refresh from public,anon,authenticated;
grant select on public.casa_shelly_live,public.casa_shelly_refresh to authenticated;
drop policy if exists casa_shelly_live_owner on public.casa_shelly_live;
create policy casa_shelly_live_owner on public.casa_shelly_live for select to authenticated using(owner_id=(select auth.uid()));
drop policy if exists casa_shelly_refresh_owner on public.casa_shelly_refresh;
create policy casa_shelly_refresh_owner on public.casa_shelly_refresh for select to authenticated using(owner_id=(select auth.uid()));

create or replace function public.casa_publish_shelly_live(p_house text,p_writer uuid,p_server text,p_rows jsonb) returns text
language plpgsql security definer set search_path='' as $$
declare caller uuid:=auth.uid(); item jsonb; current_writer uuid; expires timestamptz;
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
  on conflict(owner_id,house,server,device_id) do update set observed_at=excluded.observed_at,device=excluded.device where excluded.observed_at>casa_shelly_live.observed_at;
 end loop;
 -- Bound obsolete associations without retaining an extra history.
 delete from public.casa_shelly_live where owner_id=caller and house=p_house and observed_at<extract(epoch from now()-interval '1 day')*1000;
 return 'saved';
end;$$;

create or replace function public.casa_request_shelly_refresh(p_house text,p_server text,p_ids jsonb) returns text
language plpgsql security definer set search_path='' as $$
declare caller uuid:=auth.uid(); item jsonb;
begin
 if caller is null then raise exception 'Authentication required' using errcode='42501';end if;
 if p_house is null or p_house not in ('t2','duplex') or p_server is null or p_server !~ '^https://shelly-[a-zA-Z0-9-]+[.]shelly[.]cloud$'
  or p_ids is null or jsonb_typeof(p_ids)<>'array' or jsonb_array_length(p_ids) not between 1 and 10 then raise exception 'Invalid refresh' using errcode='22023';end if;
 for item in select value from jsonb_array_elements(p_ids) loop
  if jsonb_typeof(item)<>'string' or item#>>'{}' !~ '^([a-f0-9]{6,32}|xb[0-9]{1,15})$' then raise exception 'Invalid device' using errcode='22023';end if;
  -- Requests contain only IDs. No command, credential or automatic actuation.
  insert into public.casa_shelly_refresh(owner_id,house,server,device_id,requested_at) values(caller,p_house,p_server,item#>>'{}',clock_timestamp())
   on conflict(owner_id,house,server,device_id) do update set requested_at=excluded.requested_at;
 end loop;
 delete from public.casa_shelly_refresh where owner_id=caller and house=p_house and requested_at<now()-interval '2 minutes';
 return 'requested';
end;$$;
revoke all on function public.casa_publish_shelly_live(text,uuid,text,jsonb),public.casa_request_shelly_refresh(text,text,jsonb) from public,anon;
grant execute on function public.casa_publish_shelly_live(text,uuid,text,jsonb),public.casa_request_shelly_refresh(text,text,jsonb) to authenticated;
do $$begin
 if exists(select 1 from pg_publication where pubname='supabase_realtime') then
  if not exists(select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='casa_shelly_live') then alter publication supabase_realtime add table public.casa_shelly_live;end if;
  if not exists(select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='casa_shelly_refresh') then alter publication supabase_realtime add table public.casa_shelly_refresh;end if;
 end if;
end;$$;
commit;
