import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import Cover from '../components/Cover'
import Header from '../components/Header'
import { store, type BookWithStats } from '../data'
import { downloadBackup } from '../data/backup'
import { supabase } from '../lib/supabase'

function noteCount(n: number) {
  if (n === 0) return 'Sem notas'
  return n === 1 ? '1 nota' : `${n} notas`
}

export default function Shelf() {
  const [books, setBooks] = useState<BookWithStats[] | null>(null)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    store
      .listBooks()
      .then(setBooks)
      .catch(() => setFailed(true))
  }, [])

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
          <ul className="book-list">
            {books.map((book) => (
              <li key={book.id}>
                <Link to={`/livros/${book.id}`} className="book-row">
                  <Cover url={book.cover_url} title={book.title} />
                  <div className="book-info">
                    <strong>{book.title}</strong>
                    {book.authors.length > 0 && <span>{book.authors.join(', ')}</span>}
                    <small>{noteCount(book.note_count)}</small>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        )}
        <div className="shelf-actions">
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
