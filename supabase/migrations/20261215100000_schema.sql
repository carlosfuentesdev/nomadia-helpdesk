-- NOM-1 · T3 · Esquema base (R3, R11, R25, R32)
-- Nota: el proyecto tiene desactivados los grants automáticos; cada permiso se concede
-- explícitamente en la migración de RLS.

create type public.user_role as enum ('admin', 'owner');
create type public.ticket_status as enum ('new', 'in_progress', 'waiting_customer', 'resolved');
create type public.ticket_source as enum ('email', 'manual');
create type public.classification_status as enum ('pending', 'classified', 'failed');

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text not null,
  role public.user_role not null default 'owner',
  created_at timestamptz not null default now()
);

-- La relación categoría → responsable vive aquí (R11).
create table public.categories (
  slug text primary key check (slug ~ '^[a-z_]+$'),
  name text not null,
  description text not null,
  owner_id uuid not null references public.profiles (id),
  updated_at timestamptz not null default now()
);

create table public.tickets (
  id uuid primary key default gen_random_uuid(),
  -- MAIL-0xx para los correos del pool; null en altas manuales. Garantiza la idempotencia (R2).
  source_ref text unique,
  source public.ticket_source not null,
  from_name text not null,
  from_email text not null check (position('@' in from_email) > 1),
  subject text not null check (length(subject) between 1 and 500),
  body text not null check (length(body) between 1 and 20000),
  received_at timestamptz not null,
  -- Categoría vigente (la del modelo o la corregida por el admin) y su responsable.
  category text references public.categories (slug),
  owner_id uuid references public.profiles (id),
  status public.ticket_status not null default 'new',
  -- Resultado del modelo: se conserva aunque el admin corrija (R13).
  ai_category text references public.categories (slug),
  ai_confidence numeric(3, 2) check (ai_confidence between 0 and 1),
  ai_reason text,
  ai_summary text,
  ai_provider text,
  ai_model text,
  classification_status public.classification_status not null default 'pending',
  classification_error text,
  classification_attempts integer not null default 0,
  classified_at timestamptz,
  created_by uuid references public.profiles (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint classified_has_category check (classification_status <> 'classified' or (category is not null and ai_category is not null))
);

create index tickets_owner_status_idx on public.tickets (owner_id, status);
create index tickets_category_idx on public.tickets (category);
create index tickets_classification_idx on public.tickets (classification_status);

-- Historial de cambios (R25): quién y cuándo. actor_id null = sistema.
create table public.ticket_events (
  id bigint generated always as identity primary key,
  ticket_id uuid not null references public.tickets (id) on delete cascade,
  actor_id uuid references public.profiles (id),
  type text not null check (type in ('classified', 'status', 'category', 'owner')),
  from_value text,
  to_value text,
  created_at timestamptz not null default now()
);

create index ticket_events_ticket_idx on public.ticket_events (ticket_id, created_at);
