import { useState, type FormEvent } from 'react'
import { supabase } from '../lib/supabase'

function friendly(message: string): string {
  const m = message.toLowerCase()
  if (m.includes('invalid login credentials')) return 'E-mail ou senha incorretos.'
  if (m.includes('signups not allowed')) return 'Este e-mail não tem acesso ao app.'
  if (m.includes('rate limit') || m.includes('security purposes'))
    return 'Muitos pedidos em pouco tempo. Espere um minuto e tente de novo.'
  return 'Não deu certo. Verifique a conexão e tente de novo.'
}

// Login com e-mail e senha: funciona dentro do app instalado no iPhone e não depende de e-mail.
// O link por e-mail fica como alternativa (ele abre no navegador, não no app instalado).
export default function Login() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [linkSent, setLinkSent] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function signIn(e: FormEvent) {
    e.preventDefault()
    if (!supabase || busy) return
    setBusy(true)
    setError(null)
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password })
    setBusy(false)
    // Em caso de sucesso, a sessão muda e o app sai desta tela sozinho.
    if (error) setError(friendly(error.message))
  }

  async function sendLink() {
    if (!supabase || busy) return
    if (!email.trim()) {
      setError('Digite o e-mail para receber o link.')
      return
    }
    setBusy(true)
    setError(null)
    const { error } = await supabase.auth.signInWithOtp({
      email: email.trim(),
      options: { emailRedirectTo: window.location.origin, shouldCreateUser: false },
    })
    setBusy(false)
    if (error) setError(friendly(error.message))
    else setLinkSent(true)
  }

  return (
    <main className="login">
      <h1>Notas de leitura</h1>

      <form onSubmit={signIn} className="form">
        <label>
          E-mail
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            autoComplete="username"
            autoCapitalize="none"
            autoFocus
            required
          />
        </label>
        <label>
          Senha
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete="current-password"
            required
          />
        </label>
        <button type="submit" className="button button-primary" disabled={busy}>
          {busy ? 'Entrando…' : 'Entrar'}
        </button>
        <button type="button" className="link-button" onClick={sendLink} disabled={busy}>
          Receber link de acesso por e-mail
        </button>
      </form>

      {linkSent && (
        <p className="notice">
          Enviamos um link para <strong>{email.trim()}</strong>. Abra-o neste mesmo aparelho.
        </p>
      )}
      {error && (
        <p className="notice error" role="alert">
          {error}
        </p>
      )}
    </main>
  )
}
