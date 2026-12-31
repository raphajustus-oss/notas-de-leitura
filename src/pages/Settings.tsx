import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import GoalSettings from '../components/GoalSettings'
import Header from '../components/Header'
import { downloadBackup } from '../data/backup'
import { parseBackup, restoreBackup } from '../data/restore'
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
  const [restoring, setRestoring] = useState(false)
  const [restoreMessage, setRestoreMessage] = useState<{ text: string; error: boolean } | null>(null)
  const restoreInput = useRef<HTMLInputElement>(null)

  async function restore(file: File | undefined) {
    if (!file) return
    setRestoreMessage(null)
    try {
      const books = parseBackup(await file.text())
      if (!confirm(`Restaurar ${books.length} livro(s) deste arquivo? O que já existe no app não é alterado.`)) return
      setRestoring(true)
      const done = await restoreBackup(books)
      const parts = `${done.books} livro(s), ${done.notes} nota(s) e ${done.words} palavra(s) restaurados.`
      setRestoreMessage(
        done.failed > 0
          ? { text: `${parts} ${done.failed} livro(s) não puderam ser restaurados por inteiro.`, error: true }
          : { text: done.books + done.notes + done.words === 0 ? 'Nada a restaurar: tudo deste arquivo já está no app.' : parts, error: false },
      )
    } catch (failure) {
      setRestoreMessage({ text: failure instanceof Error ? failure.message : 'Não foi possível restaurar.', error: true })
    } finally {
      setRestoring(false)
    }
  }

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

        <GoalSettings />

        <section className="settings-section" aria-labelledby="settings-tags">
          <h2 id="settings-tags">Tags</h2>
          <p className="settings-hint">Renomear, juntar tags repetidas ou excluir.</p>
          <Link to="/tags" className="button">
            Gerenciar tags
          </Link>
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
          {supabase && (
            <>
              <p className="settings-hint">
                Restaurar traz de volta livros, notas e palavras de um arquivo de backup que não estão mais no app.
              </p>
              <button type="button" className="button" disabled={restoring} onClick={() => restoreInput.current?.click()}>
                {restoring ? 'Restaurando…' : 'Restaurar backup'}
              </button>
              <input
                ref={restoreInput}
                type="file"
                accept="application/json,.json"
                hidden
                onChange={(e) => {
                  restore(e.target.files?.[0])
                  e.target.value = ''
                }}
              />
            </>
          )}
          {restoreMessage && (
            <p className={restoreMessage.error ? 'notice error' : 'notice'} role="status">
              {restoreMessage.text}
            </p>
          )}
        </section>
      </main>
    </>
  )
}
