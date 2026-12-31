import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import BookForm, { type BookFields } from '../components/BookForm'
import CoverField from '../components/CoverField'
import Header from '../components/Header'
import MoveNotes from '../components/MoveNotes'
import { store, type Book } from '../data'
import '../settings.css'

export default function EditBook() {
  const { id = '' } = useParams()
  const navigate = useNavigate()
  const [book, setBook] = useState<Book | null | undefined>(undefined)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    store
      .getBook(id)
      .then(setBook)
      .catch(() => setBook(null))
  }, [id])

  async function save(fields: BookFields) {
    setError(null)
    try {
      await store.updateBook(id, fields)
      navigate(`/livros/${id}`, { replace: true })
    } catch {
      setError('Não foi possível salvar. Verifique a conexão e tente de novo.')
    }
  }

  return (
    <>
      <Header title="Editar livro" back />
      <main>
        {book === null && <p className="notice">Este livro não está na estante.</p>}
        {error && (
          <p className="notice error" role="alert">
            {error}
          </p>
        )}
        {book && <CoverField book={book} onChange={setBook} />}
        {book && <BookForm initial={book} submitLabel="Salvar alterações" onSubmit={save} />}
        {book && <MoveNotes bookId={book.id} />}
      </main>
    </>
  )
}
