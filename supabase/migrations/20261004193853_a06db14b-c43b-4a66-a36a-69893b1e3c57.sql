create table public.profiles (
  id uuid primary key,
  display_name text not null default '' check (char_length(display_name) <= 80),
  currency text not null default 'INR',
  default_budget numeric(14,2) not null default 20000 check (default_budget >= 0),
  show_decimals boolean not null default false,
  default_payment_method text not null default 'UPI',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
grant select, insert, update on public.profiles to authenticated;
grant all on public.profiles to service_role;
alter table public.profiles enable row level security;
create policy "own profile select" on public.profiles for select to authenticated using (auth.uid() = id);
create policy "own profile insert" on public.profiles for insert to authenticated with check (auth.uid() = id);
create policy "own profile update" on public.profiles for update to authenticated using (auth.uid() = id) with check (auth.uid() = id);

create table public.expenses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid(),
  title text not null check (char_length(title) between 1 and 120),
  amount numeric(14,2) not null check (amount > 0),
  category text not null,
  date date not null,
  payment_method text not null,
  notes text not null default '' check (char_length(notes) <= 500),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
grant select, insert, update, delete on public.expenses to authenticated;
grant all on public.expenses to service_role;
alter table public.expenses enable row level security;
create policy "own expenses select" on public.expenses for select to authenticated using (auth.uid() = user_id);
create policy "own expenses insert" on public.expenses for insert to authenticated with check (auth.uid() = user_id);
create policy "own expenses update" on public.expenses for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "own expenses delete" on public.expenses for delete to authenticated using (auth.uid() = user_id);
create index expenses_user_date_idx on public.expenses (user_id, date desc);

create table public.income (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid(),
  title text not null check (char_length(title) between 1 and 120),
  amount numeric(14,2) not null check (amount > 0),
  category text not null,
  date date not null,
  notes text not null default '' check (char_length(notes) <= 500),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
grant select, insert, update, delete on public.income to authenticated;
grant all on public.income to service_role;
alter table public.income enable row level security;
create policy "own income select" on public.income for select to authenticated using (auth.uid() = user_id);
create policy "own income insert" on public.income for insert to authenticated with check (auth.uid() = user_id);
create policy "own income update" on public.income for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "own income delete" on public.income for delete to authenticated using (auth.uid() = user_id);
create index income_user_date_idx on public.income (user_id, date desc);

create table public.budgets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid(),
  month text not null check (month ~ '^\d{4}-\d{2}$'),
  amount numeric(14,2) not null check (amount >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, month)
);
grant select, insert, update, delete on public.budgets to authenticated;
grant all on public.budgets to service_role;
alter table public.budgets enable row level security;
create policy "own budgets select" on public.budgets for select to authenticated using (auth.uid() = user_id);
create policy "own budgets insert" on public.budgets for insert to authenticated with check (auth.uid() = user_id);
create policy "own budgets update" on public.budgets for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "own budgets delete" on public.budgets for delete to authenticated using (auth.uid() = user_id);

create or replace function public.touch_updated_at() returns trigger language plpgsql set search_path = public as $$
begin new.updated_at = now(); return new; end $$;
create trigger t_profiles before update on public.profiles for each row execute function public.touch_updated_at();
create trigger t_expenses before update on public.expenses for each row execute function public.touch_updated_at();
create trigger t_income before update on public.income for each row execute function public.touch_updated_at();
create trigger t_budgets before update on public.budgets for each row execute function public.touch_updated_at();

create or replace function public.handle_new_user() returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, coalesce(new.raw_user_meta_data->>'display_name', ''))
  on conflict (id) do nothing;
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();