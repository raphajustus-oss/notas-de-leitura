import { useState, type FormEvent } from 'react'
import { countInYear, paceDifference, setGoal, type Reading } from '../data/goal'

interface Props {
  year: number
  reading: Reading
  onChange: () => void
}

function pace(read: number, target: number): string {
  if (read >= target) return 'Meta cumprida'
  const difference = paceDifference(read, target)
  if (difference === 0) return 'No ritmo da meta'
  const books = Math.abs(difference) === 1 ? '1 livro' : `${Math.abs(difference)} livros`
  return difference > 0 ? `${books} à frente do ritmo` : `${books} atrás do ritmo`
}

// Meta de livros lidos no ano, no alto da estante.
export default function ReadingGoal({ year, reading, onChange }: Props) {
  const [editing, setEditing] = useState(false)
  const [value, setValue] = useState('')
  const [failed, setFailed] = useState(false)
  const read = countInYear(reading.finished, year)
  const { target } = reading

  async function save(next: number | null) {
    setFailed(false)
    try {
      await setGoal(year, next)
      setEditing(false)
      onChange()
    } catch {
      setFailed(true)
    }
  }

  function onSubmit(e: FormEvent) {
    e.preventDefault()
    const parsed = parseInt(value, 10)
    if (parsed >= 1 && parsed <= 1000) save(parsed)
  }

  if (editing) {
    return (
      <form className="goal goal-form" onSubmit={onSubmit}>
        <label>
          Livros em {year}
          <input
            type="text"
            inputMode="numeric"
            pattern="[0-9]*"
            value={value}
            onChange={(e) => setValue(e.target.value)}
            autoFocus
            required
          />
        </label>
        <button type="submit" className="link-button">
          Salvar
        </button>
        {target !== null && (
          <button type="button" className="link-button" onClick={() => save(null)}>
            Remover meta
          </button>
        )}
        <button type="button" className="link-button" onClick={() => setEditing(false)}>
          Cancelar
        </button>
        {failed && (
          <p className="notice error" role="alert">
            Não foi possível salvar a meta.
          </p>
        )}
      </form>
    )
  }

  function startEditing() {
    setValue(target !== null ? String(target) : '')
    setEditing(true)
  }

  if (target === null) {
    return (
      <button type="button" className="link-button" onClick={startEditing}>
        Definir meta de leitura de {year}
      </button>
    )
  }

  return (
    <section className="goal" aria-label="Meta de leitura">
      <div className="goal-line">
        <strong>
          {read} de {target} {target === 1 ? 'livro' : 'livros'} em {year}
        </strong>
        <button type="button" className="link-button" onClick={startEditing}>
          Alterar
        </button>
      </div>
      <div
        className="goal-bar"
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={target}
        aria-valuenow={Math.min(read, target)}
      >
        <i style={{ width: `${Math.min(100, (read / target) * 100)}%` }} />
      </div>
      <p className="goal-pace">{pace(read, target)}</p>
    </section>
  )
}
