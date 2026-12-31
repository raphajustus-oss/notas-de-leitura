import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import Cover from '../components/Cover'
import FinishedControl from '../components/FinishedControl'
import Header from '../components/Header'
import NotePhoto from '../components/NotePhoto'
import SubjectControl from '../components/SubjectControl'
import { removeCover } from '../data/covers'
import { removePhotos } from '../data/photos'
import { store, type Book, type NoteType, type NoteWithTags } from '../data'
import '../words.css'
import '../goal.css'
import '../settings.css'

const TYPE_LABEL: Record<NoteType, string> = {
  quote: 'Citações',
  thought: 'Pensamentos',
  photo: 'Fotos',
}

function position(note: NoteWithTags): string | null {
  if (note.page != null) return `p. ${note.page}`
  if (note.location) return `posição ${note.location}`
  return null
}

export default function BookPage() {
  const { id = '' } = useParams()
  const navigate = useNavigate()
  const [book, setBook] = useState<Book | null | undefined>(undefined)
  const [notes, setNotes] = useState<NoteWithTags[]>([])
  const [typeFilter, setTypeFilter] = useState<NoteType | null>(null)
  const [tagFilter, setTagFilter] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [offline, setOffline] = useState(false)

  const reload = useCallback(() => {
    Promise.all([store.getBook(id), store.listNotes(id)])
      .then(([nextBook, nextNotes]) => {
        setOffline(false)
        setBook(nextBook)
        setNotes(nextNotes)
      })
      .catch(() => setOffline(true))
  }, [id])

  useEffect(reload, [reload])

  if (offline && !book) {
    return (
      <>
        <Header title="Livro" back />
        <main>
          <p className="notice error" role="alert">
            Não foi possível carregar o livro. Verifique a conexão e tente de novo.
          </p>
        </main>
      </>
    )
  }

  if (book === undefined) return null

  if (book === null) {
    return (
      <>
        <Header title="Livro" back />
        <main>
          <div className="empty">
            <p>Este livro não está na estante.</p>
            <Link to="/" className="button">
              Voltar para a estante
            </Link>
          </div>
        </main>
      </>
    )
  }

  const types = [...new Set(notes.map((n) => n.type))]
  const tags = [...new Map(notes.flatMap((n) => n.tags).map((t) => [t.id, t])).values()].sort(
    (a, b) => a.name.localeCompare(b.name, 'pt'),
  )
  const visible = notes.filter(
    (n) =>
      (!typeFilter || n.type === typeFilter) &&
      (!tagFilter || n.tags.some((t) => t.id === tagFilter)),
  )

  async function removeNote(note: NoteWithTags) {
    if (!confirm('Excluir esta nota?')) return
    setError(null)
    try {
      await store.deleteNote(note.id)
    } catch {
      return setError('Não foi possível excluir a nota. Verifique a conexão e tente de novo.')
    }
    await removePhotos([note.photo_path]).catch(() => {})
    reload()
  }

  async function removeBook() {
    const warning =
      notes.length > 0
        ? `Excluir "${book!.title}" e as ${notes.length} nota(s) dele?`
        : `Excluir "${book!.title}"?`
    if (!confirm(warning)) return
    setError(null)
    try {
      await store.deleteBook(book!.id)
    } catch {
      return setError('Não foi possível excluir o livro. Verifique a conexão e tente de novo.')
    }
    await removePhotos(notes.map((n) => n.photo_path)).catch(() => {})
    await removeCover(book!.cover_url)
    navigate('/', { replace: true })
  }

  return (
    <>
      <Header
        title="Livro"
        back
        action={
          <Link to={`/livros/${book.id}/editar`} className="button button-quiet">
            Editar
          </Link>
        }
      />
      <main>
        <section className="book-head">
          <Cover url={book.cover_url} title={book.title} />
          <div className="book-info">
            <strong>{book.title}</strong>
            {book.subtitle && <span>{book.subtitle}</span>}
            {book.authors.length > 0 && <span>{book.authors.join(', ')}</span>}
            <small>{[book.publisher, book.year].filter(Boolean).join(' · ')}</small>
          </div>
        </section>
        <FinishedControl bookId={book.id} />
        <SubjectControl bookId={book.id} />
        <nav className="book-tabs" aria-label="Seções do livro">
          <span aria-current="page">Notas</span>
          <Link to={`/livros/${book.id}/palavras`} replace>
            Palavras
          </Link>
        </nav>

        {(types.length > 1 || tags.length > 0) && (
          <div className="filters">
            {types.length > 1 && (
              <div className="chips" aria-label="Filtrar por tipo">
                {types.map((t) => (
                  <button
                    type="button"
                    key={t}
                    className={`chip ${typeFilter === t ? 'chip-on' : ''}`}
                    aria-pressed={typeFilter === t}
                    onClick={() => setTypeFilter(typeFilter === t ? null : t)}
                  >
                    {TYPE_LABEL[t]}
                  </button>
                ))}
              </div>
            )}
            {tags.length > 0 && (
              <div className="chips" aria-label="Filtrar por tag">
                {tags.map((t) => (
                  <button
                    type="button"
                    key={t.id}
                    className={`chip ${tagFilter === t.id ? 'chip-on' : ''}`}
                    aria-pressed={tagFilter === t.id}
                    onClick={() => setTagFilter(tagFilter === t.id ? null : t.id)}
                  >
                    {t.name}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {notes.length === 0 && (
          <div className="empty">
            <p>Nenhuma nota neste livro ainda.</p>
            <Link to={`/notas/nova?livro=${book.id}`} className="button button-primary">
              Criar a primeira nota
            </Link>
          </div>
        )}

        {notes.length > 0 && visible.length === 0 && (
          <p className="notice">Nenhuma nota com esses filtros.</p>
        )}

        {error && (
          <p className="notice error" role="alert">
            {error}
          </p>
        )}

        <ul className="note-list">
          {visible.map((note) => (
            <li key={note.id} className={`note note-${note.type}`}>
              <div className="note-pg">{position(note)}</div>
              <div className="note-body">
                {note.photo_path && <NotePhoto path={note.photo_path} />}
                {note.content && <p className="note-content">{note.content}</p>}
                {note.comment && <p className="note-comment">{note.comment}</p>}
                <div className="note-meta">
                  <span className="note-tags">{note.tags.map((t) => t.name).join(' · ')}</span>
                  <Link to={`/notas/${note.id}/editar`} className="link-button">
                    Editar
                  </Link>
                  <button type="button" className="link-button" onClick={() => removeNote(note)}>
                    Excluir
                  </button>
                </div>
              </div>
            </li>
          ))}
        </ul>

        <button type="button" className="link-button danger" onClick={removeBook}>
          Excluir livro
        </button>
      </main>
    </>
  )
}
