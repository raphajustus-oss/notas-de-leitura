import type { SupabaseClient } from '@supabase/supabase-js'
import { readingOrder } from '../lib/readingOrder'
import type { DataStore } from './store'
import type { Book, BookWithStats, NewBook, NewNote, Note, NoteWithTags, Tag, TagWithCount } from './types'

const BOOK_COLUMNS =
  'id, title, subtitle, authors, isbn, language, cover_url, publisher, year, source, created_at'
const NOTE_COLUMNS =
  'id, book_id, type, content, comment, page, location, chapter, photo_path, origin, import_hash, created_at'
const TAG_COLUMNS = 'id, name, created_at'

type NoteRow = Note & { note_tags: { tags: Tag | null }[] }

function toNoteWithTags(row: NoteRow): NoteWithTags {
  const { note_tags, ...note } = row
  const tags = note_tags
    .map((nt) => nt.tags)
    .filter((t): t is Tag => t !== null)
    .sort((a, b) => a.name.localeCompare(b.name, 'pt'))
  return { ...note, tags }
}

// Erros do banco viram exceção: as telas tratam em um lugar só.
function check<T>(result: { data: T; error: { message: string } | null }): T {
  if (result.error) throw new Error(result.error.message)
  return result.data
}

export function createSupabaseStore(db: SupabaseClient): DataStore {
  async function getNote(id: string): Promise<NoteWithTags> {
    const row = check(
      await db
        .from('notes')
        .select(`${NOTE_COLUMNS}, note_tags(tags(${TAG_COLUMNS}))`)
        .eq('id', id)
        .single(),
    )
    return toNoteWithTags(row as unknown as NoteRow)
  }

  return {
    async listBooks() {
      const rows = check(
        await db
          .from('books_with_stats')
          .select(`${BOOK_COLUMNS}, note_count, last_used_at`)
          .order('last_used_at', { ascending: false }),
      )
      return rows as unknown as BookWithStats[]
    },

    async getBook(id) {
      const row = check(await db.from('books').select(BOOK_COLUMNS).eq('id', id).maybeSingle())
      return row as unknown as Book | null
    },

    async findBookByIsbn(isbn) {
      const rows = check(await db.from('books').select(BOOK_COLUMNS).eq('isbn', isbn).limit(1))
      return (rows as unknown as Book[])[0] ?? null
    },

    async createBook(book: NewBook) {
      const row = check(await db.from('books').insert(book).select(BOOK_COLUMNS).single())
      return row as unknown as Book
    },

    async updateBook(id, changes) {
      const row = check(
        await db.from('books').update(changes).eq('id', id).select(BOOK_COLUMNS).single(),
      )
      return row as unknown as Book
    },

    async deleteBook(id) {
      check(await db.from('books').delete().eq('id', id))
    },

    async listNotes(bookId) {
      const rows = check(
        await db
          .from('notes')
          .select(`${NOTE_COLUMNS}, note_tags(tags(${TAG_COLUMNS}))`)
          .eq('book_id', bookId),
      )
      return (rows as unknown as NoteRow[]).map(toNoteWithTags).sort(readingOrder)
    },

    async createNote(input: NewNote) {
      const inserted = check(
        await db
          .from('notes')
          .insert({
            book_id: input.book_id,
            type: input.type,
            content: input.content.trim(),
            comment: input.comment?.trim() || null,
            page: input.page ?? null,
            location: input.location ?? null,
            chapter: input.chapter ?? null,
            origin: input.origin ?? 'manual',
          })
          .select('id')
          .single(),
      ) as { id: string }

      const names = (input.tagNames ?? []).map((n) => n.trim()).filter(Boolean)
      if (names.length > 0) {
        check(await db.rpc('add_note_tags', { p_note_id: inserted.id, p_names: names }))
      }
      return getNote(inserted.id)
    },

    async deleteNote(id) {
      check(await db.from('notes').delete().eq('id', id))
    },

    async listTags() {
      const rows = check(await db.from('tags').select(`${TAG_COLUMNS}, note_tags(count)`)) as unknown as (Tag & {
        note_tags: { count: number }[]
      })[]
      const tags: TagWithCount[] = rows.map(({ note_tags, ...tag }) => ({
        ...tag,
        note_count: note_tags[0]?.count ?? 0,
      }))
      return tags.sort((a, b) => b.note_count - a.note_count || a.name.localeCompare(b.name, 'pt'))
    },
  }
}
