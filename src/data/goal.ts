import { supabase } from '../lib/supabase'

// Meta de leitura: livros terminados por ano. A data de término fica no livro (finished_on)
// e a meta de cada ano em reading_goals. Sem Supabase (desenvolvimento), tudo fica no navegador.

export interface Reading {
  // Meta do ano, ou null se não foi definida.
  target: number | null
  // Data de término (AAAA-MM-DD) de cada livro lido, pelo id do livro.
  finished: Map<string, string>
}

const LOCAL_KEY = 'notas-de-leitura:leitura'

interface LocalData {
  goals: Record<string, number>
  finished: Record<string, string>
}

function loadLocal(): LocalData {
  try {
    const saved = JSON.parse(localStorage.getItem(LOCAL_KEY) ?? '{}') as Partial<LocalData>
    return { goals: saved.goals ?? {}, finished: saved.finished ?? {} }
  } catch {
    return { goals: {}, finished: {} }
  }
}

function saveLocal(data: LocalData) {
  localStorage.setItem(LOCAL_KEY, JSON.stringify(data))
}

// Data de hoje no fuso do aparelho, como AAAA-MM-DD.
export function today(): string {
  const now = new Date()
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`
}

export async function getReading(year: number): Promise<Reading> {
  if (!supabase) {
    const data = loadLocal()
    return { target: data.goals[year] ?? null, finished: new Map(Object.entries(data.finished)) }
  }
  const [goal, books] = await Promise.all([
    supabase.from('reading_goals').select('target').eq('year', year).maybeSingle(),
    supabase.from('books').select('id, finished_on').not('finished_on', 'is', null),
  ])
  if (goal.error) throw new Error(goal.error.message)
  if (books.error) throw new Error(books.error.message)
  return {
    target: (goal.data as { target: number } | null)?.target ?? null,
    finished: new Map((books.data as { id: string; finished_on: string }[]).map((b) => [b.id, b.finished_on])),
  }
}

// Define a meta do ano; null remove a meta.
export async function setGoal(year: number, target: number | null): Promise<void> {
  if (!supabase) {
    const data = loadLocal()
    if (target === null) delete data.goals[year]
    else data.goals[year] = target
    return saveLocal(data)
  }
  const { error } =
    target === null
      ? await supabase.from('reading_goals').delete().eq('year', year)
      : await supabase.from('reading_goals').upsert({ year, target }, { onConflict: 'user_id,year' })
  if (error) throw new Error(error.message)
}

// Data de término de um livro, ou null se ele não foi marcado como lido.
export async function getFinished(bookId: string): Promise<string | null> {
  if (!supabase) return loadLocal().finished[bookId] ?? null
  const { data, error } = await supabase.from('books').select('finished_on').eq('id', bookId).maybeSingle()
  if (error) throw new Error(error.message)
  return (data as { finished_on: string | null } | null)?.finished_on ?? null
}

// Marca o livro como lido na data dada; null desmarca.
export async function setFinished(bookId: string, date: string | null): Promise<void> {
  if (!supabase) {
    const data = loadLocal()
    if (date === null) delete data.finished[bookId]
    else data.finished[bookId] = date
    return saveLocal(data)
  }
  const { error } = await supabase.from('books').update({ finished_on: date }).eq('id', bookId)
  if (error) throw new Error(error.message)
}

// Quantos livros foram terminados no ano.
export function countInYear(finished: Map<string, string>, year: number): number {
  return [...finished.values()].filter((date) => date.startsWith(`${year}-`)).length
}

// Diferença, em livros, entre o que foi lido e o esperado até hoje para cumprir a meta no ritmo do ano.
// Positivo: adiantado; negativo: atrasado.
export function paceDifference(read: number, target: number, now = new Date()): number {
  const year = now.getFullYear()
  const start = new Date(year, 0, 1).getTime()
  const end = new Date(year + 1, 0, 1).getTime()
  const expected = Math.floor((target * (now.getTime() - start)) / (end - start))
  return read - expected
}
