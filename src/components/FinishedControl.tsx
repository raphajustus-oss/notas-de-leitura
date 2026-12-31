import { useEffect, useState } from 'react'
import { getFinished, setFinished, today } from '../data/goal'

// Na página do livro: marca o livro como lido e guarda a data de término.
export default function FinishedControl({ bookId }: { bookId: string }) {
  // undefined: ainda carregando, ou o recurso não está disponível (nada aparece).
  const [date, setDate] = useState<string | null | undefined>(undefined)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    getFinished(bookId)
      .then(setDate)
      .catch(() => setDate(undefined))
  }, [bookId])

  if (date === undefined) return null

  async function change(next: string | null) {
    setFailed(false)
    try {
      await setFinished(bookId, next)
      setDate(next)
    } catch {
      setFailed(true)
    }
  }

  return (
    <div className="finished">
      {date === null ? (
        <button type="button" className="link-button" onClick={() => change(today())}>
          Marcar como lido
        </button>
      ) : (
        <>
          <label htmlFor="finished-on">Lido em</label>
          <input
            id="finished-on"
            type="date"
            value={date}
            max={today()}
            onChange={(e) => e.target.value && change(e.target.value)}
          />
          <button type="button" className="link-button" onClick={() => change(null)}>
            Desmarcar
          </button>
        </>
      )}
      {failed && (
        <p className="notice error" role="alert">
          Não foi possível salvar.
        </p>
      )}
    </div>
  )
}
