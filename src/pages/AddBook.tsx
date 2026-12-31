import { useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import Cover from '../components/Cover'
import Header from '../components/Header'
import { store, type NewBook } from '../data'
import { searchBooks } from '../lib/bookSearch'

type Mode = 'search' | 'manual'

export default function AddBook() {
  const navigate = useNavigate()
  const [mode, setMode] = useState<Mode>('search')

  const [query, setQuery] = useState('')
  const [results, setResults] = useState<NewBook[] | null>(null)
  const [searching, setSearching] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const [title, setTitle] = useState('')
  const [authors, setAuthors] = useState('')
  const [language, setLanguage] = useState('pt')
  const [year, setYear] = useState('')

  async function add(book: NewBook) {
    setError(null)
    try {
      // Mesmo ISBN já na estante: abre o livro em vez de duplicar.
      const existing = book.isbn ? await store.findBookByIsbn(book.isbn) : null
      const saved = existing ?? (await store.createBook(book))
      navigate(`/livros/${saved.id}`, { replace: true })
    } catch {
      setError('Não foi possível salvar o livro. Verifique a conexão.')
    }
  }

  async function onSearch(e: FormEvent) {
    e.preventDefault()
    if (!query.trim()) return
    setSearching(true)
    setError(null)
    try {
      setResults(await searchBooks(query))
    } catch (err) {
      setResults(null)
      setError(
        `${err instanceof Error ? err.message : 'A busca falhou.'} Tente de novo ou use o cadastro manual.`,
      )
    } finally {
      setSearching(false)
    }
  }

  function onManual(e: FormEvent) {
    e.preventDefault()
    if (!title.trim()) return
    const parsedYear = parseInt(year, 10)
    add({
      title: title.trim(),
      subtitle: null,
      authors: authors
        .split(',')
        .map((a) => a.trim())
        .filter(Boolean),
      isbn: null,
      language,
      cover_url: null,
      publisher: null,
      year: Number.isNaN(parsedYear) ? null : parsedYear,
      source: 'manual',
    })
  }

  function goManual() {
    setTitle((t) => t || query.trim())
    setMode('manual')
  }

  return (
    <>
      <Header title="Adicionar livro" back />
      <main>
        <div className="segmented" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'search'}
            onClick={() => setMode('search')}
          >
            Buscar
          </button>
          <button type="button" role="tab" aria-selected={mode === 'manual'} onClick={goManual}>
            Cadastro manual
          </button>
        </div>

        {error && (
          <p className="notice error" role="alert">
            {error}
          </p>
        )}

        {mode === 'search' && (
          <>
            <form onSubmit={onSearch} className="search-form">
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Título, autor ou ISBN"
                aria-label="Título, autor ou ISBN"
                autoFocus
                enterKeyHint="search"
              />
              <button type="submit" className="button button-primary" disabled={searching}>
                {searching ? 'Buscando…' : 'Buscar'}
              </button>
            </form>

            {results && results.length === 0 && (
              <div className="empty">
                <p>Nenhum livro encontrado.</p>
                <button type="button" className="button" onClick={goManual}>
                  Cadastrar manualmente
                </button>
              </div>
            )}

            {results && results.length > 0 && (
              <ul className="book-list">
                {results.map((book, i) => (
                  <li key={`${book.source}-${book.isbn ?? i}-${i}`}>
                    <button type="button" className="book-row" onClick={() => add(book)}>
                      <Cover url={book.cover_url} title={book.title} />
                      <div className="book-info">
                        <strong>{book.title}</strong>
                        {book.authors.length > 0 && <span>{book.authors.join(', ')}</span>}
                        <small>
                          {[book.publisher, book.year, book.language?.toUpperCase()]
                            .filter(Boolean)
                            .join(' · ')}
                        </small>
                      </div>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </>
        )}

        {mode === 'manual' && (
          <form onSubmit={onManual} className="form">
            <label>
              Título
              <input type="text" value={title} onChange={(e) => setTitle(e.target.value)} required />
            </label>
            <label>
              Autores
              <input
                type="text"
                value={authors}
                onChange={(e) => setAuthors(e.target.value)}
                placeholder="Separe por vírgula"
              />
            </label>
            <div className="form-row">
              <label>
                Idioma
                <select value={language} onChange={(e) => setLanguage(e.target.value)}>
                  <option value="pt">Português</option>
                  <option value="en">Inglês</option>
                </select>
              </label>
              <label>
                Ano
                <input
                  type="text"
                  inputMode="numeric"
                  value={year}
                  onChange={(e) => setYear(e.target.value)}
                />
              </label>
            </div>
            <button type="submit" className="button button-primary">
              Salvar livro
            </button>
          </form>
        )}
      </main>
    </>
  )
}
