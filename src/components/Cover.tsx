import { useEffect, useState } from 'react'
import { coverSrc } from '../data/covers'

interface Props {
  url: string | null
  title: string
  size?: 'sm' | 'md'
}

// Capa do livro; sem imagem (ou se ela falhar), mostra um cartão com o título.
export default function Cover({ url, title, size = 'md' }: Props) {
  // Guarda o endereço já resolvido junto com o valor de origem, para não mostrar a capa de outro livro.
  const [resolved, setResolved] = useState<{ from: string; src: string | null } | null>(null)

  useEffect(() => {
    if (!url) return
    let current = true
    coverSrc(url)
      .then((src) => current && setResolved({ from: url, src }))
      .catch(() => current && setResolved({ from: url, src: null }))
    return () => {
      current = false
    }
  }, [url])

  const className = `cover cover-${size}`
  const src = url && resolved?.from === url ? resolved.src : null
  if (!src) {
    return (
      <div className={`${className} cover-empty`} aria-hidden="true">
        <span>{title}</span>
      </div>
    )
  }
  return (
    <img
      className={className}
      src={src}
      alt=""
      loading="lazy"
      onError={() => setResolved({ from: url!, src: null })}
    />
  )
}
