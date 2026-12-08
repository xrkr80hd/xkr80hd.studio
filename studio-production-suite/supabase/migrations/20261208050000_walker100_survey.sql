-- Walker 100 class survey answers. One row per email per class day.
create table if not exists public.walker100_responses (
  id bigint generated always as identity primary key,
  class_day date not null,
  email text not null,
  name text not null,
  answers jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (class_day, email)
);
alter table public.walker100_responses enable row level security;
revoke all on public.walker100_responses from anon, authenticated;
grant select, insert, update, delete on public.walker100_responses to service_role;
grant usage, select on all sequences in schema public to service_role;
