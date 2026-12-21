-- SOLO para el proyecto de la demo pública: borra los tickets y deja los de partida.
-- No es una migración a propósito: en una instalación normal esta función no debe existir.
-- Todo ocurre en una transacción, así que un visitante nunca ve la demo a medias.
create or replace function public.restore_demo(p_owners jsonb, p_tickets jsonb)
returns integer
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  n integer;
begin
  delete from public.tickets where true; -- el historial cae en cascada
  update public.categories c set owner_id = (p_owners ->> c.slug)::uuid
   where c.owner_id is distinct from (p_owners ->> c.slug)::uuid;

  -- El responsable y el evento «classified» los ponen los triggers, como en una importación real.
  insert into public.tickets (id, source_ref, source, from_name, from_email, subject, body, received_at,
    category, ai_category, ai_confidence, ai_reason, ai_summary, ai_provider, ai_model,
    classification_status, classification_attempts, classified_at)
  select t.id, t.source_ref, 'email', t.from_name, t.from_email, t.subject, t.body, t.received_at,
    t.ai_category, t.ai_category, t.ai_confidence, t.ai_reason, t.ai_summary, t.ai_provider, t.ai_model,
    'classified', 1, t.classified_at
  from jsonb_populate_recordset(null::public.tickets, p_tickets) t;
  get diagnostics n = row_count;

  -- La corrección humana del único fallo del modelo (eval/gold.json).
  update public.tickets t set category = x.category
    from jsonb_populate_recordset(null::public.tickets, p_tickets) x
   where t.id = x.id and t.category is distinct from x.category;
  update public.ticket_events e set created_at = t.classified_at,
         actor_id = case when e.type = 'category' then (p_owners ->> 'admin')::uuid end
    from public.tickets t where t.id = e.ticket_id;
  return n;
end;
$$;

revoke execute on function public.restore_demo(jsonb, jsonb) from public, anon, authenticated;
grant execute on function public.restore_demo(jsonb, jsonb) to service_role;
