import { useEffect, useMemo, useState } from 'react'
import { asApiError } from '../api/errors'
import { getTheme, resetTheme, saveTheme } from '../api/queries'
import { Alert } from '../components/Alert'
import { Button } from '../components/Button'
import { Dialog } from '../components/Dialog'
import { ThemePreview } from '../components/ThemePreview'
import { checkPairs, defaultBase, deriveTheme, isHex, type Base, type Derived } from '../lib/palette'
import { applySiteTheme } from '../lib/siteTheme'
import { useResource } from '../lib/useResource'
import { usePage } from '../lib/usePage'

type Role = { key: keyof Base; label: string; hint: string; pair: string }

const roles: Role[] = [
  { key: 'text', label: 'Text', hint: 'Body text and headings.', pair: 'Text on the background' },
  { key: 'background', label: 'Background', hint: 'The page behind the cards.', pair: 'Text on the background' },
  { key: 'primary', label: 'Primary', hint: 'The search band, the sign-in button and links.', pair: 'Text on the brand color' },
  { key: 'secondary', label: 'Secondary', hint: 'Panels, the filter box and quiet chips.', pair: 'Text on a panel' },
  { key: 'accent', label: 'Accent', hint: 'The one main action, such as Search cars.', pair: 'Text on the action button' },
]

const sameBase = (a: Base, b: Base) => roles.every((role) => a[role.key].toLowerCase() === b[role.key].toLowerCase())

function Light({ ratio, minimum }: { ratio: number; minimum: number }) {
  const level = ratio >= 7 || (minimum === 3 && ratio >= 3) ? 'good' : ratio >= minimum ? 'ok' : 'fail'
  const mark = level === 'good' ? '✓' : level === 'ok' ? '–' : '✕'
  const word = level === 'good' ? 'passes' : level === 'ok' ? 'passes AA' : 'fails'
  return (
    <span className={`light light-${level}`}>
      <span aria-hidden="true">{mark}</span> {ratio.toFixed(1)}:1 <span className="visually-hidden">{word}</span>
    </span>
  )
}

