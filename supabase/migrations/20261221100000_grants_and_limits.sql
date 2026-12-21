-- Permisos independientes de la configuración del proyecto: si Supabase concede permisos por
-- defecto a las tablas nuevas, aquí se retiran y solo quedan los de la política (ADR-002).
revoke all on all tables in schema public from public, anon, authenticated;
revoke all on all sequences in schema public from public, anon, authenticated;

grant select on public.profiles, public.categories, public.tickets, public.ticket_events to authenticated;
grant update (owner_id) on public.categories to authenticated;
grant update (status, category) on public.tickets to authenticated;

-- Freno al abuso: cada cambio deja una fila en el historial, así que se limita cuántos puede
-- hacer un usuario por hora. Vale también para quien llame a la API sin pasar por la aplicación.
create index ticket_events_actor_idx on public.ticket_events (actor_id, created_at);

create or replace function public.limit_user_changes()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if auth.role() = 'authenticated' and (
    select count(*) from public.ticket_events
     where actor_id = auth.uid() and created_at > now() - interval '1 hour'
  ) >= 300 then
    raise exception 'Demasiados cambios en una hora' using errcode = '42501';
  end if;
  return new;
end;
$$;

create trigger a_limit_user_changes before update on public.tickets
  for each row execute function public.limit_user_changes();
create trigger a_limit_user_changes before update on public.categories
  for each row execute function public.limit_user_changes();

revoke execute on function public.limit_user_changes() from public, anon, authenticated;
