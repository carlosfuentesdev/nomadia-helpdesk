-- NOM-1 · T5 · Autorización en la base de datos (R24; ADR-002)
-- La publishable key viaja al navegador: estos permisos son el control real, no la UI.

alter table public.profiles enable row level security;
alter table public.categories enable row level security;
alter table public.tickets enable row level security;
alter table public.ticket_events enable row level security;

-- Grants explícitos (los automáticos están desactivados en el proyecto).
grant usage on schema public to authenticated, service_role;
grant all on all tables in schema public to service_role;
grant usage, select on all sequences in schema public to service_role;
grant execute on function public.is_admin() to authenticated, service_role;

grant select on public.profiles to authenticated;
grant select on public.categories to authenticated;
grant update (owner_id) on public.categories to authenticated;
grant select on public.tickets to authenticated;
-- Columnas que un usuario puede tocar: estado (owner y admin) y categoría (solo admin, por trigger).
grant update (status, category) on public.tickets to authenticated;
grant select on public.ticket_events to authenticated;

-- profiles: cada uno se ve a sí mismo; el admin ve a todos.
create policy profiles_select on public.profiles
  for select to authenticated
  using (id = auth.uid() or public.is_admin());

-- categories: todos leen (nombres en la UI); solo el admin cambia el responsable.
create policy categories_select on public.categories
  for select to authenticated using (true);
create policy categories_update_admin on public.categories
  for update to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- tickets: el responsable ve y mueve solo los suyos; el admin, todos. Sin insert ni delete:
-- las altas pasan por el servidor (importación y alta manual).
create policy tickets_select on public.tickets
  for select to authenticated
  using (owner_id = auth.uid() or public.is_admin());
create policy tickets_update on public.tickets
  for update to authenticated
  using (owner_id = auth.uid() or public.is_admin())
  with check (owner_id = auth.uid() or public.is_admin());

-- Historial: visible si el ticket es visible.
create policy ticket_events_select on public.ticket_events
  for select to authenticated
  using (exists (select 1 from public.tickets t where t.id = ticket_id));
