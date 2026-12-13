-- Finans eşitleme tablosu: her kullanıcının tek satırı, yalnızca kendisi görür.
create table if not exists public.finans_state (
  user_id uuid primary key references auth.users (id) on delete cascade,
  data jsonb not null,
  updated_at timestamptz not null default now()
);

alter table public.finans_state enable row level security;

drop policy if exists "kendi satiri okur" on public.finans_state;
drop policy if exists "kendi satirini ekler" on public.finans_state;
drop policy if exists "kendi satirini gunceller" on public.finans_state;
drop policy if exists "kendi satirini siler" on public.finans_state;

create policy "kendi satiri okur" on public.finans_state
  for select to authenticated using (auth.uid() = user_id);
create policy "kendi satirini ekler" on public.finans_state
  for insert to authenticated with check (auth.uid() = user_id);
create policy "kendi satirini gunceller" on public.finans_state
  for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "kendi satirini siler" on public.finans_state
  for delete to authenticated using (auth.uid() = user_id);
