import { useRef, useState } from 'react'
import { store, type Book } from '../data'
import { isOwnCover, removeCover, saveCover } from '../data/covers'
import { resizeImage } from '../lib/image'
import Cover from './Cover'

interface Props {
  book: Book
  onChange: (book: Book) => void
}

// Na edição do livro: troca a capa por uma foto ou imagem do aparelho, ou remove a capa.
export default function CoverField({ book, onChange }: Props) {
  const input = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState(false)

  async function run(next: () => Promise<string | null>) {
    setBusy(true)
    setFailed(false)
    try {
      const coverUrl = await next()
      onChange(await store.updateBook(book.id, { cover_url: coverUrl }))
    } catch {
      setFailed(true)
    } finally {
      setBusy(false)
    }
  }

  function choose(file: File | undefined) {
    if (!file) return
    run(async () => saveCover(book.id, await resizeImage(file)))
  }

  function remove() {
    const previous = book.cover_url
    run(async () => {
      await removeCover(previous)
      return null
    })
  }

  return (
    <div className="cover-field">
      <Cover key={book.cover_url ?? ''} url={book.cover_url} title={book.title} />
      <div className="cover-field-actions">
        <button type="button" className="link-button" disabled={busy} onClick={() => input.current?.click()}>
          {busy ? 'Enviando…' : book.cover_url ? 'Trocar capa' : 'Escolher capa'}
        </button>
        {book.cover_url && (
          <button type="button" className="link-button" disabled={busy} onClick={remove}>
            Remover capa
          </button>
        )}
        {isOwnCover(book.cover_url) && <small>Capa enviada por você.</small>}
        {failed && (
          <p className="notice error" role="alert">
            Não foi possível salvar a capa.
          </p>
        )}
      </div>
      <input
        ref={input}
        type="file"
        accept="image/*"
        hidden
        onChange={(e) => {
          choose(e.target.files?.[0])
          e.target.value = ''
        }}
      />
    </div>
  )
}
