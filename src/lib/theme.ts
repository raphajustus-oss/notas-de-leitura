// Tema do app: claro, escuro ou automático (segue o aparelho). A escolha fica guardada no aparelho.

export type Theme = 'auto' | 'light' | 'dark'

const KEY = 'notas-de-leitura:tema'
const BACKGROUND = { light: '#f7f1e3', dark: '#1c1814' }

export function getTheme(): Theme {
  const saved = localStorage.getItem(KEY)
  return saved === 'light' || saved === 'dark' ? saved : 'auto'
}

function apply(theme: Theme) {
  const root = document.documentElement
  if (theme === 'auto') delete root.dataset.theme
  else root.dataset.theme = theme

  // Cor da barra do navegador: fixa no tema escolhido; no automático, uma para cada modo do aparelho.
  document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]').forEach((meta) => {
    const system = meta.media.includes('dark') ? 'dark' : 'light'
    meta.content = BACKGROUND[theme === 'auto' ? system : theme]
  })
}

export function setTheme(theme: Theme) {
  if (theme === 'auto') localStorage.removeItem(KEY)
  else localStorage.setItem(KEY, theme)
  apply(theme)
}

// Vale desde a abertura do app.
apply(getTheme())
