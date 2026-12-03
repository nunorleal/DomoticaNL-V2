begin;

alter table public.casa_plant_preferences
  drop constraint if exists casa_plant_preferences_setting_check,
  drop constraint if exists casa_plant_preferences_check,
  drop constraint if exists casa_plant_preferences_value_check,
  drop constraint if exists casa_plant_preferences_editable_check,
  add constraint casa_plant_preferences_editable_check check ((
    octet_length(value::text) <= 262144
    and (
      (setting = 'presence-rules' and jsonb_typeof(value) = 'object' and value->>'version' = '1' and jsonb_typeof(value->'enabled') = 'boolean' and jsonb_typeof(value->'rules') = 'array' and jsonb_array_length(value->'rules') <= 64)
      or (setting = 'christmas-tree-presence' and jsonb_typeof(value) = 'boolean')
      or (setting = 'presence-config' and jsonb_typeof(value) = 'object' and not (value ?| array['key','authKey','password']))
      or (setting = 'shelly-disabled' and jsonb_typeof(value) = 'array')
      or (setting = 'shelly-config' and jsonb_typeof(value) = 'object' and not (value ?| array['authKey','rememberKey']))
      or (setting = 'environment-mode' and value in ('"auto"', '"day"', '"night"'))
      or (setting = 'screensaver-delay' and value in ('0','15','30','60','120','300','600','900','1800'))
      or (setting = 'banner-scale' and value in ('60','65','70','75','80','85','90','95','100','105','110','115','120','125','130','135','140','145','150','155','160'))
      or (setting in ('weather-city', 'meteo-settings') and jsonb_typeof(value) = 'object')
      or (setting ~ '^room-name:[a-z0-9:-]{1,55}$' and jsonb_typeof(value) = 'string')
      or (setting = 'energy-tariff' and jsonb_typeof(value) = 'object' and not (value ? 'globalTotals'))
      or (setting in ('timer-preset:heater-dialog','timer-preset:dehumidifier-dialog') and jsonb_typeof(value) = 'array')
      or (house = 't2' and setting in ('media-labels','office-labels') and jsonb_typeof(value) = 'boolean')
      or ((
          (house = 't2' and setting ~ '^banner-position:room:[a-z0-9-]{1,40}$')
          or (house = 'duplex' and setting ~ '^banner-position:(room|sensor|alarm|fan|ev):(-1|3|4):[a-z0-9-]{1,40}$')
        )
        and jsonb_typeof(value) = 'object'
        and jsonb_typeof(value->'x') = 'number' and jsonb_typeof(value->'y') = 'number'
        and value - array['x','y'] = '{}'::jsonb
        and (value->'x') between '0'::jsonb and case when house='t2' then '100'::jsonb else '1600'::jsonb end
        and (value->'y') between '0'::jsonb and case when house='t2' then '100'::jsonb else '1600'::jsonb end)
    )
  ) is true);


-- Stale offline queues and older app versions cannot overwrite newer configuration.
create or replace function public.casa_keep_latest_plant_change()
returns trigger language plpgsql set search_path = '' as $$
begin
  if new.changed_at <= old.changed_at then return old; end if;
  return new;
end;
$$;
revoke all on function public.casa_keep_latest_plant_change() from public, anon, authenticated;
alter table public.casa_plant_settings add column if not exists changed_at bigint not null default 0;
drop trigger if exists keep_latest_plant_change on public.casa_plant_settings;
create trigger keep_latest_plant_change before update on public.casa_plant_settings for each row execute function public.casa_keep_latest_plant_change();
alter table public.casa_plant_positions add column if not exists changed_at bigint not null default 0;
drop trigger if exists keep_latest_plant_change on public.casa_plant_positions;
create trigger keep_latest_plant_change before update on public.casa_plant_positions for each row execute function public.casa_keep_latest_plant_change();
alter table public.casa_plant_preferences add column if not exists changed_at bigint not null default 0;
drop trigger if exists keep_latest_plant_change on public.casa_plant_preferences;
create trigger keep_latest_plant_change before update on public.casa_plant_preferences for each row execute function public.casa_keep_latest_plant_change();

commit;

