begin;
alter publication supabase_realtime add table public.casa_plant_settings,public.casa_plant_positions,public.casa_plant_preferences;
commit;
