import { useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import Header from '../components/Header'
import TagInput from '../components/TagInput'
import { store, type BookWithStats, type NoteType, type TagWithCount } from '../data'

export default function NewNote() {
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
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    store.listBooks().then((list) => {
      setBooks(list)
      // A lista vem com o livro usado por último primeiro: ele já fica selecionado.
      const wanted = params.get('livro')
      setBookId(list.find((b) => b.id === wanted)?.id ?? list[0]?.id ?? '')
    })
    store.listTags().then(setExistingTags)
  }, [params])

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    if (!bookId || !content.trim() || saving) return
    setSaving(true)
    setError(null)
    const parsedPage = parseInt(page, 10)
    try {
      await store.createNote({
        book_id: bookId,
        type,
        content,
        comment: type === 'quote' ? comment : null,
        page: Number.isNaN(parsedPage) ? null : parsedPage,
        tagNames: tags,
      })
      navigate(`/livros/${bookId}`, { replace: true })
    } catch {
      // O texto continua na tela para a pessoa tentar de novo.
      setError('Não foi possível salvar. Verifique a conexão e tente de novo.')
      setSaving(false)
    }
  }

  if (books && books.length === 0) {
    return (
      <>
        <Header title="Nova nota" back />
        <main>
          <div className="empty">
            <p>Adicione um livro antes de criar a primeira nota.</p>
            <Link to="/livros/novo" className="button button-primary">
              Adicionar livro
            </Link>
          </div>
        </main>
      </>
    )
  }

  return (
    <>
      <Header title="Nova nota" back />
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
            <button type="button" role="tab" aria-selected={false} disabled title="Em breve">
              Foto
            </button>
          </div>

          <textarea
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder={type === 'quote' ? 'Trecho do livro' : 'Seu pensamento'}
            aria-label={type === 'quote' ? 'Trecho do livro' : 'Seu pensamento'}
            rows={4}
            autoFocus
            required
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
            <button
              type="submit"
              className="button button-primary"
              disabled={!bookId || !content.trim() || saving}
            >
              Salvar nota
            </button>
          </div>
        </form>
      </main>
    </>
  )
}
