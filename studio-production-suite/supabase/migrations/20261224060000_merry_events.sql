-- Merry Chrih-Muss counters: page visits, track plays, downloads, video plays.
create table if not exists public.merry_events (
  request_id uuid primary key,
  event text not null check (event in ('visit', 'play', 'download', 'video_play')),
  source text,
  created_at timestamptz not null default now()
);
create index if not exists merry_events_event_created on public.merry_events (event, created_at);
alter table public.merry_events enable row level security;
revoke all on public.merry_events from anon, authenticated;
grant select, insert on public.merry_events to service_role;
