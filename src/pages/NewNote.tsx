import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import Header from '../components/Header'
import NotePhoto from '../components/NotePhoto'
import TagInput from '../components/TagInput'
import { store, type BookWithStats, type NoteType, type TagWithCount } from '../data'
import { savePhoto } from '../data/photos'
import { resizeImage } from '../lib/image'

// Tela de nota: cria uma nova (/notas/nova) ou edita uma existente (/notas/:id/editar).
export default function NewNote() {
  const { id: editingId } = useParams()
  const navigate = useNavigate()
  const [params] = useSearchParams()

  const [books, setBooks] = useState<BookWithStats[] | null>(null)
  const [existingTags, setExistingTags] = useState<TagWithCount[]>([])
  const [bookId, setBookId] = useState('')
  const [type, setType] = useState<NoteType>('quote')
  const [content, setContent] = useState('')
  const [comment, setComment] = useState('')
  const [showComment, setShowComment] = useState(false)
  const [page, setPage] = useState('')
  const [tags, setTags] = useState<string[]>([])
  const [savedPhotoPath, setSavedPhotoPath] = useState<string | null>(null)
  const [photo, setPhoto] = useState<Blob | null>(null)
  const [photoPreview, setPhotoPreview] = useState<string | null>(null)
  const [missing, setMissing] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const cameraInput = useRef<HTMLInputElement>(null)
  const galleryInput = useRef<HTMLInputElement>(null)

  useEffect(() => {
    store.listTags().then(setExistingTags)
    store.listBooks().then(async (list) => {
      setBooks(list)
      if (editingId) {
        const note = await store.getNote(editingId)
        if (!note) return setMissing(true)
        setBookId(note.book_id)
        setType(note.type)
        setContent(note.content)
        setComment(note.comment ?? '')
        setShowComment(!!note.comment)
        setPage(note.page != null ? String(note.page) : '')
        setTags(note.tags.map((t) => t.name))
        setSavedPhotoPath(note.photo_path)
      } else {
        // A lista vem com o livro usado por último primeiro: ele já fica selecionado.
        const wanted = params.get('livro')
        setBookId(list.find((b) => b.id === wanted)?.id ?? list[0]?.id ?? '')
      }
    })
  }, [editingId, params])

  // Libera a prévia anterior quando a foto é trocada ou a tela fecha.
  useEffect(() => {
    return () => {
      if (photoPreview) URL.revokeObjectURL(photoPreview)
    }
  }, [photoPreview])

  function choosePhotoType() {
    setType('photo')
    // Nota nova por foto: a câmera abre direto.
    if (!photo && !savedPhotoPath) cameraInput.current?.click()
  }

  async function onPhotoChosen(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    setError(null)
    try {
      const resized = await resizeImage(file)
      setPhoto(resized)
      setPhotoPreview(URL.createObjectURL(resized))
    } catch {
      setError('Não foi possível abrir essa imagem. Tente outra foto.')
    }
  }

  const hasPhoto = !!photo || !!savedPhotoPath
  const canSave = !!bookId && (type === 'photo' ? hasPhoto : !!content.trim())

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    if (!canSave || saving) return
    setSaving(true)
    setError(null)
    const parsedPage = parseInt(page, 10)
    const noteId = editingId ?? crypto.randomUUID()
    try {
      // A foto sobe antes: se o envio falhar, nenhuma nota fica gravada sem imagem.
      const photoPath = photo ? await savePhoto(noteId, photo) : savedPhotoPath
      const fields = {
        book_id: bookId,
        type,
        content,
        comment: type === 'quote' ? comment : null,
        page: Number.isNaN(parsedPage) ? null : parsedPage,
        photo_path: photoPath,
        tagNames: tags,
      }
      if (editingId) await store.updateNote(editingId, fields)
      else await store.createNote({ id: noteId, ...fields })
      navigate(`/livros/${bookId}`, { replace: true })
    } catch {
      // O que foi digitado continua na tela para a pessoa tentar de novo.
      setError('Não foi possível salvar. Verifique a conexão e tente de novo.')
      setSaving(false)
    }
  }

  const title = editingId ? 'Editar nota' : 'Nova nota'

  if (missing || (books && books.length === 0)) {
    return (
      <>
        <Header title={title} back />
        <main>
          <div className="empty">
            <p>
              {missing ? 'Esta nota não existe mais.' : 'Adicione um livro antes de criar a primeira nota.'}
            </p>
            <Link to={missing ? '/' : '/livros/novo'} className="button button-primary">
              {missing ? 'Voltar para a estante' : 'Adicionar livro'}
            </Link>
          </div>
        </main>
      </>
    )
  }

  const textLabel =
    type === 'quote' ? 'Trecho do livro' : type === 'thought' ? 'Seu pensamento' : 'Legenda (opcional)'

  return (
    <>
      <Header title={title} back />
      <main>
        <form onSubmit={onSubmit} className="form">
          <label>
            Livro
            <select value={bookId} onChange={(e) => setBookId(e.target.value)}>
              {books?.map((book) => (
                <option key={book.id} value={book.id}>
                  {book.title}
                </option>
              ))}
            </select>
          </label>

          <div className="segmented" role="tablist" aria-label="Tipo de nota">
            <button
              type="button"
              role="tab"
              aria-selected={type === 'quote'}
              onClick={() => setType('quote')}
            >
              Citação
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={type === 'thought'}
              onClick={() => setType('thought')}
            >
              Pensamento
            </button>
            <button type="button" role="tab" aria-selected={type === 'photo'} onClick={choosePhotoType}>
              Foto
            </button>
          </div>

          <input
            ref={cameraInput}
            type="file"
            accept="image/*"
            capture="environment"
            hidden
            onChange={onPhotoChosen}
            data-testid="camera-input"
          />
          <input
            ref={galleryInput}
            type="file"
            accept="image/*"
            hidden
            onChange={onPhotoChosen}
            data-testid="gallery-input"
          />

          {type === 'photo' && (
            <div className="photo-field">
              {photoPreview ? (
                <img className="note-photo" src={photoPreview} alt="Foto escolhida" />
              ) : (
                savedPhotoPath && <NotePhoto path={savedPhotoPath} />
              )}
              <div className="photo-actions">
                <button type="button" className="button" onClick={() => cameraInput.current?.click()}>
                  {hasPhoto ? 'Outra foto' : 'Tirar foto'}
                </button>
                <button type="button" className="button" onClick={() => galleryInput.current?.click()}>
                  Galeria
                </button>
              </div>
            </div>
          )}

          <textarea
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder={textLabel}
            aria-label={textLabel}
            rows={type === 'photo' ? 2 : 4}
            autoFocus={!editingId && type !== 'photo'}
            required={type !== 'photo'}
          />

          {type === 'quote' &&
            (showComment ? (
              <textarea
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                placeholder="Sua reflexão sobre o trecho"
                aria-label="Sua reflexão sobre o trecho"
                rows={3}
              />
            ) : (
              <button type="button" className="link-button" onClick={() => setShowComment(true)}>
                + Adicionar reflexão
              </button>
            ))}

          <label className="page-field">
            Página
            <input
              type="text"
              inputMode="numeric"
              pattern="[0-9]*"
              value={page}
              onChange={(e) => setPage(e.target.value)}
            />
          </label>

          <div className="field">
            <span className="field-label">Tags</span>
            <TagInput value={tags} onChange={setTags} existing={existingTags} />
          </div>

          {error && (
            <p className="notice error" role="alert">
              {error}
            </p>
          )}

          <div className="save-bar">
            <button type="submit" className="button button-primary" disabled={!canSave || saving}>
              {saving ? 'Salvando…' : editingId ? 'Salvar alterações' : 'Salvar nota'}
            </button>
          </div>
        </form>
      </main>
    </>
  )
}
