begin;
create table if not exists public.casa_app_update_requests (
 owner_id uuid not null references auth.users(id) on delete cascade,
 house text not null check(house in ('t2','duplex')),
 request_id uuid not null,requested_by uuid not null,
 requested_at timestamptz not null default now(),expires_at timestamptz not null,
 primary key(owner_id,house)
);
create table if not exists public.casa_app_update_receipts (
 owner_id uuid not null references auth.users(id) on delete cascade,
 house text not null check(house in ('t2','duplex')),device_id uuid not null,request_id uuid not null,
 status text not null check(status in ('checking','waiting','reloading','current','error')),
 app_version text,message text not null default '',updated_at timestamptz not null default now(),
 primary key(owner_id,house,device_id)
);
alter table public.casa_app_update_requests enable row level security;
alter table public.casa_app_update_receipts enable row level security;
revoke all on public.casa_app_update_requests,public.casa_app_update_receipts from public,anon,authenticated;
grant select on public.casa_app_update_requests,public.casa_app_update_receipts to authenticated;
do $$begin
 if not exists(select 1 from pg_catalog.pg_policies where schemaname='public' and tablename='casa_app_update_requests' and policyname='casa_app_update_requests_owner') then
  create policy casa_app_update_requests_owner on public.casa_app_update_requests for select to authenticated using(owner_id=(select auth.uid()));
 end if;
end;$$;
do $$begin
 if not exists(select 1 from pg_catalog.pg_policies where schemaname='public' and tablename='casa_app_update_receipts' and policyname='casa_app_update_receipts_owner') then
  create policy casa_app_update_receipts_owner on public.casa_app_update_receipts for select to authenticated using(owner_id=(select auth.uid()));
 end if;
end;$$;

create or replace function public.casa_request_app_updates(p_house text,p_device uuid,p_request uuid,p_all boolean)
returns text language plpgsql security definer set search_path='' as $$
declare caller uuid:=auth.uid();target text;stamp timestamptz:=clock_timestamp();
begin
 if caller is null then raise exception 'Authentication required' using errcode='42501';end if;
 if p_house is null or p_house not in ('t2','duplex') or p_device is null or p_request is null or p_all is null then raise exception 'Invalid request' using errcode='22023';end if;
 if not exists(select 1 from public.casa_app_devices where owner_id=caller and house=p_house and device_id=p_device and last_seen>stamp-interval '2 minutes') then raise exception 'Source not registered' using errcode='42501';end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(caller::text||':app-updates',0));
 foreach target in array(case when p_all then array['t2','duplex'] else array[p_house] end) loop
  insert into public.casa_app_update_requests(owner_id,house,request_id,requested_by,requested_at,expires_at)
   values(caller,target,p_request,p_device,stamp,stamp+interval '7 days')
   on conflict(owner_id,house) do update set request_id=excluded.request_id,requested_by=excluded.requested_by,requested_at=excluded.requested_at,expires_at=excluded.expires_at
   where casa_app_update_requests.request_id is distinct from excluded.request_id;
 end loop;
 return 'requested';
end;$$;

create or replace function public.casa_ack_app_update(p_house text,p_device uuid,p_request uuid,p_status text,p_version text,p_message text)
returns text language plpgsql security definer set search_path='' as $$
declare caller uuid:=auth.uid();stamp timestamptz:=clock_timestamp();
begin
 if caller is null then raise exception 'Authentication required' using errcode='42501';end if;
 if p_house is null or p_house not in ('t2','duplex') or p_device is null or p_request is null or p_status is null or p_status not in ('checking','waiting','reloading','current','error')
  or (p_version is not null and p_version !~ '^[0-9]{1,4}([.][0-9]{1,6}){1,3}$') then raise exception 'Invalid acknowledgement' using errcode='22023';end if;
 if not exists(select 1 from public.casa_app_devices where owner_id=caller and house=p_house and device_id=p_device) then raise exception 'Device not registered' using errcode='42501';end if;
 -- A stale acknowledgement cannot overwrite the receipt for a newer request.
 perform 1 from public.casa_app_update_requests where owner_id=caller and house=p_house and request_id=p_request and expires_at>stamp for share;
 if not found then return 'stale';end if;
 insert into public.casa_app_update_receipts(owner_id,house,device_id,request_id,status,app_version,message,updated_at)
  values(caller,p_house,p_device,p_request,p_status,p_version,left(coalesce(p_message,''),160),stamp)
  on conflict(owner_id,house,device_id) do update set request_id=excluded.request_id,status=excluded.status,app_version=excluded.app_version,message=excluded.message,updated_at=excluded.updated_at;
 return 'saved';
end;$$;
revoke all on function public.casa_request_app_updates(text,uuid,uuid,boolean),public.casa_ack_app_update(text,uuid,uuid,text,text,text) from public,anon,authenticated;
grant execute on function public.casa_request_app_updates(text,uuid,uuid,boolean),public.casa_ack_app_update(text,uuid,uuid,text,text,text) to authenticated;
do $$begin
 if exists(select 1 from pg_publication where pubname='supabase_realtime') then
  if not exists(select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='casa_app_update_requests') then alter publication supabase_realtime add table public.casa_app_update_requests;end if;
  if not exists(select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='casa_app_update_receipts') then alter publication supabase_realtime add table public.casa_app_update_receipts;end if;
 end if;
end;$$;
commit;
