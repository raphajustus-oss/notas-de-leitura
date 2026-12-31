-- Glossário: palavras e expressões anotadas durante a leitura, com o significado.
-- Cada palavra pertence a um livro e, como o resto, só é vista por quem a criou.

create table public.words (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  book_id uuid not null references public.books (id) on delete cascade,
  term text not null check (btrim(term) <> ''),
  meaning text not null default '',
  -- Frase do livro em que a palavra apareceu.
  context text,
  page integer,
  created_at timestamptz not null default now(),
  -- Para a busca: palavra e significado, sem acento e em minúsculas.
  search_text text generated always as (lower(public.f_unaccent(term || ' ' || meaning))) stored
);

create index words_user_id_idx on public.words (user_id);
create index words_book_id_idx on public.words (book_id);

alter table public.words enable row level security;

create policy "dono" on public.words for all to authenticated
  using (user_id = (select auth.uid()))
  with check (
    user_id = (select auth.uid())
    and exists (select 1 from public.books b where b.id = book_id and b.user_id = (select auth.uid()))
  );

grant select, insert, update, delete on public.words to authenticated;
