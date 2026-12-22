-- RESPIRA: satu baris catatan belajar per pengguna, hanya dapat diakses pemiliknya.
create table if not exists public.respira_state (
  user_id uuid primary key references auth.users (id) on delete cascade,
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  constraint respira_state_object check (jsonb_typeof(data) = 'object'),
  constraint respira_state_size check (pg_column_size(data) < 1048576)
);

create or replace function public.respira_touch() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end $$;

drop trigger if exists respira_state_touch on public.respira_state;
create trigger respira_state_touch before insert or update on public.respira_state
  for each row execute function public.respira_touch();

alter table public.respira_state enable row level security;
alter table public.respira_state force row level security;

drop policy if exists "baca milik sendiri" on public.respira_state;
create policy "baca milik sendiri" on public.respira_state for select to authenticated using ((select auth.uid()) = user_id);
drop policy if exists "buat milik sendiri" on public.respira_state;
create policy "buat milik sendiri" on public.respira_state for insert to authenticated with check ((select auth.uid()) = user_id);
drop policy if exists "ubah milik sendiri" on public.respira_state;
create policy "ubah milik sendiri" on public.respira_state for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
drop policy if exists "hapus milik sendiri" on public.respira_state;
create policy "hapus milik sendiri" on public.respira_state for delete to authenticated using ((select auth.uid()) = user_id);

revoke all on public.respira_state from anon;
grant select, insert, update, delete on public.respira_state to authenticated;
