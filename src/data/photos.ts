import { supabase } from '../lib/supabase'

// Fotos das notas: bucket privado note-photos, caminho user_id/note_id.jpg, acesso por URL assinada.
// Sem Supabase (desenvolvimento), a própria imagem fica guardada como data URL no lugar do caminho.

const BUCKET = 'note-photos'
const SIGNED_URL_SECONDS = 60 * 60

function toDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result as string)
    reader.onerror = () => reject(reader.error)
    reader.readAsDataURL(blob)
  })
}

// Envia a foto (já reduzida) e devolve o caminho a gravar em notes.photo_path.
export async function savePhoto(noteId: string, photo: Blob): Promise<string> {
  if (!supabase) return toDataUrl(photo)
  const { data } = await supabase.auth.getSession()
  const userId = data.session?.user.id
  if (!userId) throw new Error('Sessão expirada.')
  const path = `${userId}/${noteId}.jpg`
  const { error } = await supabase.storage
    .from(BUCKET)
    .upload(path, photo, { contentType: 'image/jpeg', upsert: true })
  if (error) throw new Error(error.message)
  return path
}

export async function getPhotoUrl(path: string): Promise<string> {
  if (!supabase || path.startsWith('data:')) return path
  const { data, error } = await supabase.storage.from(BUCKET).createSignedUrl(path, SIGNED_URL_SECONDS)
  if (error) throw new Error(error.message)
  return data.signedUrl
}

// Apaga as fotos de notas excluídas. Falhar aqui não impede a exclusão da nota.
export async function removePhotos(paths: (string | null)[]): Promise<void> {
  const stored = paths.filter((p): p is string => !!p && !p.startsWith('data:'))
  if (!supabase || stored.length === 0) return
  await supabase.storage.from(BUCKET).remove(stored)
}
