-- Notas de leitura: esquema inicial.
-- Tabelas books, notes, tags e note_tags, busca por texto e bucket de fotos.
-- Tudo protegido por RLS: cada linha pertence a quem a criou (user_id = auth.uid()).

create extension if not exists unaccent with schema extensions;
create extension if not exists pg_trgm with schema extensions;

-- ---------------------------------------------------------------------------
-- Texto sem acento
-- ---------------------------------------------------------------------------

-- unaccent() não é IMMUTABLE; este invólucro permite usá-lo em coluna gerada e índice.
create or replace function public.f_unaccent(input text)
returns text
language sql
immutable
parallel safe
strict
set search_path = ''
as $$
  select extensions.unaccent('extensions.unaccent'::regdictionary, input)
$$;

-- Configuração "simple" com unaccent: serve para português e inglês
-- e não depende de acento ("coracao" acha "coração").
create text search configuration public.simple_unaccent (copy = pg_catalog.simple);
alter text search configuration public.simple_unaccent
  alter mapping for hword, hword_part, word
  with extensions.unaccent, pg_catalog.simple;

-- ---------------------------------------------------------------------------
-- Tabelas
-- ---------------------------------------------------------------------------

create table public.books (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  title text not null,
  subtitle text,
  authors text[] not null default '{}',
  isbn text,
  language text,
  cover_url text,
  publisher text,
  year integer,
  source text not null default 'manual'
    check (source in ('openlibrary', 'google', 'manual', 'kindle')),
  created_at timestamptz not null default now()
);

create index books_user_id_idx on public.books (user_id);

create table public.notes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  book_id uuid not null references public.books (id) on delete cascade,
  type text not null check (type in ('quote', 'thought', 'photo')),
  content text not null default '',
  comment text,
  page integer,
  location text,
  chapter text,
  photo_path text,
  origin text not null default 'manual' check (origin in ('manual', 'ocr', 'kindle')),
  import_hash text,
  created_at timestamptz not null default now(),
  -- Mantidas por trigger (dependem do livro e das tags, que estão em outras tabelas).
  search tsvector,
  search_text text
);

create index notes_user_id_idx on public.notes (user_id);
create index notes_book_id_idx on public.notes (book_id);
create index notes_search_idx on public.notes using gin (search);
-- Reimportar o mesmo arquivo do Kindle não duplica destaques.
create unique index notes_import_hash_key on public.notes (user_id, import_hash)
  where import_hash is not null;

create table public.tags (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (btrim(name) <> ''),
  -- Nome único por usuário, sem diferenciar maiúsculas e acentos.
  name_key text generated always as (lower(public.f_unaccent(btrim(name)))) stored,
  created_at timestamptz not null default now(),
  unique (user_id, name_key)
);

create table public.note_tags (
  note_id uuid not null references public.notes (id) on delete cascade,
  tag_id uuid not null references public.tags (id) on delete cascade,
  suggested_by_ai boolean not null default false,
  primary key (note_id, tag_id)
);

create index note_tags_tag_id_idx on public.note_tags (tag_id);

-- ---------------------------------------------------------------------------
-- RLS
-- ---------------------------------------------------------------------------

alter table public.books enable row level security;
alter table public.notes enable row level security;
alter table public.tags enable row level security;
alter table public.note_tags enable row level security;

create policy "dono" on public.books for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create policy "dono" on public.notes for all to authenticated
  using (user_id = (select auth.uid()))
  with check (
    user_id = (select auth.uid())
    and exists (select 1 from public.books b where b.id = book_id and b.user_id = (select auth.uid()))
  );

create policy "dono" on public.tags for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

-- note_tags não tem user_id: vale o dono da nota e da tag.
create policy "dono" on public.note_tags for all to authenticated
  using (
    exists (select 1 from public.notes n where n.id = note_id and n.user_id = (select auth.uid()))
  )
  with check (
    exists (select 1 from public.notes n where n.id = note_id and n.user_id = (select auth.uid()))
    and exists (select 1 from public.tags t where t.id = tag_id and t.user_id = (select auth.uid()))
  );

