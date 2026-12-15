-- NOM-1 · T18 · Tiempo real (R28; A17). Supabase Realtime respeta RLS.
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table public.tickets;
  end if;
end $$;
