import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import Header from '../components/Header'
import { store, type BookWithStats } from '../data'
import { deleteWord, listWords, saveWord, type Word } from '../data/words'
import { normalize } from '../lib/text'
import '../words.css'

interface FormProps {
  word: Word | null
  books: BookWithStats[]
  // Na página de um livro, o livro já está definido e não aparece para escolher.
  fixedBookId?: string
  onDone: (saved: boolean) => void
}

function WordForm({ word, books, fixedBookId, onDone }: FormProps) {
  const [bookId, setBookId] = useState(word?.book_id ?? fixedBookId ?? books[0]?.id ?? '')
  const [term, setTerm] = useState(word?.term ?? '')
  const [meaning, setMeaning] = useState(word?.meaning ?? '')
  const [page, setPage] = useState(word?.page != null ? String(word.page) : '')
  const [context, setContext] = useState(word?.context ?? '')
  const [showContext, setShowContext] = useState(!!word?.context)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    if (!term.trim() || !bookId || saving) return
    setSaving(true)
    setError(null)
    const parsedPage = parseInt(page, 10)
    try {
      await saveWord(
        { book_id: bookId, term, meaning, context, page: Number.isNaN(parsedPage) ? null : parsedPage },
        word?.id,
      )
      onDone(true)
    } catch {
      // O que foi digitado continua na tela para a pessoa tentar de novo.
      setError('Não foi possível salvar. Verifique a conexão e tente de novo.')
      setSaving(false)
    }
  }

  return (
    <form onSubmit={onSubmit} className="form word-form">
      {!fixedBookId && (
        <label>
          Livro
          <select value={bookId} onChange={(e) => setBookId(e.target.value)}>
            {books.map((book) => (
              <option key={book.id} value={book.id}>
                {book.title}
              </option>
            ))}
          </select>
        </label>
      )}
      <label>
        Palavra ou expressão
        <input
          type="text"
          value={term}
          onChange={(e) => setTerm(e.target.value)}
          autoFocus
          autoCapitalize="none"
          required
        />
      </label>
      <textarea
        value={meaning}
        onChange={(e) => setMeaning(e.target.value)}
        placeholder="Significado"
        aria-label="Significado"
        rows={3}
      />
      {showContext ? (
        <textarea
          value={context}
          onChange={(e) => setContext(e.target.value)}
          placeholder="Frase do livro em que ela aparece"
          aria-label="Frase do livro em que ela aparece"
          rows={2}
        />
      ) : (
        <button type="button" className="link-button" onClick={() => setShowContext(true)}>
          + Adicionar a frase do livro
        </button>
      )}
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
      {error && (
        <p className="notice error" role="alert">
          {error}
        </p>
      )}
      <div className="photo-actions">
        <button type="button" className="button" onClick={() => onDone(false)} disabled={saving}>
          Cancelar
        </button>
        <button type="submit" className="button button-primary" disabled={!term.trim() || !bookId || saving}>
          {saving ? 'Salvando…' : 'Salvar'}
        </button>
      </div>
    </form>
  )
}

// Glossário: todas as palavras (/palavras) ou as de um livro (/livros/:id/palavras).
export default function Words() {
  const { id: bookId } = useParams()
  const [params, setParams] = useSearchParams()
  const [words, setWords] = useState<Word[] | null>(null)
  const [books, setBooks] = useState<BookWithStats[] | null>(null)
  const [failed, setFailed] = useState(false)
  const [filter, setFilter] = useState('')
  // 'new': formulário de palavra nova; Word: editando essa palavra.
  const [editing, setEditing] = useState<Word | 'new' | null>(params.get('nova') ? 'new' : null)

  const reload = useCallback(() => {
    listWords(bookId)
      .then((list) => {
        setWords(list)
        setFailed(false)
      })
      .catch(() => setFailed(true))
  }, [bookId])

  useEffect(() => {
    reload()
    store.listBooks().then(setBooks)
  }, [reload])

  function closeForm(saved: boolean) {
    setEditing(null)
    if (params.get('nova')) setParams({}, { replace: true })
    if (saved) reload()
  }

  async function remove(word: Word) {
    if (!confirm(`Excluir "${word.term}"?`)) return
    await deleteWord(word.id)
    reload()
  }

  const book = bookId ? books?.find((b) => b.id === bookId) : null
  const titles = new Map(books?.map((b) => [b.id, b.title]))
  const wanted = normalize(filter)
  const visible = words?.filter((w) => !wanted || normalize(`${w.term} ${w.meaning}`).includes(wanted)) ?? []

  return (
    <>
      <Header title={bookId ? 'Livro' : 'Glossário'} back />
      <main>
        {bookId && (
          <>
            <section className="book-head">
              <div className="book-info">
                <strong>{book?.title}</strong>
                {book && book.authors.length > 0 && <span>{book.authors.join(', ')}</span>}
              </div>
            </section>
            <nav className="book-tabs" aria-label="Seções do livro">
              <Link to={`/livros/${bookId}`} replace>
                Notas
              </Link>
              <span aria-current="page">Palavras</span>
            </nav>
          </>
        )}

        {failed && (
          <p className="notice error" role="alert">
            Não foi possível carregar as palavras. Verifique a conexão e recarregue a página.
          </p>
        )}

        {books?.length === 0 && (
          <div className="empty">
            <p>Adicione um livro antes de anotar a primeira palavra.</p>
            <Link to="/livros/novo" className="button button-primary">
              Adicionar livro
            </Link>
          </div>
        )}

        {books && books.length > 0 && editing === null && (
          <button type="button" className="button button-primary" onClick={() => setEditing('new')}>
            Nova palavra
          </button>
        )}

        {books && editing !== null && (
          <WordForm
            key={editing === 'new' ? 'new' : editing.id}
            word={editing === 'new' ? null : editing}
            books={books}
            fixedBookId={bookId}
            onDone={closeForm}
          />
        )}

        {words && words.length > 5 && (
          <input
            type="search"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            placeholder="Filtrar palavras"
            aria-label="Filtrar palavras"
          />
        )}

        {words?.length === 0 && editing === null && (
          <p className="notice">
            {bookId ? 'Nenhuma palavra anotada neste livro ainda.' : 'Nenhuma palavra anotada ainda.'}
          </p>
        )}
        {words && words.length > 0 && visible.length === 0 && (
          <p className="notice">Nenhuma palavra com esse filtro.</p>
        )}

        <ul className="word-list">
          {visible.map((word) => (
            <li key={word.id} className="word">
              <p className="word-entry">
                <strong>{word.term}</strong>
                {word.meaning}
              </p>
              {word.context && <p className="word-context">{word.context}</p>}
              <div className="note-meta">
                <span className="note-tags">
                  {[word.page != null ? `p. ${word.page}` : null, bookId ? null : titles.get(word.book_id)]
                    .filter(Boolean)
                    .join(' · ')}
                </span>
                <button type="button" className="link-button" onClick={() => setEditing(word)}>
                  Editar
                </button>
                <button type="button" className="link-button" onClick={() => remove(word)}>
                  Excluir
                </button>
              </div>
            </li>
          ))}
        </ul>
      </main>
    </>
  )
}
