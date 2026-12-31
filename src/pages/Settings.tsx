import { useEffect, useState } from 'react'
import Header from '../components/Header'
import { downloadBackup } from '../data/backup'
import { supabase } from '../lib/supabase'
import { getTheme, setTheme, type Theme } from '../lib/theme'
import '../settings.css'

const THEMES: [Theme, string][] = [
  ['light', 'Claro'],
  ['dark', 'Escuro'],
  ['auto', 'Automático'],
]

export default function Settings() {
  const [email, setEmail] = useState<string | null>(null)
  const [theme, setThemeChoice] = useState(getTheme)
  const [backupFailed, setBackupFailed] = useState(false)

  useEffect(() => {
    supabase?.auth.getSession().then(({ data }) => setEmail(data.session?.user.email ?? null))
  }, [])

  return (
    <>
      <Header title="Configurações" back />
      <main>
        <section className="settings-section" aria-labelledby="settings-profile">
          <h2 id="settings-profile">Perfil</h2>
          {supabase ? (
            <>
              <p className="settings-value">{email ?? '…'}</p>
              <p className="settings-hint">E-mail usado para entrar.</p>
              <button type="button" className="button" onClick={() => supabase?.auth.signOut()}>
                Sair
              </button>
            </>
          ) : (
            <p className="settings-hint">Sem login: os dados ficam só neste navegador.</p>
          )}
        </section>

        <section className="settings-section" aria-labelledby="settings-theme">
          <h2 id="settings-theme">Aparência</h2>
          <div className="segmented" role="radiogroup" aria-labelledby="settings-theme">
            {THEMES.map(([value, label]) => (
              <button
                key={value}
                type="button"
                role="radio"
                aria-checked={theme === value}
                aria-selected={theme === value}
                onClick={() => {
                  setTheme(value)
                  setThemeChoice(value)
                }}
              >
                {label}
              </button>
            ))}
          </div>
          <p className="settings-hint">Automático segue o modo claro ou escuro do aparelho.</p>
        </section>

        <section className="settings-section" aria-labelledby="settings-backup">
          <h2 id="settings-backup">Backup</h2>
          <p className="settings-hint">
            Um arquivo com livros, notas, tags e palavras. As fotos não entram no arquivo.
          </p>
          <button
            type="button"
            className="button"
            onClick={() => {
              setBackupFailed(false)
              downloadBackup().catch(() => setBackupFailed(true))
            }}
          >
            Baixar backup
          </button>
          {backupFailed && (
            <p className="notice error" role="alert">
              Não foi possível gerar o backup.
            </p>
          )}
        </section>
      </main>
    </>
  )
}
