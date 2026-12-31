import { useCallback, useEffect, useState, type FormEvent } from 'react'
import Header from '../components/Header'
import { store, type TagWithCount } from '../data'
import { deleteTag, findTagByName, mergeTags, renameTag } from '../data/tagAdmin'
import { cleanTagName } from '../lib/text'
import '../settings.css'

function uses(n: number) {
  if (n === 0) return 'sem notas'
  return n === 1 ? '1 nota' : `${n} notas`
}

// Manutenção das tags: renomear (juntando com outra de mesmo nome) e excluir.
export default function Tags() {
  const [tags, setTags] = useState<TagWithCount[] | null>(null)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [value, setValue] = useState('')
  const [error, setError] = useState<string | null>(null)

  const reload = useCallback(() => {
    store
      .listTags()
      .then((list) => setTags([...list].sort((a, b) => a.name.localeCompare(b.name, 'pt'))))
      .catch(() => setError('Não foi possível carregar as tags.'))
  }, [])

  useEffect(reload, [reload])

  async function run(action: () => Promise<void>) {
    setError(null)
    try {
      await action()
      setEditingId(null)
      reload()
    } catch {
      setError('Não foi possível salvar. Verifique a conexão e tente de novo.')
    }
  }

  function rename(e: FormEvent, tag: TagWithCount) {
    e.preventDefault()
    const name = cleanTagName(value)
    if (!name || name === tag.name) return setEditingId(null)
    run(async () => {
      const other = await findTagByName(name, tag.id)
      if (!other) return renameTag(tag.id, name)
      if (confirm(`Já existe a tag "${other.name}". Juntar "${tag.name}" com ela?`)) await mergeTags(tag.id, other.id)
    })
  }

  function remove(tag: TagWithCount) {
    const warning =
      tag.note_count > 0
        ? `Excluir a tag "${tag.name}"? As ${uses(tag.note_count)} continuam, só perdem a tag.`
        : `Excluir a tag "${tag.name}"?`
    if (confirm(warning)) run(() => deleteTag(tag.id))
  }

  return (
    <>
      <Header title="Tags" back />
      <main>
        {error && (
          <p className="notice error" role="alert">
            {error}
          </p>
        )}
        {tags?.length === 0 && <p className="notice">Nenhuma tag ainda. Elas são criadas ao salvar uma nota.</p>}
        <ul className="tag-admin">
          {tags?.map((tag) =>
            editingId === tag.id ? (
              <li key={tag.id}>
                <form onSubmit={(e) => rename(e, tag)}>
                  <input
                    value={value}
                    onChange={(e) => setValue(e.target.value)}
                    aria-label={`Novo nome da tag ${tag.name}`}
                    maxLength={60}
                    autoFocus
                  />
                  <button type="submit" className="link-button">
                    Salvar
                  </button>
                  <button type="button" className="link-button" onClick={() => setEditingId(null)}>
                    Cancelar
                  </button>
                </form>
              </li>
            ) : (
              <li key={tag.id}>
                <span className="tag-admin-name">
                  {tag.name}
                  <small>{uses(tag.note_count)}</small>
                </span>
                <button
                  type="button"
                  className="link-button"
                  onClick={() => {
                    setValue(tag.name)
                    setEditingId(tag.id)
                  }}
                >
                  Renomear
                </button>
                <button type="button" className="link-button" onClick={() => remove(tag)}>
                  Excluir
                </button>
              </li>
            ),
          )}
        </ul>
      </main>
    </>
  )
}
