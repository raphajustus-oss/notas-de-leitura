import { readingOrder } from '../lib/readingOrder'
import { cleanTagName, normalize } from '../lib/text'
import type { DataStore } from './store'
import type {
  Book,
  BookWithStats,
  NewBook,
  NewNote,
  Note,
  NoteTag,
  NoteWithTags,
  Tag,
  TagWithCount,
} from './types'

// Implementação provisória: guarda tudo no navegador (localStorage).
// Serve para construir e testar as telas antes de ligar o Supabase.

const KEY = 'notas-de-leitura:v1'

interface Db {
  books: Book[]
  notes: Note[]
  tags: Tag[]
  note_tags: NoteTag[]
}

function load(): Db {
  try {
    const raw = localStorage.getItem(KEY)
    if (raw) return JSON.parse(raw) as Db
  } catch {
    // dado corrompido: começa vazio
  }
  return { books: [], notes: [], tags: [], note_tags: [] }
}

function save(db: Db) {
  localStorage.setItem(KEY, JSON.stringify(db))
}

const now = () => new Date().toISOString()
const newId = () => crypto.randomUUID()

function withTags(db: Db, note: Note): NoteWithTags {
  const tagIds = db.note_tags.filter((nt) => nt.note_id === note.id).map((nt) => nt.tag_id)
  return { ...note, tags: db.tags.filter((t) => tagIds.includes(t.id)) }
}

// Define o conjunto de tags de uma nota, reaproveitando as que já existem.
function setTags(db: Db, noteId: string, names: string[]) {
  db.note_tags = db.note_tags.filter((nt) => nt.note_id !== noteId)
  const seen = new Set<string>()
  for (const raw of names) {
    const name = cleanTagName(raw)
    const key = normalize(name)
    if (!key || seen.has(key)) continue
    seen.add(key)
    let tag = db.tags.find((t) => normalize(t.name) === key)
    if (!tag) {
      tag = { id: newId(), name, created_at: now() }
      db.tags.push(tag)
    }
    db.note_tags.push({ note_id: noteId, tag_id: tag.id, suggested_by_ai: false })
  }
}

export const localStore: DataStore = {
  async listBooks() {
    const db = load()
    const books: BookWithStats[] = db.books.map((book) => {
      const notes = db.notes.filter((n) => n.book_id === book.id)
      const lastNote = notes.reduce((max, n) => (n.created_at > max ? n.created_at : max), '')
      return {
        ...book,
        note_count: notes.length,
        last_used_at: lastNote > book.created_at ? lastNote : book.created_at,
      }
    })
    return books.sort((a, b) => b.last_used_at.localeCompare(a.last_used_at))
  },

  async getBook(id) {
    return load().books.find((b) => b.id === id) ?? null
  },

  async findBookByIsbn(isbn) {
    return load().books.find((b) => b.isbn === isbn) ?? null
  },

  async createBook(input: NewBook) {
    const db = load()
    const book: Book = { ...input, id: newId(), created_at: now() }
    db.books.push(book)
    save(db)
    return book
  },

  async updateBook(id, changes) {
    const db = load()
    const book = db.books.find((b) => b.id === id)
    if (!book) throw new Error('Livro não encontrado.')
    Object.assign(book, changes)
    save(db)
    return book
  },

  async deleteBook(id) {
    const db = load()
    const noteIds = db.notes.filter((n) => n.book_id === id).map((n) => n.id)
    db.books = db.books.filter((b) => b.id !== id)
    db.notes = db.notes.filter((n) => n.book_id !== id)
    db.note_tags = db.note_tags.filter((nt) => !noteIds.includes(nt.note_id))
    save(db)
  },

  async listNotes(bookId) {
    const db = load()
    return db.notes
      .filter((n) => n.book_id === bookId)
      .sort(readingOrder)
      .map((n) => withTags(db, n))
  },

  async getNote(id) {
    const db = load()
    const note = db.notes.find((n) => n.id === id)
    return note ? withTags(db, note) : null
  },

  async createNote(input: NewNote) {
    const db = load()
    const note: Note = {
      id: input.id ?? newId(),
      book_id: input.book_id,
      type: input.type,
      content: input.content.trim(),
      comment: input.comment?.trim() || null,
      page: input.page ?? null,
      location: input.location ?? null,
      chapter: input.chapter ?? null,
      photo_path: input.photo_path ?? null,
      origin: input.origin ?? 'manual',
      import_hash: null,
      created_at: now(),
    }
    db.notes.push(note)
    setTags(db, note.id, input.tagNames ?? [])
    save(db)
    return withTags(db, note)
  },

  async updateNote(id, changes) {
    const db = load()
    const note = db.notes.find((n) => n.id === id)
    if (!note) throw new Error('Nota não encontrada.')
    const { tagNames, ...fields } = changes
    Object.assign(note, fields)
    if (fields.content !== undefined) note.content = fields.content.trim()
    if (fields.comment !== undefined) note.comment = fields.comment?.trim() || null
    if (tagNames) setTags(db, id, tagNames)
    save(db)
    return withTags(db, note)
  },

  async deleteNote(id) {
    const db = load()
    db.notes = db.notes.filter((n) => n.id !== id)
    db.note_tags = db.note_tags.filter((nt) => nt.note_id !== id)
    save(db)
  },

  async listTags() {
    const db = load()
    const tags: TagWithCount[] = db.tags.map((tag) => ({
      ...tag,
      note_count: db.note_tags.filter((nt) => nt.tag_id === tag.id).length,
    }))
    return tags.sort((a, b) => b.note_count - a.note_count || a.name.localeCompare(b.name, 'pt'))
  },
}
