import { supabase } from '../lib/supabase'
import { cleanTagName, normalize } from '../lib/text'
import { store } from './index'

// Manutenção das tags: renomear (juntando com outra, se o nome novo já existir) e excluir.

const LOCAL_KEY = 'notas-de-leitura:v1'

interface LocalDb {
  tags: { id: string; name: string }[]
  note_tags: { note_id: string; tag_id: string; suggested_by_ai: boolean }[]
}

function localEdit(change: (db: LocalDb) => void) {
  const db = JSON.parse(localStorage.getItem(LOCAL_KEY) ?? '{}') as LocalDb
  db.tags ??= []
  db.note_tags ??= []
  change(db)
  localStorage.setItem(LOCAL_KEY, JSON.stringify(db))
}

// Outra tag que já usa este nome (sem diferenciar maiúsculas e acentos), se houver.
export async function findTagByName(name: string, exceptId: string) {
  const key = normalize(cleanTagName(name))
  return (await store.listTags()).find((t) => t.id !== exceptId && normalize(t.name) === key) ?? null
}

export async function renameTag(id: string, name: string): Promise<void> {
  const clean = cleanTagName(name)
  if (!clean) throw new Error('Nome vazio.')
  if (!supabase) return localEdit((db) => db.tags.forEach((t) => t.id === id && (t.name = clean)))
  const { error } = await supabase.from('tags').update({ name: clean }).eq('id', id)
  if (error) throw new Error(error.message)
}

// Passa para a tag de destino todas as notas da tag de origem e apaga a de origem.
export async function mergeTags(sourceId: string, targetId: string): Promise<void> {
  if (!supabase) {
    return localEdit((db) => {
      const already = new Set(db.note_tags.filter((nt) => nt.tag_id === targetId).map((nt) => nt.note_id))
      db.note_tags = db.note_tags
        .filter((nt) => !(nt.tag_id === sourceId && already.has(nt.note_id)))
        .map((nt) => (nt.tag_id === sourceId ? { ...nt, tag_id: targetId } : nt))
      db.tags = db.tags.filter((t) => t.id !== sourceId)
    })
  }
  const links = await supabase.from('note_tags').select('note_id').eq('tag_id', sourceId)
  if (links.error) throw new Error(links.error.message)
  const rows = (links.data as { note_id: string }[]).map((l) => ({ note_id: l.note_id, tag_id: targetId }))
  if (rows.length > 0) {
    const added = await supabase
      .from('note_tags')
      .upsert(rows, { onConflict: 'note_id,tag_id', ignoreDuplicates: true })
    if (added.error) throw new Error(added.error.message)
  }
  await deleteTag(sourceId)
}

// Exclui a tag; as notas continuam, só perdem a tag.
export async function deleteTag(id: string): Promise<void> {
  if (!supabase) {
    return localEdit((db) => {
      db.tags = db.tags.filter((t) => t.id !== id)
      db.note_tags = db.note_tags.filter((nt) => nt.tag_id !== id)
    })
  }
  const { error } = await supabase.from('tags').delete().eq('id', id)
  if (error) throw new Error(error.message)
}
