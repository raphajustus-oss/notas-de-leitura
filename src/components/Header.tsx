import type { ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'

interface Props {
  title: string
  back?: boolean
  action?: ReactNode
}

export default function Header({ title, back, action }: Props) {
  const navigate = useNavigate()
  return (
    <header className="header">
      {back && (
        <button
          type="button"
          className="icon-button"
          aria-label="Voltar"
          onClick={() => (window.history.length > 1 ? navigate(-1) : navigate('/'))}
        >
          <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
            <path
              d="M15 5l-7 7 7 7"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </button>
      )}
      <h1>{title}</h1>
      {action}
    </header>
  )
}