grant select, insert, update, delete
  on public.books, public.notes, public.tags, public.note_tags
  to authenticated;

-- ---------------------------------------------------------------------------
-- Apoio às telas
-- ---------------------------------------------------------------------------

-- Estante: cada livro com o número de notas e a data do último uso.
create view public.books_with_stats
with (security_invoker = true) as
select
  b.id, b.user_id, b.title, b.subtitle, b.authors, b.isbn, b.language, b.cover_url,
  b.publisher, b.year, b.source, b.created_at,
  count(n.id)::integer as note_count,
  greatest(b.created_at, max(n.created_at)) as last_used_at
from public.books b
left join public.notes n on n.book_id = b.id
group by b.id;

grant select on public.books_with_stats to authenticated;

-- Liga tags a uma nota pelo nome, criando as que ainda não existem.
-- Reaproveita a tag existente mesmo com outra grafia ("FE" usa "fé").
create or replace function public.add_note_tags(
  p_note_id uuid,
  p_names text[],
  p_suggested_by_ai boolean default false
)
returns void
language sql
set search_path = ''
as $$
  insert into public.tags (name)
  select distinct on (lower(public.f_unaccent(btrim(n)))) lower(btrim(n))
    from unnest(p_names) as n
   where btrim(n) <> ''
  on conflict (user_id, name_key) do nothing;

  insert into public.note_tags (note_id, tag_id, suggested_by_ai)
  select p_note_id, t.id, p_suggested_by_ai
    from public.tags t
   where t.user_id = (select auth.uid())
     and t.name_key in (
       select lower(public.f_unaccent(btrim(n))) from unnest(p_names) as n where btrim(n) <> ''
     )
  on conflict (note_id, tag_id) do nothing;
$$;

grant execute on function public.add_note_tags(uuid, text[], boolean) to authenticated;

-- ---------------------------------------------------------------------------
-- Busca: colunas search e search_text
-- ---------------------------------------------------------------------------

-- Recalcula a busca da nota a cada gravação. Pesos: trecho (A), reflexão e tags (B),
-- título e autores do livro (C).
create or replace function public.notes_refresh_search()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  book_text text;
  tag_text text;
begin
  select concat_ws(' ', b.title, b.subtitle, array_to_string(b.authors, ' '))
    into book_text
    from public.books b
   where b.id = new.book_id;

  select string_agg(t.name, ' ')
    into tag_text
    from public.note_tags nt
    join public.tags t on t.id = nt.tag_id
   where nt.note_id = new.id;

  new.search :=
    setweight(to_tsvector('public.simple_unaccent', coalesce(new.content, '')), 'A') ||
    setweight(to_tsvector('public.simple_unaccent', coalesce(new.comment, '')), 'B') ||
    setweight(to_tsvector('public.simple_unaccent', coalesce(tag_text, '')), 'B') ||
    setweight(to_tsvector('public.simple_unaccent', coalesce(book_text, '')), 'C');

  new.search_text := lower(public.f_unaccent(
    concat_ws(' ', new.content, new.comment, tag_text, book_text)
  ));

  return new;
end;
$$;

create trigger notes_refresh_search
  before insert or update on public.notes
  for each row execute function public.notes_refresh_search();

-- Mudou a tag de uma nota: regrava a nota para refazer a busca.
create or replace function public.note_tags_touch_note()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op in ('INSERT', 'UPDATE') then
    update public.notes set id = id where id = new.note_id;
  end if;
  if tg_op in ('DELETE', 'UPDATE') then
    update public.notes set id = id where id = old.note_id;
  end if;
  return null;
end;
$$;

create trigger note_tags_touch_note
  after insert or update or delete on public.note_tags
  for each row execute function public.note_tags_touch_note();

-- Mudou o título ou os autores do livro: refaz a busca das notas dele.
create or replace function public.books_touch_notes()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  update public.notes set id = id where book_id = new.id;
  return null;
end;
$$;

create trigger books_touch_notes
  after update of title, subtitle, authors on public.books
  for each row execute function public.books_touch_notes();