export function AppearancePage() {
  usePage('Appearance')
  const { state } = useResource((signal) => getTheme(signal), [])
  const [saved, setSaved] = useState<Base | null>(null)
  const [base, setBase] = useState<Base>(defaultBase)
  const [typed, setTyped] = useState<Record<string, string>>({})
  const [mode, setMode] = useState<'light' | 'dark'>('light')
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [confirming, setConfirming] = useState(false)

  useEffect(() => {
    if (state.status !== 'ready') return
    const stored = state.data.data
    const next = stored ? { ...stored.base } : defaultBase
    setSaved(stored ? next : null)
    setBase(next)
  }, [state])

  const derived = useMemo(() => deriveTheme(base), [base])
  const checks = checkPairs(derived[mode])
  const failing = checkPairs(derived.light).concat(checkPairs(derived.dark)).filter((check) => check.ratio < check.minimum - 0.05)
  const dirty = !sameBase(base, saved ?? defaultBase)

  if (state.status === 'loading') {
    return (
      <div className="stack">
        <h1>Appearance</h1>
        <div className="panel skeleton" role="status">
          <span className="visually-hidden">Loading the colors</span>
          <div className="skeleton-row" />
        </div>
      </div>
    )
  }
  if (state.status === 'error') {
    return (
      <div className="stack">
        <h1>Appearance</h1>
        <Alert kind="error">{state.error.message}</Alert>
      </div>
    )
  }

  const change = (key: keyof Base, value: string) => {
    setNotice(null)
    setTyped({ ...typed, [key]: value })
    if (isHex(value)) setBase({ ...base, [key]: value.toLowerCase() })
  }

  const save = async () => {
    setBusy(true)
    setProblem(null)
    setNotice(null)
    try {
      const response = await saveTheme({ base, tokens: derived })
      const stored = response.data
      if (!stored) throw new Error('The theme was not saved')
      setSaved({ ...stored.base })
      applySiteTheme(stored.tokens as unknown as Derived)
      setNotice('Saved. The storefront and this back office use these colors now.')
    } catch (error) {
      setProblem(asApiError(error).message)
    } finally {
      setBusy(false)
    }
  }

  const reset = async () => {
    setBusy(true)
    setProblem(null)
    try {
      await resetTheme()
      applySiteTheme(null)
      setSaved(null)
      setBase(defaultBase)
      setTyped({})
      setNotice('Back to the built-in colors.')
    } catch (error) {
      setProblem(asApiError(error).message)
    } finally {
      setBusy(false)
      setConfirming(false)
    }
  }

  return (
    <div className="stack">
      <div className="page-head">
        <h1>Appearance</h1>
      </div>
      <p className="measure">Pick five colors and watch the storefront change below. The light and dark themes are worked out from them, and every pair of text and background is measured. Saving applies the colors to the storefront and to this back office.</p>
      {problem && <Alert kind="error">{problem}</Alert>}
      {notice && <Alert kind="success">{notice}</Alert>}
      <div className="appearance">
        <form
          className="panel stack"
          onSubmit={(event) => {
            event.preventDefault()
            void save()
          }}
          noValidate
        >
          <h2>Colors</h2>
          {roles.map((role) => {
            const value = typed[role.key] ?? base[role.key]
            const invalid = !isHex(value)
            const check = checks.find((item) => item.label === role.pair)
            return (
              <div key={role.key} className="color-row">
                <div className="field">
                  <label htmlFor={`color-${role.key}`}>{role.label}</label>
                  <div className="color-inputs">
                    <input type="color" className="color-swatch" aria-label={`${role.label}, pick a color`} value={base[role.key]} onChange={(event) => change(role.key, event.target.value)} />
                    <input id={`color-${role.key}`} className="input mono" value={value} maxLength={7} spellCheck={false} aria-invalid={invalid || undefined} onChange={(event) => change(role.key, event.target.value)} />
                    {check && <Light ratio={check.ratio} minimum={check.minimum} />}
                  </div>
                  <p className={invalid ? 'field-error' : 'muted'}>{invalid ? 'Use a color like #1b2737.' : role.hint}</p>
                </div>
              </div>
            )
          })}
          {failing.length > 0 && (
            <Alert kind="warning" title="These pairs are still too weak">
              {failing.map((check) => `${check.label} (${check.ratio.toFixed(1)}:1)`).join(', ')}.
            </Alert>
          )}
          <div className="actions">
            <button type="button" className="btn btn-plain" disabled={busy || (saved === null && !dirty)} onClick={() => (saved ? setConfirming(true) : (setBase(defaultBase), setTyped({})))}>
              {saved ? 'Use the built-in colors' : 'Reset'}
            </button>
            <Button type="submit" className="btn btn-primary" busy={busy} disabled={!dirty}>
              Save colors
            </Button>
          </div>
        </form>
        <section className="stack" aria-labelledby="preview-title">
          <div className="page-head">
            <h2 id="preview-title">Preview</h2>
            <div className="segmented" role="group" aria-label="Theme to preview">
              {(['light', 'dark'] as const).map((value) => (
                <button key={value} type="button" className="btn" aria-pressed={mode === value} onClick={() => setMode(value)}>
                  {value === 'light' ? 'Light' : 'Dark'}
                </button>
              ))}
            </div>
          </div>
          <ThemePreview tokens={derived[mode]} />
          <ul className="checks" aria-label="Contrast of each pair">
            {checks.map((check) => (
              <li key={check.label}>
                <span>{check.label}</span>
                <Light ratio={check.ratio} minimum={check.minimum} />
              </li>
            ))}
          </ul>
        </section>
      </div>
      {confirming && (
        <Dialog title="Use the built-in colors again?" onClose={() => setConfirming(false)}>
          <p>The colors you saved are removed, and the storefront and this back office go back to the built-in look.</p>
          <div className="dialog-actions">
            <button type="button" className="btn btn-plain" onClick={() => setConfirming(false)}>
              Keep my colors
            </button>
            <Button type="button" className="btn btn-primary" busy={busy} onClick={() => void reset()}>
              Use the built-in colors
            </Button>
          </div>
        </Dialog>
      )}
    </div>
  )
}
