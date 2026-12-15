-- NOM-1 · Revisión de fase 5 (spec-reviewer + security-reviewer).
-- A6 como control en la BD: una clasificación guardada no se deshace (evita que una carrera
-- importación/reintento marque «failed» un ticket ya clasificado y luego lo reclasifique).
create or replace function public.tickets_classification_guard()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
begin
  if old.classification_status = 'classified' and new.classification_status is distinct from 'classified' then
    raise exception 'A6: un ticket clasificado no vuelve a pending/failed' using errcode = '23514';
  end if;
  return new;
end;
$$;

create trigger tickets_classification_guard
  before update of classification_status on public.tickets
  for each row execute function public.tickets_classification_guard();

-- Higiene: las funciones security definer no se exponen a PUBLIC/anon.
revoke execute on function public.is_admin() from public, anon;
grant execute on function public.is_admin() to authenticated, service_role;
revoke execute on function public.tickets_before_write() from public, anon;
revoke execute on function public.tickets_after_write() from public, anon;
revoke execute on function public.categories_owner_changed() from public, anon;
revoke execute on function public.tickets_classification_guard() from public, anon;
