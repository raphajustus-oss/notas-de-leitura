import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { store, type BookWithStats } from '../data'
import { supabase } from '../lib/supabase'

// Chaves dos dados guardados no navegador, usados quando não há Supabase (desenvolvimento).
const LOCAL_NOTES = 'notas-de-leitura:v1'
const LOCAL_WORDS = 'notas-de-leitura:palavras'

// Passa todas as notas e palavras de um livro para outro.
async function moveAll(fromId: string, toId: string): Promise<void> {
  if (!supabase) {
    const db = JSON.parse(localStorage.getItem(LOCAL_NOTES) ?? '{}') as { notes?: { book_id: string }[] }
    db.notes?.forEach((n) => n.book_id === fromId && (n.book_id = toId))
    localStorage.setItem(LOCAL_NOTES, JSON.stringify(db))
    const words = JSON.parse(localStorage.getItem(LOCAL_WORDS) ?? '[]') as { book_id: string }[]
    words.forEach((w) => w.book_id === fromId && (w.book_id = toId))
    localStorage.setItem(LOCAL_WORDS, JSON.stringify(words))
    return
  }
  const notes = await supabase.from('notes').update({ book_id: toId }).eq('book_id', fromId)
  if (notes.error) throw new Error(notes.error.message)
  // O glossário pode não estar ativado; as notas já foram movidas, então isso não impede o resto.
  await supabase.from('words').update({ book_id: toId }).eq('book_id', fromId)
}

// Na edição do livro: leva as notas e palavras para outro livro da estante
// (por exemplo, quando o mesmo livro foi cadastrado duas vezes).
export default function MoveNotes({ bookId }: { bookId: string }) {
  const navigate = useNavigate()
  const [others, setOthers] = useState<BookWithStats[]>([])
  const [target, setTarget] = useState('')
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    store
      .listBooks()
      .then((list) => setOthers(list.filter((b) => b.id !== bookId).sort((a, b) => a.title.localeCompare(b.title, 'pt'))))
      .catch(() => {})
  }, [bookId])

  if (others.length === 0) return null

  async function move() {
    const to = others.find((b) => b.id === target)
    if (!to || busy) return
    if (!confirm(`Mover todas as notas e palavras deste livro para "${to.title}"?`)) return
    setBusy(true)
    setFailed(false)
    try {
      await moveAll(bookId, to.id)
      navigate(`/livros/${to.id}`, { replace: true })
    } catch {
      setFailed(true)
      setBusy(false)
    }
  }

  return (
    <section
      className="settings-section move-notes"
      aria-labelledby="move-notes-title"
      style={{ marginTop: 12, paddingTop: 20, borderTop: '1px solid var(--line)' }}
    >
      <h2 id="move-notes-title">Mover notas para outro livro</h2>
      <p className="settings-hint">
        Leva todas as notas e palavras deste livro para o livro escolhido. Este livro continua na estante, vazio, e
        pode ser excluído depois.
      </p>
      <select value={target} onChange={(e) => setTarget(e.target.value)} aria-label="Livro de destino">
        <option value="">Escolha o livro de destino</option>
        {others.map((book) => (
          <option key={book.id} value={book.id}>
            {book.title}
          </option>
        ))}
      </select>
      <button type="button" className="button" disabled={!target || busy} onClick={move}>
        {busy ? 'Movendo…' : 'Mover notas'}
      </button>
      {failed && (
        <p className="notice error" role="alert">
          Não foi possível mover. Verifique a conexão e tente de novo.
        </p>
      )}
    </section>
  )
}
