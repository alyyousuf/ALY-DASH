create table if not exists public.dashboard_admins (
  user_id uuid primary key references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);

alter table public.dashboard_admins enable row level security;
revoke all on public.dashboard_admins from anon, authenticated;
grant select on public.dashboard_admins to authenticated;

drop policy if exists "Dashboard admins can read their own access" on public.dashboard_admins;
create policy "Dashboard admins can read their own access"
  on public.dashboard_admins
  for select
  to authenticated
  using (user_id = (select auth.uid()));

alter table public.aly_categories enable row level security;
alter table public.aly_items enable row level security;
revoke all on public.aly_categories, public.aly_items from anon, authenticated;
grant select, insert, update, delete on public.aly_categories, public.aly_items to authenticated;

drop policy if exists "Dashboard admins manage categories" on public.aly_categories;
create policy "Dashboard admins manage categories"
  on public.aly_categories
  for all
  to authenticated
  using (
    exists (
      select 1
      from public.dashboard_admins
      where user_id = (select auth.uid())
    )
  )
  with check (
    exists (
      select 1
      from public.dashboard_admins
      where user_id = (select auth.uid())
    )
  );

drop policy if exists "Dashboard admins manage items" on public.aly_items;
create policy "Dashboard admins manage items"
  on public.aly_items
  for all
  to authenticated
  using (
    exists (
      select 1
      from public.dashboard_admins
      where user_id = (select auth.uid())
    )
  )
  with check (
    exists (
      select 1
      from public.dashboard_admins
      where user_id = (select auth.uid())
    )
  );
