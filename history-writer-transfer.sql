begin;
create or replace function public.casa_force_energy_writer(p_house text, p_writer uuid)
returns text language plpgsql security definer set search_path = '' as $$
declare caller uuid := auth.uid();
begin
  if caller is null then raise exception 'Authentication required' using errcode = '42501'; end if;
  if p_house is null or p_house not in ('t2','duplex') or p_writer is null then
    raise exception 'Invalid writer' using errcode = '22023';
  end if;
  update public.casa_energy_history
    set writer_key=p_writer, writer_expires_at=clock_timestamp()+interval '6 minutes'
    where owner_id=caller and house=p_house;
  if found then return 'claimed'; end if;
  return 'no_history';
end;
$$;
revoke all on function public.casa_force_energy_writer(text,uuid) from public,anon,authenticated;
grant execute on function public.casa_force_energy_writer(text,uuid) to authenticated;
commit;
