import { supabase } from '../lib/supabase'
import { localStore } from './localStore'
import type { DataStore } from './store'
import { createSupabaseStore } from './supabaseStore'

// Guarda no aparelho a última resposta de uma leitura e a devolve quando a leitura falha
// (sem conexão): é o que deixa a estante e a lista de livros da nova nota abrirem offline.
function remember<T>(key: string, read: () => Promise<T>): () => Promise<T> {
  const storageKey = `notas-de-leitura:cache:${key}`
  return async () => {
    // Sem rede no aparelho, nem tenta: a resposta guardada sai na hora.
    if (!navigator.onLine) {
      const saved = localStorage.getItem(storageKey)
      if (saved !== null) return JSON.parse(saved) as T
    }
    try {
      const value = await read()
      try {
        localStorage.setItem(storageKey, JSON.stringify(value))
      } catch {
        // Sem espaço no aparelho: segue sem guardar.
      }
      return value
    } catch (error) {
      const saved = localStorage.getItem(storageKey)
      if (saved === null) throw error
      return JSON.parse(saved) as T
    }
  }
}

function withOfflineReads(remote: DataStore): DataStore {
  return {
    ...remote,
    listBooks: remember('livros', () => remote.listBooks()),
    listTags: remember('tags', () => remote.listTags()),
  }
}

// Com o Supabase configurado, os dados vão para o banco; sem ele, ficam no navegador.
export const store: DataStore = supabase ? withOfflineReads(createSupabaseStore(supabase)) : localStore

export * from './types'
