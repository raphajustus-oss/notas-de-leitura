import { useState, type FormEvent } from 'react'
import type { NewBook } from '../data/types'

export type BookFields = Pick<NewBook, 'title' | 'subtitle' | 'authors' | 'language' | 'year' | 'isbn'>

interface Props {
  initial?: Partial<BookFields>
  submitLabel: string
  onSubmit: (fields: BookFields) => void
}

// Campos de um livro, usados no cadastro manual e na edição.
export default function BookForm({ initial, submitLabel, onSubmit }: Props) {
  const [title, setTitle] = useState(initial?.title ?? '')
  const [subtitle, setSubtitle] = useState(initial?.subtitle ?? '')
  const [authors, setAuthors] = useState((initial?.authors ?? []).join(', '))
  const [language, setLanguage] = useState(initial?.language ?? 'pt')
  const [year, setYear] = useState(initial?.year ? String(initial.year) : '')
  const [isbn, setIsbn] = useState(initial?.isbn ?? '')

  function submit(e: FormEvent) {
    e.preventDefault()
    if (!title.trim()) return
    const parsedYear = parseInt(year, 10)
    onSubmit({
      title: title.trim(),
      subtitle: subtitle.trim() || null,
      authors: authors
        .split(',')
        .map((a) => a.trim())
        .filter(Boolean),
      language: language || null,
      year: Number.isNaN(parsedYear) ? null : parsedYear,
      isbn: isbn.replace(/[-\s]/g, '') || null,
    })
  }

  return (
    <form onSubmit={submit} className="form">
      <label>
        Título
        <input type="text" value={title} onChange={(e) => setTitle(e.target.value)} required />
      </label>
      <label>
        Subtítulo
        <input type="text" value={subtitle} onChange={(e) => setSubtitle(e.target.value)} />
      </label>
      <label>
        Autores
        <input
          type="text"
          value={authors}
          onChange={(e) => setAuthors(e.target.value)}
          placeholder="Separe por vírgula"
        />
      </label>
      <div className="form-row">
        <label>
          Idioma
          <select value={language} onChange={(e) => setLanguage(e.target.value)}>
            <option value="pt">Português</option>
            <option value="en">Inglês</option>
            <option value="">Outro</option>
          </select>
        </label>
        <label>
          Ano
          <input type="text" inputMode="numeric" value={year} onChange={(e) => setYear(e.target.value)} />
        </label>
      </div>
      <label>
        ISBN
        <input type="text" inputMode="numeric" value={isbn} onChange={(e) => setIsbn(e.target.value)} />
      </label>
      <button type="submit" className="button button-primary">
        {submitLabel}
      </button>
    </form>
  )
}
