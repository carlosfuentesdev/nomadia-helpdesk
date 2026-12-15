-- NOM-1 · T4 · Asignación por trigger e historial (R12, R13, R25, R29; ADR-003; A7, A13)

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'admin');
$$;

-- BEFORE: el responsable sigue a la categoría; recategorizar devuelve el ticket a «Nuevo».
create or replace function public.tickets_before_write()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if tg_op = 'UPDATE' then
    -- Solo el admin (o el servidor con la secret key) puede cambiar la categoría.
    if new.category is distinct from old.category
       and auth.role() = 'authenticated' and not public.is_admin() then
      raise exception 'Solo el administrador puede cambiar la categoría' using errcode = '42501';
    end if;
    -- La propuesta del modelo es inmutable una vez clasificado (R13).
    if old.classification_status = 'classified'
       and new.ai_category is distinct from old.ai_category then
      raise exception 'ai_category no se modifica tras clasificar' using errcode = '23514';
    end if;
    -- A7: una recategorización (no la primera clasificación) vuelve a «Nuevo».
    if old.category is not null and new.category is distinct from old.category then
      new.status := 'new';
    end if;
    new.updated_at := now();
  end if;

  if tg_op = 'INSERT' or new.category is distinct from old.category then
    if new.category is null then
      new.owner_id := null;
    else
      select owner_id into new.owner_id from public.categories where slug = new.category;
    end if;
  end if;
  return new;
end;
$$;

create trigger tickets_before_write
  before insert or update on public.tickets
  for each row execute function public.tickets_before_write();

-- AFTER: historial de clasificación, categoría y estado.
create or replace function public.tickets_after_write()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if tg_op = 'INSERT' then
    if new.category is not null then
      insert into public.ticket_events (ticket_id, actor_id, type, to_value)
      values (new.id, null, 'classified', new.category);
    end if;
    return null;
  end if;

  if new.category is distinct from old.category then
    insert into public.ticket_events (ticket_id, actor_id, type, from_value, to_value)
    values (new.id, case when old.category is null then null else auth.uid() end,
            case when old.category is null then 'classified' else 'category' end,
            old.category, new.category);
  end if;
  if new.status is distinct from old.status then
    insert into public.ticket_events (ticket_id, actor_id, type, from_value, to_value)
    values (new.id, auth.uid(), 'status', old.status::text, new.status::text);
  end if;
  return null;
end;
$$;

create trigger tickets_after_write
  after insert or update on public.tickets
  for each row execute function public.tickets_after_write();

-- R29 + A13: cambiar el responsable de una categoría reasigna sus tickets abiertos;
-- los resueltos se quedan con quien los resolvió.
create or replace function public.categories_owner_changed()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  with targets as (
    select t.id, t.owner_id as prev
      from public.tickets t
     where t.category = new.slug and t.status <> 'resolved' and t.owner_id is distinct from new.owner_id
       for update
  ), moved as (
    update public.tickets t
       set owner_id = new.owner_id, updated_at = now()
      from targets
     where t.id = targets.id
    returning t.id, targets.prev
  )
  insert into public.ticket_events (ticket_id, actor_id, type, from_value, to_value)
  select id, auth.uid(), 'owner', prev::text, new.owner_id::text from moved;
  new.updated_at := now();
  return new;
end;
$$;

create trigger categories_owner_changed
  before update of owner_id on public.categories
  for each row when (old.owner_id is distinct from new.owner_id)
  execute function public.categories_owner_changed();
