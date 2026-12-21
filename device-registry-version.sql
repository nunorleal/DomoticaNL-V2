begin;
-- Run after device-registry.sql. Unknown versions stay null; existing roles are unchanged.
alter table public.casa_app_devices add column if not exists app_version text check(app_version is null or app_version ~ '^[0-9]{1,3}[.][0-9]{1,3}([.][0-9]{1,3})?$');
create or replace function public.casa_device_registry(p_house text,p_device uuid,p_name text,p_writer uuid,p_ready boolean,p_reason text,p_version text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare caller uuid:=auth.uid(); req public.casa_writer_requests%rowtype; lease uuid; seen timestamptz:=clock_timestamp(); out_devices jsonb;
begin
 if caller is null then raise exception 'Authentication required' using errcode='42501'; end if;
 if p_house is null or p_house not in ('t2','duplex') or p_device is null or p_writer is null or p_ready is null or p_name is null or length(trim(p_name)) not between 1 and 60 then raise exception 'Invalid device' using errcode='22023'; end if;
 if p_version is not null and p_version !~ '^[0-9]{1,3}[.][0-9]{1,3}([.][0-9]{1,3})?$' then raise exception 'Invalid app version' using errcode='22023';end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(caller::text||':'||p_house,0));
 insert into public.casa_app_devices(owner_id,house,device_id,name,writer_key,last_seen,ready,reason,app_version)
 values(caller,p_house,p_device,trim(p_name),p_writer,seen,p_ready,left(coalesce(p_reason,''),160),p_version)
 on conflict(owner_id,house,device_id) do update set name=excluded.name,writer_key=excluded.writer_key,last_seen=excluded.last_seen,ready=excluded.ready,reason=excluded.reason,app_version=coalesce(excluded.app_version,casa_app_devices.app_version);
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
 select coalesce(jsonb_agg(jsonb_build_object('id',d.device_id,'name',d.name,'version',d.app_version,'lastSeen',d.last_seen,'ready',d.ready,'reason',d.reason,'emitter',coalesce(h.writer_key=d.writer_key and h.writer_expires_at>seen,false)) order by d.last_seen desc),'[]'::jsonb) into out_devices
 from public.casa_app_devices d left join public.casa_energy_history h on h.owner_id=d.owner_id and h.house=d.house where d.owner_id=caller and d.house=p_house;
 select * into req from public.casa_writer_requests where owner_id=caller and house=p_house;
 return jsonb_build_object('serverNow',seen,'devices',out_devices,'request',case when req.request_id is null then null else jsonb_build_object('id',req.request_id,'target',req.target_id,'status',req.status,'at',req.requested_at) end);
end; $$;

-- Preserve the exact old RPC for clients that have not yet updated. Their heartbeat
-- does not erase the last explicitly communicated version for that installation.
create or replace function public.casa_device_registry(p_house text,p_device uuid,p_name text,p_writer uuid,p_ready boolean,p_reason text)
returns jsonb language sql security definer set search_path='' as $$
 select public.casa_device_registry(p_house,p_device,p_name,p_writer,p_ready,p_reason,null::text);
$$;
revoke all on function public.casa_device_registry(text,uuid,text,uuid,boolean,text,text) from public,anon,authenticated;
grant execute on function public.casa_device_registry(text,uuid,text,uuid,boolean,text,text) to authenticated;
commit;
