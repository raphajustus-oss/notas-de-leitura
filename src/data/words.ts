import { supabase } from '../lib/supabase'
import { normalize } from '../lib/text'

// Glossário: palavras e expressões anotadas durante a leitura, com o significado.
export interface Word {
  id: string
  book_id: string
  term: string
  meaning: string
  // Frase do livro em que a palavra apareceu.
  context: string | null
  page: number | null
  created_at: string
}

export type WordInput = Pick<Word, 'book_id' | 'term' | 'meaning' | 'context' | 'page'>

const COLUMNS = 'id, book_id, term, meaning, context, page, created_at'
const LOCAL_KEY = 'notas-de-leitura:palavras'

// Sem Supabase (desenvolvimento), as palavras ficam no navegador.
function loadLocal(): Word[] {
  try {
    return JSON.parse(localStorage.getItem(LOCAL_KEY) ?? '[]') as Word[]
  } catch {
    return []
  }
}

function saveLocal(words: Word[]) {
  localStorage.setItem(LOCAL_KEY, JSON.stringify(words))
}

function alphabetical(words: Word[]): Word[] {
  return words.sort((a, b) => a.term.localeCompare(b.term, 'pt', { sensitivity: 'base' }))
}

function clean(input: WordInput): WordInput {
  return {
    book_id: input.book_id,
    term: input.term.trim(),
    meaning: input.meaning.trim(),
    context: input.context?.trim() || null,
    page: input.page,
  }
}

// Todas as palavras, ou só as de um livro, em ordem alfabética.
export async function listWords(bookId?: string): Promise<Word[]> {
  if (!supabase) return alphabetical(loadLocal().filter((w) => !bookId || w.book_id === bookId))
  let query = supabase.from('words').select(COLUMNS)
  if (bookId) query = query.eq('book_id', bookId)
  const { data, error } = await query
  if (error) throw new Error(error.message)
  return alphabetical(data as Word[])
}

// Cria a palavra ou, com id, grava as alterações.
export async function saveWord(input: WordInput, id?: string): Promise<void> {
  const fields = clean(input)
  if (!supabase) {
    const words = loadLocal().filter((w) => w.id !== id)
    const previous = loadLocal().find((w) => w.id === id)
    words.push({
      id: id ?? crypto.randomUUID(),
      created_at: previous?.created_at ?? new Date().toISOString(),
      ...fields,
    })
    return saveLocal(words)
  }
  const { error } = id
    ? await supabase.from('words').update(fields).eq('id', id)
    : await supabase.from('words').insert(fields)
  if (error) throw new Error(error.message)
}

export async function deleteWord(id: string): Promise<void> {
  if (!supabase) return saveLocal(loadLocal().filter((w) => w.id !== id))
  const { error } = await supabase.from('words').delete().eq('id', id)
  if (error) throw new Error(error.message)
}

// Palavras cujo termo ou significado contém o texto, sem diferenciar acentos e maiúsculas.
export async function searchWords(query: string): Promise<Word[]> {
  const wanted = normalize(query)
  if (!wanted) return []
  if (!supabase) {
    return alphabetical(loadLocal().filter((w) => normalize(`${w.term} ${w.meaning}`).includes(wanted)))
  }
  // % e _ são curingas do ILIKE: entram como texto comum.
  const pattern = `%${wanted.replace(/[\\%_]/g, '\\$&')}%`
  const { data, error } = await supabase.from('words').select(COLUMNS).ilike('search_text', pattern).limit(20)
  if (error) throw new Error(error.message)
  return alphabetical(data as Word[])
}
