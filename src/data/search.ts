import { supabase } from '../lib/supabase'
import { normalize } from '../lib/text'
import { store } from './index'
import type { NoteType } from './types'

// Resultado da busca: a nota com os dados do livro e o trecho com os termos marcados.
export interface SearchHit {
  id: string
  book_id: string
  type: NoteType
  content: string
  comment: string | null
  page: number | null
  location: string | null
  book_title: string
  book_authors: string[]
  book_cover_url: string | null
  tags: string[]
  // content com os termos encontrados entre ⟦ e ⟧ (pode vir sem marcas).
  headline: string
}

// Sem Supabase (desenvolvimento): versão simples, em que todas as palavras precisam aparecer.
async function searchLocally(query: string): Promise<SearchHit[]> {
  const words = normalize(query).split(/\s+/).filter(Boolean)
  if (words.length === 0) return []
  const hits: SearchHit[] = []
  for (const book of await store.listBooks()) {
    for (const note of await store.listNotes(book.id)) {
      const tags = note.tags.map((t) => t.name)
      const text = normalize(
        [note.content, note.comment, ...tags, book.title, ...book.authors].filter(Boolean).join(' '),
      )
      if (!words.every((w) => text.includes(w))) continue
      hits.push({
        id: note.id,
        book_id: book.id,
        type: note.type,
        content: note.content,
        comment: note.comment,
        page: note.page,
        location: note.location,
        book_title: book.title,
        book_authors: book.authors,
        book_cover_url: book.cover_url,
        tags,
        headline: note.content,
      })
    }
  }
  return hits
}

// Busca nas notas por título, autor, trecho e tag. No Supabase, quem faz o trabalho é a
// função search_notes do banco, que já devolve por relevância.
export async function searchNotes(query: string): Promise<SearchHit[]> {
  if (!supabase) return searchLocally(query)
  const { data, error } = await supabase.rpc('search_notes', { query })
  if (error) throw new Error(error.message)
  return data as SearchHit[]
}
