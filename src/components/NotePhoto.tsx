import { useEffect, useState } from 'react'
import { getPhotoUrl } from '../data/photos'

// Foto de uma nota. O endereço é assinado e temporário, por isso é pedido na hora de mostrar.
export default function NotePhoto({ path }: { path: string }) {
  const [url, setUrl] = useState<string | null>(null)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    let cancelled = false
    getPhotoUrl(path)
      .then((u) => {
        if (!cancelled) setUrl(u)
      })
      .catch(() => {
        if (!cancelled) setFailed(true)
      })
    return () => {
      cancelled = true
    }
  }, [path])

  if (failed) return <p className="notice">Não foi possível carregar a foto.</p>
  if (!url) return <div className="note-photo note-photo-loading" aria-hidden="true" />
  return (
    <a href={url} target="_blank" rel="noreferrer">
      <img className="note-photo" src={url} alt="Foto da nota" loading="lazy" onError={() => setFailed(true)} />
    </a>
  )
}