-- Mudou o nome da tag: refaz a busca das notas que a usam.
create or replace function public.tags_touch_notes()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  update public.notes set id = id
   where id in (select nt.note_id from public.note_tags nt where nt.tag_id = new.id);
  return null;
end;
$$;

create trigger tags_touch_notes
  after update of name on public.tags
  for each row execute function public.tags_touch_notes();

-- ---------------------------------------------------------------------------
-- Busca: função search_notes
-- ---------------------------------------------------------------------------

-- Devolve as notas que casam com a consulta, com o livro e as tags, por relevância.
-- Uma nota casa quando atende à consulta por palavras inteiras (sem acento), ou quando
-- cada palavra digitada aparece como pedaço de palavra ("lider" acha "liderança")
-- ou com pequeno erro de digitação ("inqueito" acha "inquieto").
-- headline traz o trecho inteiro com os termos encontrados entre ⟦ e ⟧.
-- A comparação aproximada percorre todas as notas do usuário; para uma biblioteca
-- pessoal isso é rápido e dispensa índice de trigramas.
create or replace function public.search_notes(query text)
returns table (
  id uuid,
  book_id uuid,
  type text,
  content text,
  comment text,
  page integer,
  location text,
  chapter text,
  photo_path text,
  origin text,
  created_at timestamptz,
  book_title text,
  book_authors text[],
  book_cover_url text,
  tags text[],
  headline text,
  rank real
)
language sql
stable
set search_path = public, extensions
as $$
  with q as (
    select
      websearch_to_tsquery('public.simple_unaccent', query) as tsq,
      p.plain,
      case when p.plain = '' then '{}'::text[]
           else regexp_split_to_array(p.plain, '\s+') end as words
    from (
      select btrim(regexp_replace(lower(public.f_unaccent(query)), '[^[:alnum:]]+', ' ', 'g')) as plain
    ) p
  )
  select
    n.id, n.book_id, n.type, n.content, n.comment, n.page, n.location, n.chapter,
    n.photo_path, n.origin, n.created_at,
    b.title, b.authors, b.cover_url,
    coalesce(
      (select array_agg(t.name order by t.name)
         from public.note_tags nt
         join public.tags t on t.id = nt.tag_id
        where nt.note_id = n.id),
      '{}'
    ),
    ts_headline(
      'public.simple_unaccent', n.content, q.tsq,
      'StartSel=⟦, StopSel=⟧, HighlightAll=true'
    ),
    (
      ts_rank(n.search, q.tsq) * 2
      + (select avg(word_similarity(w, n.search_text)) from unnest(q.words) w)
      + case when n.search_text like '%' || q.plain || '%' then 0.5 else 0 end
    )::real
  from public.notes n
  join public.books b on b.id = n.book_id
  cross join q
  where q.plain <> ''
    and (
      n.search @@ q.tsq
      or (
        select bool_and(
          n.search_text like '%' || w || '%'
          or (length(w) >= 4 and word_similarity(w, n.search_text) >= 0.4)
        )
        from unnest(q.words) w
      )
    )
  order by 17 desc, n.created_at desc
  limit 200
$$;

grant execute on function public.search_notes(text) to authenticated;

-- ---------------------------------------------------------------------------
-- Fotos: bucket privado note-photos, caminho user_id/note_id.jpg
-- ---------------------------------------------------------------------------

insert into storage.buckets (id, name, public)
values ('note-photos', 'note-photos', false)
on conflict (id) do nothing;

create policy "note-photos: dono lê" on storage.objects for select to authenticated
  using (bucket_id = 'note-photos' and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy "note-photos: dono envia" on storage.objects for insert to authenticated
  with check (bucket_id = 'note-photos' and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy "note-photos: dono atualiza" on storage.objects for update to authenticated
  using (bucket_id = 'note-photos' and (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (bucket_id = 'note-photos' and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy "note-photos: dono apaga" on storage.objects for delete to authenticated
  using (bucket_id = 'note-photos' and (storage.foldername(name))[1] = (select auth.uid())::text);
