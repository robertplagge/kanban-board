import { useState } from 'react'
import type { FormEvent } from 'react'
import { supabase } from '../supabase'
import { Button, Field, Input, Logo } from './ui'

type Mode = 'password' | 'magic' | 'signup'
const TABS: { id: Mode; label: string }[] = [
  { id: 'password', label: 'Password' },
  { id: 'magic', label: 'Magic link' },
  { id: 'signup', label: 'Sign up' },
]

export default function Auth() {
  const [mode, setMode] = useState<Mode>('password')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<{ text: string; error: boolean } | null>(null)

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setBusy(true)
    setMessage(null)
    if (mode === 'password') {
      const { error } = await supabase.auth.signInWithPassword({ email, password })
      if (error) setMessage({ text: error.message, error: true })
    } else if (mode === 'magic') {
      const { error } = await supabase.auth.signInWithOtp({ email, options: { emailRedirectTo: `${window.location.origin}/app/` } })
      setMessage(
        error
          ? { text: error.message, error: true }
          : { text: 'Check your email for a sign-in link.', error: false },
      )
    } else {
      const { data, error } = await supabase.auth.signUp({ email, password, options: { emailRedirectTo: `${window.location.origin}/app/` } })
      if (error) setMessage({ text: error.message, error: true })
      else if (!data.session)
        setMessage({ text: 'Check your email to confirm your account, then sign in.', error: false })
    }
    setBusy(false)
  }

  const action = mode === 'password' ? 'Sign in' : mode === 'magic' ? 'Send magic link' : 'Sign up'

  return (
    <div className="auth-wrap">
      <div className="auth-brand">
        <Logo size={48} />
        <h1>FlowBoard</h1>
        <p>Sign in to manage your boards</p>
      </div>
      <form className="auth-card" onSubmit={submit}>
        <div className="toggle" role="group" aria-label="Sign-in method">
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              aria-pressed={mode === t.id}
              className={`toggle-item${mode === t.id ? ' active' : ''}`}
              onClick={() => {
                setMode(t.id)
                setMessage(null)
              }}
            >
              {t.label}
            </button>
          ))}
        </div>
        <Field label="Email Address" required>
          <Input type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" required />
        </Field>
        {mode !== 'magic' && (
          <Field label="Password" required>
            <Input type="password" autoComplete={mode === 'signup' ? 'new-password' : 'current-password'} value={password} onChange={(e) => setPassword(e.target.value)} required minLength={mode === 'signup' ? 8 : 6} maxLength={72} />
          </Field>
        )}
        {message && (
          <p className={message.error ? 'auth-error' : 'auth-info'} role={message.error ? 'alert' : 'status'}>
            {message.text}
          </p>
        )}
        <Button variant="primary" type="submit" fullWidth disabled={busy}>
          {busy ? 'Please wait…' : action}
        </Button>
      </form>
    </div>
  )
}
