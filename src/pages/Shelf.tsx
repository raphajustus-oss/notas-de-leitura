import { useCallback, useEffect, useState, type CSSProperties } from 'react'
import { Link } from 'react-router-dom'
import Header from '../components/Header'
import RecentQuotes from '../components/RecentQuotes'
import { store, type BookWithStats } from '../data'
import { getReading, type Reading } from '../data/goal'
import { OUTBOX_EVENT, pendingNotes, syncOutbox } from '../data/outbox'
import { listSubjects } from '../data/subjects'
import '../theme.css'
import '../goal.css'
import '../settings.css'

function noteCount(n: number) {
  if (n === 0) return 'Sem notas'
  return n === 1 ? '1 nota' : `${n} notas`
}

// Lombadas: a cor e a altura saem do título, então cada livro tem sempre a mesma aparência.
const SPINE_COLORS: [string, string][] = [
  ['#7a2e2e', '#f6ead6'],
  ['#2f4a66', '#f6ead6'],
  ['#3d5a45', '#f6ead6'],
  ['#b08a3e', '#1c1508'],
  ['#4a3a5c', '#f6ead6'],
  ['#8a5a34', '#f6ead6'],
  ['#26343d', '#f6ead6'],
  ['#6b6a3a', '#f6ead6'],
]
const SPINES_PER_ROW = 6

function hash(text: string) {
  let h = 0
  for (let i = 0; i < text.length; i++) h = (h * 31 + text.charCodeAt(i)) >>> 0
  return h
}

function spineStyle(title: string): CSSProperties {
  const h = hash(title)
  const [background, color] = SPINE_COLORS[h % SPINE_COLORS.length]
  return { '--c': background, '--t': color, '--h': `${80 + ((h >>> 4) % 21)}%` } as CSSProperties
}

function rows<T>(items: T[], size: number): T[][] {
  const out: T[][] = []
  for (let i = 0; i < items.length; i += size) out.push(items.slice(i, i + size))
  return out
}

// Com temas definidos, a estante se divide em uma seção por tema, em ordem alfabética;
// os livros sem tema ficam no fim. Sem nenhum tema, é uma seção só, sem título.
function sections(books: BookWithStats[], subjects: Map<string, string> | null) {
  if (!subjects || !books.some((b) => subjects.has(b.id))) return [{ name: null, books }]
  const groups = new Map<string, BookWithStats[]>()
  const rest: BookWithStats[] = []
  for (const book of books) {
    const subject = subjects.get(book.id)
    if (!subject) rest.push(book)
    else groups.set(subject, [...(groups.get(subject) ?? []), book])
  }
  const out: { name: string | null; books: BookWithStats[] }[] = [...groups.entries()]
    .sort(([a], [b]) => a.localeCompare(b, 'pt'))
    .map(([name, list]) => ({ name, books: list }))
  if (rest.length > 0) out.push({ name: 'Sem tema', books: rest })
  return out
}

type Order = 'recent' | 'title' | 'author'
type ReadFilter = 'all' | 'read' | 'unread'
const ORDER_KEY = 'notas-de-leitura:ordem'
const BY_SUBJECT_KEY = 'notas-de-leitura:por-tema'

function savedOrder(): Order {
  const saved = localStorage.getItem(ORDER_KEY)
  return saved === 'title' || saved === 'author' ? saved : 'recent'
}

// Ordena pelo sobrenome do primeiro autor; livros sem autor vão para o fim.
function authorKey(book: BookWithStats) {
  return book.authors[0]?.trim().split(/\s+/).pop() ?? '\uffff'
}

function arrange(books: BookWithStats[], order: Order, filter: ReadFilter, finished?: Map<string, string>) {
  const list = books.filter((b) => filter === 'all' || !finished || finished.has(b.id) === (filter === 'read'))
  if (order === 'title') return list.sort((a, b) => a.title.localeCompare(b.title, 'pt'))
  if (order === 'author') {
    return list.sort((a, b) => authorKey(a).localeCompare(authorKey(b), 'pt') || a.title.localeCompare(b.title, 'pt'))
  }
  return list
}

