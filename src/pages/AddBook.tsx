import { lazy, Suspense, useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import BookForm from '../components/BookForm'
import Cover from '../components/Cover'
import Header from '../components/Header'
import { store, type NewBook } from '../data'
import { looksLikeIsbn, searchBooks } from '../lib/bookSearch'

// O leitor traz uma biblioteca grande; só é baixado quando a pessoa pede para ler um código.
const BarcodeScanner = lazy(() => import('../components/BarcodeScanner'))

type Mode = 'search' | 'manual'

export default function AddBook() {
  const navigate = useNavigate()
  const [mode, setMode] = useState<Mode>('search')

  const [query, setQuery] = useState('')
  const [results, setResults] = useState<NewBook[] | null>(null)
  const [unavailable, setUnavailable] = useState<string[]>([])
  const [searching, setSearching] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [scanning, setScanning] = useState(false)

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

  async function runSearch(text: string) {
    if (!text.trim()) return
    setSearching(true)
    setError(null)
    try {
      const found = await searchBooks(text)
      setResults(found.books)
      setUnavailable(found.unavailable)
    } catch (err) {
      setResults(null)
      setUnavailable([])
      setError(
        `${err instanceof Error ? err.message : 'A busca falhou.'} Tente de novo ou use o cadastro manual.`,
      )
    } finally {
      setSearching(false)
    }
  }

  function onSearch(e: FormEvent) {
    e.preventDefault()
    runSearch(query)
  }

  function onScanned(isbn: string) {
    setScanning(false)
    setQuery(isbn)
    runSearch(isbn)
  }

  // O que foi digitado na busca já entra no cadastro manual: um ISBN vai para o campo ISBN,
  // qualquer outra coisa vira o título.
  const typedIsbn = looksLikeIsbn(query)
  const manualInitial = typedIsbn ? { isbn: typedIsbn } : { title: query.trim() }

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
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'manual'}
            onClick={() => setMode('manual')}
          >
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

            <button type="button" className="link-button" onClick={() => setScanning(true)}>
              Ler código de barras
            </button>

            {scanning && (
              <Suspense fallback={null}>
                <BarcodeScanner onDetected={onScanned} onClose={() => setScanning(false)} />
              </Suspense>
            )}

            {results && unavailable.length > 0 && (
              <p className="notice">
                Sem resposta de: {unavailable.join(', ')}. A lista pode estar incompleta.
              </p>
            )}

            {results && results.length === 0 && (
              <div className="empty">
                <p>Nenhum livro encontrado.</p>
                <button type="button" className="button" onClick={() => setMode('manual')}>
                  Cadastrar manualmente
                </button>
              </div>
            )}

            {results && results.length > 0 && (
              <>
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
                <button type="button" className="link-button" onClick={() => setMode('manual')}>
                  Não é nenhum destes: cadastrar manualmente
                </button>
              </>
            )}
          </>
        )}

        {mode === 'manual' && (
          <BookForm
            key={query}
            initial={manualInitial}
            submitLabel="Salvar livro"
            onSubmit={(fields) => add({ ...fields, cover_url: null, publisher: null, source: 'manual' })}
          />
        )}
      </main>
    </>
  )
}
