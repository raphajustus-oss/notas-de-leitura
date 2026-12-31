import { useEffect, useState, type FormEvent } from 'react'
import { listSubjects, setSubject, subjectNames } from '../data/subjects'

// Na página do livro: o tema (assunto) usado para organizar a estante.
export default function SubjectControl({ bookId }: { bookId: string }) {
  // null: ainda carregando, ou o recurso não está disponível (nada aparece).
  const [subjects, setSubjects] = useState<Map<string, string> | null>(null)
  const [editing, setEditing] = useState(false)
  const [value, setValue] = useState('')
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    listSubjects()
      .then(setSubjects)
      .catch(() => setSubjects(null))
  }, [bookId])

  if (!subjects) return null
  const current = subjects.get(bookId) ?? null

  async function save(next: string | null) {
    setFailed(false)
    try {
      await setSubject(bookId, next)
      setSubjects(await listSubjects())
      setEditing(false)
    } catch {
      setFailed(true)
    }
  }

  function onSubmit(e: FormEvent) {
    e.preventDefault()
    save(value)
  }

  if (editing) {
    return (
      <form className="finished subject-form" onSubmit={onSubmit}>
        <label htmlFor="book-subject">Tema</label>
        <input
          id="book-subject"
          list="book-subjects"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          placeholder="Ex.: Teologia"
          maxLength={60}
          autoFocus
        />
        <datalist id="book-subjects">
          {subjectNames(subjects).map((name) => (
            <option key={name} value={name} />
          ))}
        </datalist>
        <button type="submit" className="link-button">
          Salvar
        </button>
        <button type="button" className="link-button" onClick={() => setEditing(false)}>
          Cancelar
        </button>
        {failed && (
          <p className="notice error" role="alert">
            Não foi possível salvar.
          </p>
        )}
      </form>
    )
  }

  return (
    <div className="finished">
      {current && <span>Tema: {current}</span>}
      <button
        type="button"
        className="link-button"
        onClick={() => {
          setValue(current ?? '')
          setEditing(true)
        }}
      >
        {current ? 'Alterar' : 'Definir tema'}
      </button>
    </div>
  )
}
