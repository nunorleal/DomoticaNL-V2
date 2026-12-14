begin;
create table if not exists public.casa_app_devices (
 owner_id uuid not null references auth.users(id) on delete cascade,
 house text not null check(house in ('t2','duplex')),
 device_id uuid not null,
 name text not null check(length(name) between 1 and 60),
 writer_key uuid not null,
 last_seen timestamptz not null default now(),
 ready boolean not null default false,
 reason text not null default '',
 primary key(owner_id,house,device_id)
);
create table if not exists public.casa_writer_requests (
 owner_id uuid not null references auth.users(id) on delete cascade,
 house text not null check(house in ('t2','duplex')),
 request_id uuid not null,
 target_id uuid not null,
 expected_writer uuid,
 status text not null check(status in ('pending','accepted','cancelled','expired')),
 requested_at timestamptz not null default now(),
 completed_at timestamptz,
 primary key(owner_id,house)
);
alter table public.casa_app_devices enable row level security;
alter table public.casa_writer_requests enable row level security;
revoke all on public.casa_app_devices,public.casa_writer_requests from public,anon,authenticated;
-- Device keys and account identifiers are never returned to clients by the registry.
create or replace function public.casa_device_registry(p_house text,p_device uuid,p_name text,p_writer uuid,p_ready boolean,p_reason text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare caller uuid:=auth.uid(); req public.casa_writer_requests%rowtype; lease uuid; seen timestamptz:=clock_timestamp(); out_devices jsonb;
begin
 if caller is null then raise exception 'Authentication required' using errcode='42501'; end if;
 if p_house is null or p_house not in ('t2','duplex') or p_device is null or p_writer is null or p_ready is null or p_name is null or length(trim(p_name)) not between 1 and 60 then raise exception 'Invalid device' using errcode='22023'; end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(caller::text||':'||p_house,0));
 insert into public.casa_app_devices(owner_id,house,device_id,name,writer_key,last_seen,ready,reason)
 values(caller,p_house,p_device,trim(p_name),p_writer,seen,p_ready,left(coalesce(p_reason,''),160))
 on conflict(owner_id,house,device_id) do update set name=excluded.name,writer_key=excluded.writer_key,last_seen=excluded.last_seen,ready=excluded.ready,reason=excluded.reason;
 select * into req from public.casa_writer_requests where owner_id=caller and house=p_house for update;
 if req.status='pending' then
  if req.requested_at < seen-interval '10 minutes' then
   update public.casa_writer_requests set status='expired',completed_at=seen where owner_id=caller and house=p_house;
  elsif req.target_id=p_device and p_ready then
   select writer_key into lease from public.casa_energy_history where owner_id=caller and house=p_house for update;
   if lease is not distinct from req.expected_writer then
    update public.casa_energy_history set writer_key=p_writer,writer_expires_at=seen+interval '6 minutes' where owner_id=caller and house=p_house;
    if found then
     update public.casa_writer_requests set status='accepted',completed_at=seen where owner_id=caller and house=p_house;
    end if;
   else
    update public.casa_writer_requests set status='cancelled',completed_at=seen where owner_id=caller and house=p_house;
   end if;
  end if;
 end if;
 select coalesce(jsonb_agg(jsonb_build_object('id',d.device_id,'name',d.name,'lastSeen',d.last_seen,'ready',d.ready,'reason',d.reason,'emitter',coalesce(h.writer_key=d.writer_key and h.writer_expires_at>seen,false)) order by d.last_seen desc),'[]'::jsonb) into out_devices
 from public.casa_app_devices d left join public.casa_energy_history h on h.owner_id=d.owner_id and h.house=d.house where d.owner_id=caller and d.house=p_house;
 select * into req from public.casa_writer_requests where owner_id=caller and house=p_house;
 return jsonb_build_object('serverNow',seen,'devices',out_devices,'request',case when req.request_id is null then null else jsonb_build_object('id',req.request_id,'target',req.target_id,'status',req.status,'at',req.requested_at) end);
end; $$;
create or replace function public.casa_request_device_writer(p_house text,p_device uuid,p_target uuid,p_request uuid)
returns text language plpgsql security definer set search_path='' as $$
declare caller uuid:=auth.uid(); lease uuid;
begin
 if caller is null then raise exception 'Authentication required' using errcode='42501'; end if;
 if p_house is null or p_house not in ('t2','duplex') or p_device is null or p_target is null or p_request is null then raise exception 'Invalid request' using errcode='22023'; end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(caller::text||':'||p_house,0));
 if not exists(select 1 from public.casa_app_devices where owner_id=caller and house=p_house and device_id=p_device and last_seen>clock_timestamp()-interval '2 minutes') then raise exception 'Source not registered'; end if;
 if not exists(select 1 from public.casa_app_devices where owner_id=caller and house=p_house and device_id=p_target) then raise exception 'Unknown target'; end if;
 select writer_key into lease from public.casa_energy_history where owner_id=caller and house=p_house for update;
 if not found then return 'no_history'; end if;
 insert into public.casa_writer_requests(owner_id,house,request_id,target_id,expected_writer,status,requested_at,completed_at)
 values(caller,p_house,p_request,p_target,lease,'pending',clock_timestamp(),null)
 on conflict(owner_id,house) do update set request_id=excluded.request_id,target_id=excluded.target_id,expected_writer=excluded.expected_writer,status='pending',requested_at=excluded.requested_at,completed_at=null;
 return 'pending';
end; $$;
create or replace function public.casa_cancel_device_writer(p_house text,p_request uuid)
returns boolean language plpgsql security definer set search_path='' as $$
declare caller uuid:=auth.uid();
begin
 if caller is null then raise exception 'Authentication required' using errcode='42501'; end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(caller::text||':'||p_house,0));
 update public.casa_writer_requests set status='cancelled',completed_at=clock_timestamp() where owner_id=caller and house=p_house and request_id=p_request and status='pending';
 return found;
end; $$;
revoke all on function public.casa_device_registry(text,uuid,text,uuid,boolean,text),public.casa_request_device_writer(text,uuid,uuid,uuid),public.casa_cancel_device_writer(text,uuid) from public,anon,authenticated;
grant execute on function public.casa_device_registry(text,uuid,text,uuid,boolean,text),public.casa_request_device_writer(text,uuid,uuid,uuid),public.casa_cancel_device_writer(text,uuid) to authenticated;
commit;
