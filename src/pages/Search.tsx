import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import Header from '../components/Header'
import { searchNotes, type SearchHit } from '../data/search'
import { searchWords, type Word } from '../data/words'
import { highlight } from '../lib/highlight'
import '../search.css'
import '../words.css'

const DEBOUNCE_MS = 300

interface Group {
  book_id: string
  title: string
  authors: string[]
  hits: SearchHit[]
}

// Agrupa por livro mantendo a ordem de relevância: o livro da nota mais relevante vem primeiro.
function groupByBook(hits: SearchHit[]): Group[] {
  const groups = new Map<string, Group>()
  for (const hit of hits) {
    let group = groups.get(hit.book_id)
    if (!group) {
      group = { book_id: hit.book_id, title: hit.book_title, authors: hit.book_authors, hits: [] }
      groups.set(hit.book_id, group)
    }
    group.hits.push(hit)
  }
  return [...groups.values()]
}

function position(hit: SearchHit): string | null {
  if (hit.page != null) return `p. ${hit.page}`
  if (hit.location) return `posição ${hit.location}`
  return null
}

export default function Search() {
  // A consulta fica no endereço: voltar de um livro traz a busca de volta.
  const [params, setParams] = useSearchParams()
  const query = params.get('q') ?? ''
  const [result, setResult] = useState<{ query: string; hits: SearchHit[]; words: Word[] } | null>(null)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    const q = query.trim()
    if (!q) return
    let cancelled = false
    const timer = setTimeout(() => {
      // Uma falha na busca de palavras não derruba a busca nas notas.
      Promise.all([searchNotes(q), searchWords(q).catch(() => [])])
        .then(([hits, words]) => {
          if (cancelled) return
          setResult({ query: q, hits, words })
          setFailed(false)
        })
        .catch(() => {
          if (!cancelled) setFailed(true)
        })
    }, DEBOUNCE_MS)
    return () => {
      cancelled = true
      clearTimeout(timer)
    }
  }, [query])

  const trimmed = query.trim()
  // Só mostra resultados da consulta atual; os de uma consulta anterior somem ao digitar.
  const hits = trimmed && result?.query === trimmed ? result.hits : null
  const words = hits ? (result?.words ?? []) : []
  const groups = hits ? groupByBook(hits) : []

  return (
    <>
      <Header title="Busca" back />
      <main>
        <input
          type="search"
          value={query}
          onChange={(e) => setParams(e.target.value ? { q: e.target.value } : {}, { replace: true })}
          placeholder="Título, autor, trecho, tag ou palavra"
          aria-label="Buscar nas notas"
          autoFocus
          enterKeyHint="search"
        />

        {failed && (
          <p className="notice error" role="alert">
            A busca falhou. Verifique a conexão e tente de novo.
          </p>
        )}

        {hits && hits.length === 0 && words.length === 0 && (
          <p className="notice">Nenhuma nota encontrada.</p>
        )}

        {words.length > 0 && (
          <section className="search-words">
            <h2>Palavras</h2>
            {words.map((word) => (
              <Link key={word.id} to={`/livros/${word.book_id}/palavras`}>
                <p className="word-entry">
                  <strong>{word.term}</strong>
                  {word.meaning}
                </p>
              </Link>
            ))}
          </section>
        )}

        {groups.map((group) => (
          <section key={group.book_id} className="search-group">
            <Link to={`/livros/${group.book_id}`} className="search-book">
              <strong>{group.title}</strong>
              {group.authors.length > 0 && <span>{group.authors.join(', ')}</span>}
            </Link>
            {group.hits.map((hit) => (
              <Link key={hit.id} to={`/livros/${hit.book_id}`} className={`search-hit note-${hit.type}`}>
                <p className="note-content">
                  {highlight(hit.headline, hit.content, trimmed).map((piece, i) =>
                    piece.hit ? <mark key={i}>{piece.text}</mark> : <span key={i}>{piece.text}</span>,
                  )}
                </p>
                {hit.comment && <p className="note-comment">{hit.comment}</p>}
                <div className="note-meta">
                  <span>
                    {[hit.type === 'thought' ? 'Pensamento' : null, position(hit)]
                      .filter(Boolean)
                      .join(' · ')}
                  </span>
                  <span className="note-tags">{hit.tags.join(' · ')}</span>
                </div>
              </Link>
            ))}
          </section>
        ))}
      </main>
    </>
  )
}
