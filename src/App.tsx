import type { Session } from '@supabase/supabase-js'
import { useEffect, useState } from 'react'
import { Link, Route, Routes, useLocation, useMatch } from 'react-router-dom'
import './extras.css'
import { supabase } from './lib/supabase'
import AddBook from './pages/AddBook'
import BookPage from './pages/BookPage'
import EditBook from './pages/EditBook'
import Login from './pages/Login'
import NewNote from './pages/NewNote'
import Search from './pages/Search'
import Settings from './pages/Settings'
import Shelf from './pages/Shelf'
import Words from './pages/Words'

function NewNoteButton() {
  const location = useLocation()
  const bookMatch = useMatch('/livros/:id')
  // As telas de nota e de palavras têm o próprio botão de salvar ou criar.
  // O mesmo vale para os formulários de livro, onde o botão cobriria o de salvar.
  const { pathname } = location
  if (pathname.startsWith('/notas/') || pathname.endsWith('/palavras')) return null
  if (pathname === '/livros/novo' || pathname.endsWith('/editar')) return null
  if (pathname === '/configuracoes') return null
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

// undefined: ainda verificando; null: sem login.
function useSession(): Session | null | undefined {
  const [session, setSession] = useState<Session | null | undefined>(undefined)
  useEffect(() => {
    if (!supabase) return
    supabase.auth.getSession().then(({ data }) => setSession(data.session))
    const { data } = supabase.auth.onAuthStateChange((_event, next) => setSession(next))
    return () => data.subscription.unsubscribe()
  }, [])
  return session
}

export default function App() {
  const session = useSession()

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
        <Route path="*" element={<Shelf />} />
      </Routes>
      <NewNoteButton />
    </div>
  )
}
