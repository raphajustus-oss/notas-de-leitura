import { useCallback, useEffect, useState } from 'react'
import { getReading, type Reading } from '../data/goal'
import ReadingGoal from './ReadingGoal'
import '../goal.css'

// Meta de leitura dentro das Configurações. Não aparece se a meta não estiver disponível.
export default function GoalSettings() {
  const [year] = useState(() => new Date().getFullYear())
  const [reading, setReading] = useState<Reading | null>(null)

  const load = useCallback(() => {
    getReading(year)
      .then(setReading)
      .catch(() => setReading(null))
  }, [year])

  useEffect(load, [load])

  if (!reading) return null
  return (
    <section className="settings-section" aria-labelledby="settings-goal">
      <h2 id="settings-goal">Meta de leitura</h2>
      <ReadingGoal year={year} reading={reading} onChange={load} />
    </section>
  )
}
