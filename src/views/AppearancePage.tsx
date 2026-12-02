import { useEffect, useMemo, useState } from 'react'
import { asApiError } from '../api/errors'
import { getTheme, resetTheme, saveTheme } from '../api/queries'
import { Alert } from '../components/Alert'
import { NoticeDialog } from '../components/NoticeDialog'
import { ErrorDialog } from '../components/ErrorDialog'
import { Button } from '../components/Button'
import { Dialog } from '../components/Dialog'
import { SelectField } from '../components/Fields'
import { ThemePreview } from '../components/ThemePreview'
import { checkPairs, darkOf, defaultModes, deriveModes, generate, isHex, schemes, type Base, type Derived, type Modes, type SchemeId } from '../lib/palette'
import { applySiteTheme } from '../lib/siteTheme'
import { useResource } from '../lib/useResource'
import { usePage } from '../lib/usePage'

type Role = { key: keyof Base; label: string; pairs: string[] }

const roles: Role[] = [
  { key: 'text', label: 'Text', pairs: ['Text on the background'] },
  { key: 'background', label: 'Background', pairs: ['Text on the background'] },
  { key: 'primary', label: 'Primary', pairs: ['Text on the primary button'] },
  { key: 'secondary', label: 'Secondary', pairs: ['Text on a panel'] },
  { key: 'accent', label: 'Accent', pairs: ['Text on the accent color', 'The accent color against the page'] },
]

