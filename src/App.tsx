import type { Session } from '@supabase/supabase-js'
import { useEffect, useState } from 'react'
import { Link, Route, Routes, useLocation, useMatch } from 'react-router-dom'
import './extras.css'
import { syncOutbox } from './data/outbox'
import { supabase } from './lib/supabase'
import AddBook from './pages/AddBook'
import BookPage from './pages/BookPage'
import EditBook from './pages/EditBook'
import Login from './pages/Login'
import NewNote from './pages/NewNote'
import Search from './pages/Search'
import Settings from './pages/Settings'
import Shelf from './pages/Shelf'
import Tags from './pages/Tags'
import Words from './pages/Words'

function NewNoteButton() {
  const location = useLocation()
  const bookMatch = useMatch('/livros/:id')
  // As telas de nota e de palavras têm o próprio botão de salvar ou criar.
  // O mesmo vale para os formulários de livro, onde o botão cobriria o de salvar.
  const { pathname } = location
  if (pathname.startsWith('/notas/') || pathname.endsWith('/palavras')) return null
  if (pathname === '/livros/novo' || pathname.endsWith('/editar')) return null
  if (pathname === '/configuracoes' || pathname === '/tags') return null
  // Dentro de um livro, a nova nota já abre com ele selecionado.
  const bookId = bookMatch && bookMatch.params.id !== 'novo' ? bookMatch.params.id : null
  const to = bookId ? `/notas/nova?livro=${bookId}` : '/notas/nova'
  return (
    <Link to={to} className="fab" aria-label="Nova nota">
      <svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true">
        <path d="M12 5v14M5 12h14" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
      </svg>
    </Link>
  )
}

// Há um login guardado neste aparelho (mesmo que não dê para renová-lo agora, por falta de conexão).
function hasStoredLogin(): boolean {
  return Object.keys(localStorage).some((key) => /^sb-.+-auth-token$/.test(key))
}

// undefined: ainda verificando; null: sem login; 'offline': login guardado, sem conexão para confirmar.
function useSession(): Session | 'offline' | null | undefined {
  const [session, setSession] = useState<Session | 'offline' | null | undefined>(undefined)
  useEffect(() => {
    if (!supabase) return
    // Sem conexão o login não pode ser renovado; quem já entrou neste aparelho continua no app.
    const resolve = (next: Session | null) => next ?? (!navigator.onLine && hasStoredLogin() ? 'offline' : null)
    supabase.auth.getSession().then(({ data }) => setSession(resolve(data.session)))
    const { data } = supabase.auth.onAuthStateChange((event, next) =>
      setSession(event === 'SIGNED_OUT' ? null : resolve(next)),
    )
    return () => data.subscription.unsubscribe()
  }, [])
  return session
}

export default function App() {
  const session = useSession()

  // Notas escritas sem conexão seguem para o banco ao abrir o app e quando a conexão volta.
  useEffect(() => {
    if (supabase && !session) return
    const sync = () => void syncOutbox()
    sync()
    window.addEventListener('online', sync)
    return () => window.removeEventListener('online', sync)
  }, [session])

  if (supabase) {
    if (session === undefined) return null
    if (session === null) {
      return (
        <div className="app">
          <Login />
        </div>
      )
    }
  }

  return (
    <div className="app">
      <Routes>
        <Route path="/" element={<Shelf />} />
        <Route path="/livros/novo" element={<AddBook />} />
        <Route path="/livros/:id" element={<BookPage />} />
        <Route path="/livros/:id/editar" element={<EditBook />} />
        <Route path="/notas/nova" element={<NewNote />} />
        <Route path="/notas/:id/editar" element={<NewNote />} />
        <Route path="/livros/:id/palavras" element={<Words />} />
        <Route path="/palavras" element={<Words />} />
        <Route path="/busca" element={<Search />} />
        <Route path="/configuracoes" element={<Settings />} />
        <Route path="/tags" element={<Tags />} />
        <Route path="*" element={<Shelf />} />
      </Routes>
      <NewNoteButton />
    </div>
  )
}
