import { supabase } from '../lib/supabase'
import { store } from './index'
import { listWords } from './words'

// Restaura um arquivo de backup: recria os livros, notas e palavras que não existem mais.
// O que já existe (pelo mesmo id) fica como está, então restaurar duas vezes não duplica nada.
// As fotos não fazem parte do arquivo: notas com foto voltam apontando para a foto que estiver guardada.

export interface RestoreResult {
  books: number
  notes: number
  words: number
  failed: number
}

type Row = Record<string, unknown>

interface BackupBook extends Row {
  id: string
  title: string
  notes?: (Row & { id: string; tags?: string[] })[]
  words?: (Row & { id: string })[]
}

const BOOK_FIELDS = ['id', 'title', 'subtitle', 'authors', 'isbn', 'language', 'cover_url', 'publisher', 'year', 'source', 'created_at']
const NOTE_FIELDS = ['id', 'book_id', 'type', 'content', 'comment', 'page', 'location', 'chapter', 'photo_path', 'origin', 'import_hash', 'created_at']
const WORD_FIELDS = ['id', 'term', 'meaning', 'context', 'page', 'created_at']

function pick(row: Row, fields: string[]): Row {
  return Object.fromEntries(fields.filter((f) => row[f] !== undefined).map((f) => [f, row[f]]))
}

export function parseBackup(text: string): BackupBook[] {
  let data: unknown
  try {
    data = JSON.parse(text)
  } catch {
    throw new Error('Este arquivo não é um backup do app.')
  }
  const books = (data as { books?: unknown })?.books
  if (!Array.isArray(books) || books.some((b) => !b || typeof b.id !== 'string' || typeof b.title !== 'string')) {
    throw new Error('Este arquivo não é um backup do app.')
  }
  return books as BackupBook[]
}

export async function restoreBackup(books: BackupBook[]): Promise<RestoreResult> {
  const db = supabase
  if (!db) throw new Error('A restauração só funciona com login.')
  const result: RestoreResult = { books: 0, notes: 0, words: 0, failed: 0 }
  const existingBooks = new Set((await store.listBooks()).map((b) => b.id))

  for (const book of books) {
    try {
      if (!existingBooks.has(book.id)) {
        const created = await db.from('books').insert(pick(book, BOOK_FIELDS))
        if (created.error) throw new Error(created.error.message)
        result.books++
        // Data de término e tema dependem de recursos que podem não estar ativados: falhar aqui não impede o resto.
        if (book.finished_on) await db.from('books').update({ finished_on: book.finished_on }).eq('id', book.id)
        if (book.subject) await db.from('books').update({ subject: book.subject }).eq('id', book.id)
      }

      const existingNotes = new Set(
        existingBooks.has(book.id) ? (await store.listNotes(book.id)).map((n) => n.id) : [],
      )
      const notes = (book.notes ?? []).filter((n) => !existingNotes.has(n.id))
      if (notes.length > 0) {
        const added = await db.from('notes').insert(notes.map((n) => ({ ...pick(n, NOTE_FIELDS), book_id: book.id })))
        if (added.error) throw new Error(added.error.message)
        result.notes += notes.length
        for (const note of notes) {
          const names = (note.tags ?? []).filter(Boolean)
          if (names.length > 0) await db.rpc('add_note_tags', { p_note_id: note.id, p_names: names })
        }
      }

      const backupWords = book.words ?? []
      if (backupWords.length > 0) {
        const existingWords = new Set(
          existingBooks.has(book.id) ? (await listWords(book.id).catch(() => [])).map((w) => w.id) : [],
        )
        const words = backupWords.filter((w) => !existingWords.has(w.id))
        if (words.length > 0) {
          const added = await db.from('words').insert(words.map((w) => ({ ...pick(w, WORD_FIELDS), book_id: book.id })))
          if (added.error) throw new Error(added.error.message)
          result.words += words.length
        }
      }
    } catch {
      result.failed++
    }
  }
  return result
}
