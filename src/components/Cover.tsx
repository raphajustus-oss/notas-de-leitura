import { useState } from 'react'

interface Props {
  url: string | null
  title: string
  size?: 'sm' | 'md'
}

// Capa do livro; sem imagem (ou se ela falhar), mostra um cartão com o título.
export default function Cover({ url, title, size = 'md' }: Props) {
  const [failed, setFailed] = useState(false)
  const className = `cover cover-${size}`
  if (!url || failed) {
    return (
      <div className={`${className} cover-empty`} aria-hidden="true">
        <span>{title}</span>
      </div>
    )
  }
  return <img className={className} src={url} alt="" loading="lazy" onError={() => setFailed(true)} />
}
