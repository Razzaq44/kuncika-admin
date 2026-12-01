import { useEffect, useState, type FormEvent } from 'react'
import { ApiError, asApiError } from '../api/errors'
import { getSettings, updateSettings, type Setting } from '../api/queries'
import { Alert } from '../components/Alert'
import { NoticeDialog } from '../components/NoticeDialog'
import { ErrorDialog } from '../components/ErrorDialog'
import { Button } from '../components/Button'
import { TextField } from '../components/TextField'
import { formatNumber } from '../lib/format'
import { useResource } from '../lib/useResource'
import { usePage } from '../lib/usePage'

const groupTitles: Record<string, string> = {
  booking: 'Bookings',
  refund: 'Refunds',
  email: 'Email',
  commission: 'Commission',
}

const groupOf = (key: string) => key.split('.')[0]

const settingLabels: Record<string, string> = {
  'booking.max_rental_days': 'Longest rental (days)',
  'booking.hold_minutes': 'Payment hold (minutes)',
  'booking.code_prefix': 'Booking code prefix',
  'refund.full_min_days_before': 'Full refund from (days before pickup)',
  'refund.full_percent': 'Full refund (%)',
  'refund.partial_percent': 'Partial refund (%)',
  'commission.rate_bps': 'Commission rate (basis points)',
  'commission.flat_fee': 'Commission flat fee (Rp)',
  'commission.due_days': 'Statement due after (days)',
  'email.footer': 'Email footer',
}

function labelOf(key: string): string {
  if (settingLabels[key]) return settingLabels[key]
  const name = key.split('.').slice(1).join(' ').replace(/_/g, ' ')
  return name.charAt(0).toUpperCase() + name.slice(1)
}

function hintOf(setting: Setting): string {
  const parts = [/[.!?]$/.test(setting.description) ? setting.description : `${setting.description}.`]
  if (setting.type === 'integer' && setting.min !== undefined && setting.max !== undefined) parts.push(`Between ${formatNumber(setting.min)} and ${formatNumber(setting.max)}.`)
  if (setting.type === 'text' && setting.max_length !== undefined) parts.push(`Up to ${setting.max_length} characters.`)
  return parts.join(' ')
}

export function SettingsPage() {
  usePage('Settings')
  const { state, reload } = useResource((signal) => getSettings(signal), [])
  const [settings, setSettings] = useState<Setting[] | null>(null)
  const [draft, setDraft] = useState<Record<string, string>>({})
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  useEffect(() => {
    if (state.status === 'ready') load(state.data.data)
  }, [state])

  const load = (list: Setting[]) => {
    setSettings(list)
    setDraft(Object.fromEntries(list.map((setting) => [setting.key, String(setting.value)])))
  }

  if (state.status === 'loading' || (state.status === 'ready' && !settings)) return <p role="status">Loading the settings</p>
  if (state.status === 'error') {
    return (
      <div className="stack">
        <h1>Settings</h1>
        <Alert kind="error">{state.error.message}</Alert>
        <button type="button" className="btn" onClick={reload}>
          Try again
        </button>
      </div>
    )
  }
  const list = settings ?? []
  const changed = list.filter((setting) => draft[setting.key] !== String(setting.value))
  const groups = [...new Set(list.map((setting) => groupOf(setting.key)))]

  const reset = () => {
    load(list)
    setNotice(null)
    setProblem(null)
  }

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    setNotice(null)
    setProblem(null)
    const values: Record<string, number | string> = {}
    try {
      for (const setting of changed) values[setting.key] = valueOf(setting, draft[setting.key])
    } catch (error) {
      setProblem(asApiError(error).message)
      return
    }
    setBusy(true)
    try {
      const result = await updateSettings(values)
      load(result.data)
      setNotice(changed.length === 1 ? 'Setting saved. It applies from the next request.' : `${changed.length} settings saved. They apply from the next request.`)
    } catch (error) {
      setProblem(asApiError(error).message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="stack">
      <h1>Settings</h1>
      <p className="muted">Business rules that differ between partners. A setting that is never changed keeps its default.</p>
      <NoticeDialog message={notice} onClose={() => setNotice(null)} />
      <ErrorDialog message={problem} onClose={() => setProblem(null)} />
      <form className="stack" onSubmit={submit} noValidate>
        {groups.map((group) => (
          <section key={group} className="panel settings-group" aria-labelledby={`group-${group}`}>
            <h2 id={`group-${group}`}>{groupTitles[group] ?? labelOf(`x.${group}`)}</h2>
            <div className="settings-list">
              {list
                .filter((setting) => groupOf(setting.key) === group)
                .map((setting) => (
                  <div key={setting.key} className="stack-small">
                    <TextField label={labelOf(setting.key)} inputMode={setting.type === 'integer' ? 'numeric' : undefined} hint={hintOf(setting)} value={draft[setting.key] ?? ''} onChange={(event) => setDraft({ ...draft, [setting.key]: event.target.value })} />
                    <div className="setting-meta">
                      <span className="mono setting-key">{setting.key}</span>
                      {draft[setting.key] !== String(setting.default) && (
                        <button type="button" className="btn btn-plain" onClick={() => setDraft({ ...draft, [setting.key]: String(setting.default) })}>
                          Use the default{setting.default === '' ? ' (empty)' : `: ${setting.default}`}
                        </button>
                      )}
                    </div>
                  </div>
                ))}
            </div>
          </section>
        ))}
        <div className="save-bar">
          {changed.length === 0 && <span className="muted">Nothing has changed.</span>}
          <button type="button" className="btn btn-plain" onClick={reset} disabled={changed.length === 0 || busy}>
            Reset changes
          </button>
          <Button type="submit" className="btn btn-primary" busy={busy} disabled={changed.length === 0}>
            {changed.length === 0 ? 'Save changes' : changed.length === 1 ? 'Save 1 change' : `Save ${changed.length} changes`}
          </Button>
        </div>
      </form>
    </div>
  )
}

function valueOf(setting: Setting, text: string): number | string {
  if (setting.type === 'text') return text
  const value = text.trim()
  if (!/^\d+$/.test(value)) throw new ApiError(0, 'invalid', `${labelOf(setting.key)} must be a whole number.`)
  const number = Number(value)
  if ((setting.min !== undefined && number < setting.min) || (setting.max !== undefined && number > setting.max)) {
    throw new ApiError(0, 'invalid', `${labelOf(setting.key)} must be between ${formatNumber(setting.min ?? 0)} and ${formatNumber(setting.max ?? number)}.`)
  }
  return number
}
