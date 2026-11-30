import { useState, type FormEvent } from 'react'
import { Navigate, useNavigate, useSearchParams } from 'react-router-dom'
import { asApiError } from '../api/errors'
import { useAuth } from '../auth/AuthContext'
import { copyright, product } from '../brand'
import { Button } from '../components/Button'
import { ThemeToggle } from '../components/ThemeToggle'
import { TextField } from '../components/TextField'
import { usePage } from '../lib/usePage'

export function LoginPage() {
  usePage('Sign in')
  const { profile, login } = useAuth()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [problem, setProblem] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const next = params.get('next')
  const target = next && next.startsWith('/') && !next.startsWith('//') ? next : '/'

  if (profile) return <Navigate to={target} replace />

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    if (email.trim() === '' || password === '') {
      setProblem('Enter your email address and password.')
      return
    }
    setBusy(true)
    setProblem(null)
    try {
      await login(email.trim(), password)
      navigate(target, { replace: true })
    } catch (error) {
      setProblem(asApiError(error).message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="login">
      <div className="login-top">
        <ThemeToggle />
      </div>
      <main className="login-grid">
        <section className="login-brand" aria-label={product.name}>
          <p className="login-name">{product.name}</p>
          <p className="login-lead">{product.description}</p>
          <ul className="login-points">
            {product.points.map((point) => (
              <li key={point}>{point}</li>
            ))}
          </ul>
        </section>
        <form className="panel login-card" onSubmit={submit} noValidate>
          <div className="stack-small">
            <h1>Sign in</h1>
            <p className="muted">For staff accounts. Customers rent cars on the storefront.</p>
          </div>
          {problem && (
            <p className="alert alert-error" role="alert">
              {problem}
            </p>
          )}
          <TextField label="Email address" type="email" autoComplete="username" value={email} onChange={(event) => setEmail(event.target.value)} />
          <TextField label="Password" type="password" autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} />
          <Button type="submit" className="btn btn-primary" busy={busy}>
            Sign in
          </Button>
        </form>
      </main>
      <footer className="login-foot">
        <p>{copyright}</p>
      </footer>
    </div>
  )
}
