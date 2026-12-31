import { useCallback, useEffect, useState, type CSSProperties } from 'react'
import { Link } from 'react-router-dom'
import Header from '../components/Header'
import ReadingGoal from '../components/ReadingGoal'
import { store, type BookWithStats } from '../data'
import { downloadBackup } from '../data/backup'
import { getReading, type Reading } from '../data/goal'
import { supabase } from '../lib/supabase'
import { getTheme, setTheme, type Theme } from '../lib/theme'
import '../theme.css'
import '../goal.css'

function noteCount(n: number) {
  if (n === 0) return 'Sem notas'
  return n === 1 ? '1 nota' : `${n} notas`
}

const THEMES: [Theme, string][] = [
  ['light', 'Claro'],
  ['dark', 'Escuro'],
  ['auto', 'Automático'],
]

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

export default function Shelf() {
  const [books, setBooks] = useState<BookWithStats[] | null>(null)
  const [failed, setFailed] = useState(false)
  const [theme, setThemeChoice] = useState(getTheme)

  // null: ainda carregando, ou a meta não está disponível; a estante funciona sem ela.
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
  }, [loadReading])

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
            {reading && <ReadingGoal year={year} reading={reading} onChange={loadReading} />}
            <p className="shelf-count">
              {books.length === 1 ? '1 livro' : `${books.length} livros`} ·{' '}
              {noteCount(books.reduce((sum, b) => sum + b.note_count, 0)).toLowerCase()}
            </p>
            <nav className="shelf" aria-label="Livros">
              {rows(books, SPINES_PER_ROW).map((row, r) => (
                <div key={r}>
                  <div className="shelf-row">
                    {row.map((book, i) => (
                      <Link
                        key={book.id}
                        to={`/livros/${book.id}`}
                        className={`spine ${r === 0 && i === 0 ? 'spine-current' : ''} ${reading?.finished.has(book.id) ? 'spine-read' : ''}`}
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
            </nav>
            <Link to={`/livros/${books[0].id}`} className="reading">
              <small>Última leitura</small>
              <strong>{books[0].title}</strong>
              {books[0].authors.length > 0 && <span>{books[0].authors.join(', ')}</span>}
              <span>{noteCount(books[0].note_count).toLowerCase()}</span>
            </Link>
          </>
        )}
        <div className="theme-choice">
          <span id="theme-label">Tema</span>
          <div className="segmented" role="radiogroup" aria-labelledby="theme-label">
            {THEMES.map(([value, label]) => (
              <button
                key={value}
                type="button"
                role="radio"
                aria-checked={theme === value}
                aria-selected={theme === value}
                onClick={() => {
                  setTheme(value)
                  setThemeChoice(value)
                }}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
        <div className="shelf-actions">
          {books && books.length > 0 && (
            <Link to="/palavras" className="link-button">
              Glossário
            </Link>
          )}
          {books && books.length > 0 && (
            <button
              type="button"
              className="link-button"
              onClick={() => downloadBackup().catch(() => alert('Não foi possível gerar o backup.'))}
            >
              Baixar backup
            </button>
          )}
          {supabase && (
            <button type="button" className="link-button" onClick={() => supabase?.auth.signOut()}>
              Sair
            </button>
          )}
        </div>
      </main>
    </>
  )
}