export default function Shelf() {
  const [books, setBooks] = useState<BookWithStats[] | null>(null)
  const [failed, setFailed] = useState(false)
  const [order, setOrder] = useState(savedOrder)
  const [readFilter, setReadFilter] = useState<ReadFilter>('all')
  const [pending, setPending] = useState(pendingNotes)
  // O padrão é uma estante só; a divisão por tema é escolha da pessoa e fica lembrada no aparelho.
  const [bySubject, setBySubject] = useState(() => localStorage.getItem(BY_SUBJECT_KEY) === '1')
  // null: ainda carregando, ou os temas não estão disponíveis; a estante funciona sem eles.
  const [subjects, setSubjects] = useState<Map<string, string> | null>(null)

  // Quais livros já foram lidos (a meta em si fica nas Configurações).
  // null: ainda carregando, ou esse recurso não está disponível; a estante funciona sem ele.
  const [reading, setReading] = useState<Reading | null>(null)
  const [year] = useState(() => new Date().getFullYear())

  const loadReading = useCallback(() => {
    getReading(year)
      .then(setReading)
      .catch(() => setReading(null))
  }, [year])

  useEffect(() => {
    store
      .listBooks()
      .then(setBooks)
      .catch(() => setFailed(true))
    loadReading()
    listSubjects()
      .then(setSubjects)
      .catch(() => setSubjects(null))
  }, [loadReading])

  // Notas escritas sem conexão: o aviso some sozinho quando elas são enviadas.
  useEffect(() => {
    const update = () => setPending(pendingNotes())
    window.addEventListener(OUTBOX_EVENT, update)
    return () => window.removeEventListener(OUTBOX_EVENT, update)
  }, [])

  // Uma nota enviada muda a contagem da estante.
  async function sendPending() {
    if ((await syncOutbox()) > 0) store.listBooks().then(setBooks)
  }

  const shown = books ? arrange(books, order, readFilter, reading?.finished) : []
  const hasSubjects = !!subjects && !!books?.some((b) => subjects.has(b.id))

  function toggleBySubject() {
    localStorage.setItem(BY_SUBJECT_KEY, bySubject ? '0' : '1')
    setBySubject(!bySubject)
  }

  return (
    <>
      <Header
        title="Estante"
        action={
          <>
            <Link to="/busca" className="icon-button plain" aria-label="Buscar nas notas">
              <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
                <circle cx="11" cy="11" r="6.5" fill="none" stroke="currentColor" strokeWidth="2.2" />
                <path d="M16 16l4.5 4.5" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
              </svg>
            </Link>
            <Link to="/configuracoes" className="icon-button plain" aria-label="Configurações">
              <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="12" cy="12" r="3" />
                <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
              </svg>
            </Link>
            <Link to="/livros/novo" className="button button-quiet">
              Adicionar livro
            </Link>
          </>
        }
      />
      <main>
        {failed && (
          <p className="notice error" role="alert">
            Não foi possível carregar a estante. Verifique a conexão e recarregue a página.
          </p>
        )}
        {pending > 0 && (
          <p className="notice shelf-pending" role="status">
            {pending === 1 ? '1 nota guardada neste aparelho' : `${pending} notas guardadas neste aparelho`}, aguardando
            conexão.
            <button type="button" className="link-button" onClick={sendPending}>
              Enviar agora
            </button>
          </p>
        )}
        {books?.length === 0 && (
          <div className="empty">
            <p>Sua estante está vazia.</p>
            <Link to="/livros/novo" className="button button-primary">
              Adicionar o primeiro livro
            </Link>
          </div>
        )}
        {books && books.length > 0 && (
          <>
            <div className="shelf-top">
              <p className="shelf-count">
                {books.length === 1 ? '1 livro' : `${books.length} livros`} ·{' '}
                {noteCount(books.reduce((sum, b) => sum + b.note_count, 0)).toLowerCase()}
              </p>
              <div className="shelf-controls">
                <select
                  aria-label="Ordenar a estante"
                  value={order}
                  onChange={(e) => {
                    const next = e.target.value as Order
                    localStorage.setItem(ORDER_KEY, next)
                    setOrder(next)
                  }}
                >
                  <option value="recent">Por último uso</option>
                  <option value="title">Por título</option>
                  <option value="author">Por autor</option>
                </select>
                {reading && reading.finished.size > 0 && (
                  <select
                    aria-label="Mostrar lidos ou não lidos"
                    value={readFilter}
                    onChange={(e) => setReadFilter(e.target.value as ReadFilter)}
                  >
                    <option value="all">Todos</option>
                    <option value="read">Lidos</option>
                    <option value="unread">Não lidos</option>
                  </select>
                )}
              </div>
            </div>
            {shown.length === 0 && <p className="notice">Nenhum livro com esse filtro.</p>}
            <nav className="shelf" aria-label="Livros">
              {sections(shown, bySubject ? subjects : null).map((section) => (
                <section key={section.name ?? ''} className="shelf">
                  {section.name && (
                    <h2 className="shelf-subject">
                      {section.name}
                      <small>{section.books.length}</small>
                    </h2>
                  )}
                  {rows(section.books, SPINES_PER_ROW).map((row, r) => (
                    <div key={r}>
                      <div className="shelf-row">
                        {row.map((book) => (
                          <Link
                            key={book.id}
                            to={`/livros/${book.id}`}
                            className={`spine ${book.id === books[0].id ? 'spine-current' : ''} ${reading?.finished.has(book.id) ? 'spine-read' : ''}`}
                            style={spineStyle(book.title)}
                            aria-label={`${book.title}, ${noteCount(book.note_count).toLowerCase()}${reading?.finished.has(book.id) ? ', lido' : ''}`}
                          >
                            <span>{book.title}</span>
                            <i aria-hidden="true" />
                            <b aria-hidden="true" />
                          </Link>
                        ))}
                      </div>
                      <div className="plank" />
                    </div>
                  ))}
                </section>
              ))}
            </nav>
            {hasSubjects && (
              <button type="button" className="link-button" aria-pressed={bySubject} onClick={toggleBySubject}>
                {bySubject ? 'Ver todos juntos' : 'Ver por tema'}
              </button>
            )}
            <Link to={`/livros/${books[0].id}`} className="reading">
              <small>Última leitura</small>
              <strong>{books[0].title}</strong>
              {books[0].authors.length > 0 && <span>{books[0].authors.join(', ')}</span>}
              <span>{noteCount(books[0].note_count).toLowerCase()}</span>
            </Link>
            <RecentQuotes />
          </>
        )}
        {books && books.length > 0 && (
          <div className="shelf-actions">
            <Link to="/palavras" className="link-button">
              Glossário
            </Link>
          </div>
        )}
      </main>
    </>
  )
}
