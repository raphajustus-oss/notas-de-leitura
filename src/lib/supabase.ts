import { createClient, type SupabaseClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined

// Sem as duas variáveis, o app roda só com dados locais (útil em desenvolvimento).
export const supabase: SupabaseClient | null = url && anonKey ? createClient(url, anonKey) : null
