import { supabase } from '../lib/supabase'

// Tema do livro: um assunto por livro, usado para organizar a estante.
// Fica na coluna subject de books. Sem Supabase (desenvolvimento), fica no navegador.

const LOCAL_KEY = 'notas-de-leitura:temas'

function loadLocal(): Record<string, string> {
  try {
    return JSON.parse(localStorage.getItem(LOCAL_KEY) ?? '{}') as Record<string, string>
  } catch {
    return {}
  }
}

// Tema de cada livro que tem um, pelo id do livro.
export async function listSubjects(): Promise<Map<string, string>> {
  if (!supabase) return new Map(Object.entries(loadLocal()))
  const { data, error } = await supabase.from('books').select('id, subject').not('subject', 'is', null)
  if (error) throw new Error(error.message)
  return new Map((data as { id: string; subject: string }[]).map((b) => [b.id, b.subject]))
}

// Define o tema do livro; null ou texto vazio remove.
export async function setSubject(bookId: string, subject: string | null): Promise<void> {
  const value = subject?.trim().replace(/\s+/g, ' ') || null
  if (!supabase) {
    const data = loadLocal()
    if (value === null) delete data[bookId]
    else data[bookId] = value
    return localStorage.setItem(LOCAL_KEY, JSON.stringify(data))
  }
  const { error } = await supabase.from('books').update({ subject: value }).eq('id', bookId)
  if (error) throw new Error(error.message)
}

// Temas em uso, sem repetição, em ordem alfabética.
export function subjectNames(subjects: Map<string, string>): string[] {
  return [...new Set(subjects.values())].sort((a, b) => a.localeCompare(b, 'pt'))
}
