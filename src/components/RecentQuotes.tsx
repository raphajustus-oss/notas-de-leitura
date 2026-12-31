import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import '../shelf.css'

interface Quote {
  id: string
  book_id: string
  book_title: string
  content: string
  comment: string | null
  page: number | null
}

const LIMIT = 30

// As citações mais recentes de todos os livros, da última para a primeira.
async function recentQuotes(): Promise<Quote[]> {
  if (!supabase) {
    const db = JSON.parse(localStorage.getItem('notas-de-leitura:v1') ?? '{}') as {
      books?: { id: string; title: string }[]
      notes?: (Omit<Quote, 'book_title'> & { type: string; created_at: string })[]
    }
    const titles = new Map(db.books?.map((b) => [b.id, b.title]))
    return (db.notes ?? [])
      .filter((n) => n.type === 'quote')
      .sort((a, b) => b.created_at.localeCompare(a.created_at))
      .slice(0, LIMIT)
      .map((n) => ({ ...n, book_title: titles.get(n.book_id) ?? '' }))
  }
  const { data, error } = await supabase
    .from('notes')
    .select('id, book_id, content, comment, page, books(title)')
    .eq('type', 'quote')
    .order('created_at', { ascending: false })
    .limit(LIMIT)
  if (error) throw new Error(error.message)
  type Row = Omit<Quote, 'book_title'> & { books: { title: string } | { title: string }[] | null }
  return (data as Row[]).map(({ books, ...note }) => ({
    ...note,
    book_title: (Array.isArray(books) ? books[0]?.title : books?.title) ?? '',
  }))
}

// No fim da estante: as últimas citações, cada uma levando ao seu livro.
export default function RecentQuotes() {
  const [quotes, setQuotes] = useState<Quote[]>([])

  useEffect(() => {
    // Sem conexão, a estante só fica sem esta parte.
    recentQuotes().then(setQuotes, () => {})
  }, [])

  if (quotes.length === 0) return null

  return (
    <section className="recent-quotes" aria-labelledby="recent-quotes-title">
      <h2 id="recent-quotes-title">Últimas citações</h2>
      {quotes.map((quote) => (
        <Link key={quote.id} to={`/livros/${quote.book_id}`} className="recent-quote">
          <p className="recent-quote-text">{quote.content}</p>
          {quote.comment && <p className="recent-quote-comment">{quote.comment}</p>}
          <small>{[quote.book_title, quote.page != null ? `p. ${quote.page}` : null].filter(Boolean).join(' · ')}</small>
        </Link>
      ))}
    </section>
  )
}
