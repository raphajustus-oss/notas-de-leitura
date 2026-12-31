import { supabase } from '../lib/supabase'
import { localStore } from './localStore'
import type { DataStore } from './store'
import { createSupabaseStore } from './supabaseStore'

// Com o Supabase configurado, os dados vão para o banco; sem ele, ficam no navegador.
export const store: DataStore = supabase ? createSupabaseStore(supabase) : localStore

export * from './types'
