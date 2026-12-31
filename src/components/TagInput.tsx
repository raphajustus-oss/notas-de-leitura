import { useState } from 'react'
import type { TagWithCount } from '../data/types'
import { cleanTagName, normalize } from '../lib/text'

interface Props {
  value: string[]
  onChange: (tags: string[]) => void
  existing: TagWithCount[]
}

// Tags digitadas à mão, com as já usadas a um toque de distância.
export default function TagInput({ value, onChange, existing }: Props) {
  const [draft, setDraft] = useState('')
  const chosen = new Set(value.map(normalize))

  function add(raw: string) {
    const name = cleanTagName(raw)
    if (!name || chosen.has(normalize(name))) return
    // Reaproveita a grafia de uma tag que já existe ("Fé" vira "fé").
    const known = existing.find((t) => normalize(t.name) === normalize(name))
    onChange([...value, known?.name ?? name])
  }

  function commitDraft() {
    draft.split(',').forEach(add)
    setDraft('')
  }

  const draftKey = normalize(draft)
  const suggestions = existing
    .filter((t) => !chosen.has(normalize(t.name)))
    .filter((t) => !draftKey || normalize(t.name).includes(draftKey))
    .slice(0, 8)

  return (
    <div className="tag-input">
      {value.length > 0 && (
        <div className="chips">
          {value.map((tag) => (
            <button
              type="button"
              key={tag}
              className="chip chip-on"
              aria-label={`Remover tag ${tag}`}
              onClick={() => onChange(value.filter((t) => t !== tag))}
            >
              {tag} <span aria-hidden="true">×</span>
            </button>
          ))}
        </div>
      )}
      <input
        type="text"
        value={draft}
        placeholder="Adicionar tag"
        aria-label="Adicionar tag"
        autoCapitalize="none"
        enterKeyHint="done"
        onChange={(e) => {
          const text = e.target.value
          if (text.endsWith(',')) {
            text.split(',').forEach(add)
            setDraft('')
          } else {
            setDraft(text)
          }
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.preventDefault()
            commitDraft()
          }
        }}
        onBlur={commitDraft}
      />
      {suggestions.length > 0 && (
        <div className="chips">
          {suggestions.map((tag) => (
            <button
              type="button"
              key={tag.id}
              className="chip"
              // mousedown: escolhe a sugestão antes de o campo perder o foco e gravar o rascunho
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => {
                add(tag.name)
                setDraft('')
              }}
            >
              {tag.name}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
