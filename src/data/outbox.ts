import { store } from './index'
import type { NewNote } from './types'

// Fila de notas escritas sem conexão: ficam guardadas no aparelho e são enviadas quando a conexão volta.
// Só notas novas de texto entram aqui; fotos e edições precisam de conexão.

const KEY = 'notas-de-leitura:fila'
export const OUTBOX_EVENT = 'notas-de-leitura:fila'

function load(): NewNote[] {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? '[]') as NewNote[]
  } catch {
    return []
  }
}

function save(notes: NewNote[]) {
  if (notes.length === 0) localStorage.removeItem(KEY)
  else localStorage.setItem(KEY, JSON.stringify(notes))
  window.dispatchEvent(new Event(OUTBOX_EVENT))
}

export const pendingNotes = () => load().length

// Falha de rede (e não uma recusa do servidor): a nota pode ir para a fila.
export function isOffline(error: unknown): boolean {
  if (!navigator.onLine) return true
  const message = error instanceof Error ? error.message : String(error)
  return /failed to fetch|load failed|networkerror|network request failed/i.test(message)
}

// A nota precisa vir com o id definido: é ele que impede gravar duas vezes se o envio se repetir.
export function queueNote(note: NewNote & { id: string }) {
  save([...load().filter((n) => n.id !== note.id), note])
}

let syncing = false

// Envia as notas da fila, em ordem. Para na primeira falha de rede; devolve quantas foram enviadas.
export async function syncOutbox(): Promise<number> {
  if (syncing || load().length === 0) return 0
  syncing = true
  let sent = 0
  try {
    for (const note of load()) {
      try {
        await store.createNote(note)
        sent++
      } catch (error) {
        if (isOffline(error)) break
        const message = error instanceof Error ? error.message : ''
        // Já gravada numa tentativa anterior: sai da fila. Qualquer outra recusa fica na fila para não perder a nota.
        if (!/duplicate key|already exists/i.test(message)) continue
      }
      save(load().filter((n) => n.id !== note.id))
    }
  } finally {
    syncing = false
  }
  return sent
}
