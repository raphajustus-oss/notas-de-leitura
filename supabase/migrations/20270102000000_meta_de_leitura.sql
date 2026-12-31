-- Meta de leitura: livros lidos por ano.
-- Cada livro pode ter a data em que foi terminado, e cada ano pode ter uma meta.

alter table public.books add column finished_on date;

create table public.reading_goals (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  year integer not null check (year between 1900 and 2200),
  target integer not null check (target between 1 and 1000),
  primary key (user_id, year)
);

alter table public.reading_goals enable row level security;

create policy "dono" on public.reading_goals for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

grant select, insert, update, delete on public.reading_goals to authenticated;