const sameBase = (a: Base, b: Base) => roles.every((role) => a[role.key].toLowerCase() === b[role.key].toLowerCase())
const sameModes = (a: Modes, b: Modes) => sameBase(a.light, b.light) && sameBase(a.dark, b.dark)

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
  const [saved, setSaved] = useState<Modes | null>(null)
  const [storedTokens, setStoredTokens] = useState<string | null>(null)
  const [modes, setModes] = useState<Modes>(defaultModes)
  const [typed, setTyped] = useState<Record<string, string>>({})
  const [mode, setMode] = useState<'light' | 'dark'>('light')
  const [seed, setSeed] = useState(defaultModes.light.primary)
  const [seedText, setSeedText] = useState<string | null>(null)
  const [scheme, setScheme] = useState<SchemeId>('analogous')
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [confirming, setConfirming] = useState(false)

  useEffect(() => {
    if (state.status !== 'ready') return
    const stored = state.data.data
    const next: Modes = stored ? { light: { ...stored.base }, dark: stored.base_dark ? { ...stored.base_dark } : darkOf(stored.base) } : defaultModes
    setSaved(stored ? next : null)
    setStoredTokens(stored ? JSON.stringify(stored.tokens) : null)
    setModes(next)
    setSeed(next.light.primary)
  }, [state])

  const derived = useMemo(() => deriveModes(modes), [modes])
  const checks = checkPairs(derived[mode])
  const failing = (['light', 'dark'] as const).flatMap((name) => checkPairs(derived[name]).filter((check) => check.ratio < check.minimum - 0.05).map((check) => ({ ...check, mode: name })))
  const outdated = saved !== null && storedTokens !== null && storedTokens !== JSON.stringify(derived)
  const dirty = !sameModes(modes, saved ?? defaultModes) || outdated
  const picked = schemes.find((item) => item.id === scheme) ?? schemes[0]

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
    setTyped({ ...typed, [`${mode}.${key}`]: value })
    if (isHex(value)) setModes({ ...modes, [mode]: { ...modes[mode], [key]: value.toLowerCase() } })
  }

  const changeSeed = (value: string) => {
    setSeedText(value)
    if (isHex(value)) setSeed(value.toLowerCase())
  }

  const apply = (target: 'light' | 'dark' | 'both') => {
    setNotice(null)
    const made = generate(seed, scheme)
    setModes({ light: target === 'dark' ? modes.light : made.light, dark: target === 'light' ? modes.dark : made.dark })
    setTyped(Object.fromEntries(Object.entries(typed).filter(([key]) => target !== 'both' && !key.startsWith(`${target}.`))))
  }

  const save = async () => {
    setBusy(true)
    setProblem(null)
    setNotice(null)
    try {
      const response = await saveTheme({ base: modes.light, base_dark: modes.dark, tokens: derived })
      const stored = response.data
      if (!stored) throw new Error('The theme was not saved')
      setSaved({ light: { ...stored.base }, dark: stored.base_dark ? { ...stored.base_dark } : modes.dark })
      applySiteTheme(stored.tokens as unknown as Derived)
      setStoredTokens(JSON.stringify(stored.tokens))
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
      setModes(defaultModes)
      setSeed(defaultModes.light.primary)
      setSeedText(null)
      setTyped({})
      setNotice('Back to the built-in colors.')
    } catch (error) {
      setProblem(asApiError(error).message)
    } finally {
      setBusy(false)
      setConfirming(false)
    }
  }

  const seedValue = seedText ?? seed

  return (
    <div className="stack">
      <div className="page-head">
        <h1>Appearance</h1>
      </div>
      <p className="measure">Start from one color and a color harmony, or set every color yourself. The light and the dark theme each have their own five colors, and every pair of text and background is measured. Saving applies them to the storefront and to this back office.</p>
      <ErrorDialog message={problem} onClose={() => setProblem(null)} />
      <NoticeDialog message={notice} onClose={() => setNotice(null)} />
      <div className="appearance">
        <div className="stack">
          <section className="panel stack" aria-labelledby="seed-title">
            <h2 id="seed-title">Start from one color</h2>
            <div className="form-columns">
              <div className="field">
                <label htmlFor="seed-color">Starting color</label>
                <div className="color-inputs">
                  <input type="color" className="color-swatch" aria-label="Starting color, pick a color" value={seed} onChange={(event) => (setSeedText(null), setSeed(event.target.value.toLowerCase()))} />
                  <input id="seed-color" className="input mono" value={seedValue} maxLength={7} spellCheck={false} aria-invalid={!isHex(seedValue) || undefined} onChange={(event) => changeSeed(event.target.value)} />
                </div>
                {!isHex(seedValue) && <p className="field-error">Use a color like #1b2737.</p>}
              </div>
              <SelectField label="Color harmony" value={scheme} onChange={(event) => setScheme(event.target.value as SchemeId)} options={schemes.map((item) => ({ value: item.id, label: item.label }))} />
            </div>
            <p className="muted">{picked.about}</p>
            <div className="actions">
              <button type="button" className="btn" disabled={!isHex(seedValue)} onClick={() => apply('light')}>
                Apply to light
              </button>
              <button type="button" className="btn" disabled={!isHex(seedValue)} onClick={() => apply('dark')}>
                Apply to dark
              </button>
              <button type="button" className="btn btn-primary" disabled={!isHex(seedValue)} onClick={() => apply('both')}>
                Apply to both
              </button>
            </div>
            <p className="muted">The dark theme lifts a very dark starting color so it stays visible on a dark page.</p>
          </section>

          <form
            className="panel stack"
            onSubmit={(event) => {
              event.preventDefault()
              void save()
            }}
            noValidate
          >
            <div className="page-head">
              <h2>Colors</h2>
              <div className="segmented" role="group" aria-label="Theme to edit and preview">
                {(['light', 'dark'] as const).map((value) => (
                  <button key={value} type="button" className="btn" aria-pressed={mode === value} onClick={() => setMode(value)}>
                    {value === 'light' ? 'Light' : 'Dark'}
                  </button>
                ))}
              </div>
            </div>
            {roles.map((role) => {
              const value = typed[`${mode}.${role.key}`] ?? modes[mode][role.key]
              const invalid = !isHex(value)
              const related = checks.filter((item) => role.pairs.includes(item.label))
              const worst = related.reduce<(typeof related)[number] | undefined>((found, item) => (!found || item.ratio / item.minimum < found.ratio / found.minimum ? item : found), undefined)
              return (
                <div key={role.key} className="color-row">
                  <div className="field">
                    <label htmlFor={`color-${role.key}`}>{role.label}</label>
                    <div className="color-inputs">
                      <input type="color" className="color-swatch" aria-label={`${role.label}, pick a color`} value={modes[mode][role.key]} onChange={(event) => change(role.key, event.target.value)} />
                      <input id={`color-${role.key}`} className="input mono" value={value} maxLength={7} spellCheck={false} aria-invalid={invalid || undefined} onChange={(event) => change(role.key, event.target.value)} />
                      {worst && <Light ratio={worst.ratio} minimum={worst.minimum} />}
                    </div>
                    {invalid && <p className="field-error">Use a color like #1b2737.</p>}
                  </div>
                </div>
              )
            })}
            {failing.length > 0 && (
              <Alert kind="warning" title="These pairs are still too weak">
                {failing.map((check) => `${check.label}, ${check.mode} theme (${check.ratio.toFixed(1)}:1)`).join('; ')}.
              </Alert>
            )}
            <div className="actions">
              <button type="button" className="btn btn-plain" disabled={busy || (saved === null && !dirty)} onClick={() => (saved ? setConfirming(true) : (setModes(defaultModes), setSeed(defaultModes.light.primary), setSeedText(null), setTyped({})))}>
                {saved ? 'Use the built-in colors' : 'Reset'}
              </button>
              <Button type="submit" className="btn btn-primary" busy={busy} disabled={!dirty}>
                Save colors
              </Button>
            </div>
          </form>
        </div>
        <section className="stack" aria-labelledby="preview-title">
          <h2 id="preview-title">Preview</h2>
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
