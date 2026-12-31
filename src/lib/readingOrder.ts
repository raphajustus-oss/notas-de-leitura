import type { Note } from '../data/types'

// Ordem de leitura: página, depois posição do Kindle, depois data de criação.
export function readingOrder(a: Note, b: Note): number {
  const pa = a.page ?? (a.location ? parseInt(a.location, 10) : NaN)
  const pb = b.page ?? (b.location ? parseInt(b.location, 10) : NaN)
  const aHas = !Number.isNaN(pa)
  const bHas = !Number.isNaN(pb)
  if (aHas && bHas && pa !== pb) return pa - pb
  if (aHas !== bHas) return aHas ? -1 : 1
  return a.created_at.localeCompare(b.created_at)
}
