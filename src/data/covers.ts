import { supabase } from '../lib/supabase'
import { getPhotoUrl, removePhotos } from './photos'

// Capa escolhida pela pessoa: a imagem vai para o mesmo bucket privado das fotos,
// em user_id/capas/book_id.jpg, e books.cover_url guarda "storage:" + caminho.
// Sem Supabase (desenvolvimento), cover_url guarda a própria imagem como data URL.

const PREFIX = 'storage:'
const BUCKET = 'note-photos'

const pathOf = (coverUrl: string) => coverUrl.slice(PREFIX.length).split('#')[0]

function toDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result as string)
    reader.onerror = () => reject(reader.error)
    reader.readAsDataURL(blob)
  })
}

// Envia a capa (já reduzida) e devolve o valor a gravar em books.cover_url.
export async function saveCover(bookId: string, image: Blob): Promise<string> {
  if (!supabase) return toDataUrl(image)
  const { data } = await supabase.auth.getSession()
  const userId = data.session?.user.id
  if (!userId) throw new Error('Sessão expirada.')
  const path = `${userId}/capas/${bookId}.jpg`
  const { error } = await supabase.storage
    .from(BUCKET)
    .upload(path, image, { contentType: 'image/jpeg', upsert: true })
  if (error) throw new Error(error.message)
  // A marca de hora muda o valor a cada envio, para a tela trocar a capa mesmo com o caminho igual.
  return `${PREFIX}${path}#${Date.now()}`
}

// Endereço para mostrar a capa: as do catálogo já são endereços; as enviadas precisam de URL assinada.
export async function coverSrc(coverUrl: string): Promise<string> {
  return coverUrl.startsWith(PREFIX) ? getPhotoUrl(pathOf(coverUrl)) : coverUrl
}

export const isOwnCover = (coverUrl: string | null) => !!coverUrl?.startsWith(PREFIX)

// Apaga do armazenamento a capa enviada, se houver. Falhar aqui não impede o resto.
export async function removeCover(coverUrl: string | null): Promise<void> {
  if (coverUrl?.startsWith(PREFIX)) await removePhotos([pathOf(coverUrl)]).catch(() => {})
}
