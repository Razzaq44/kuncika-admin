import { useEffect, useState, type FormEvent } from 'react'
import { ApiError, asApiError } from '../api/errors'
import { getSettings, updateSettings, type Setting } from '../api/queries'
import { Alert } from '../components/Alert'
import { NoticeDialog } from '../components/NoticeDialog'
import { ErrorDialog } from '../components/ErrorDialog'
import { Button } from '../components/Button'
import { TextField } from '../components/TextField'
import { formatNumber } from '../lib/format'
import { fieldErrorsOf, focusInvalid } from '../lib/fieldErrors'
import { useResource } from '../lib/useResource'
import { usePage } from '../lib/usePage'

const groupTitles: Record<string, string> = {
  general: 'Business',
  booking: 'Bookings',
  refund: 'Refunds',
  email: 'Email',
  commission: 'Default commission',
}

const groupOf = (key: string) => key.split('.')[0]

const groupRank = ['general', 'email', 'commission', 'booking', 'refund']

const pageTitles = { general: 'General', booking: 'Booking', refund: 'Refunds', commission: 'Commission' }

const inPage = (only: keyof typeof pageTitles, key: string) => (only === 'general' ? !['booking', 'refund', 'commission'].includes(groupOf(key)) : groupOf(key) === only)

const settingLabels: Record<string, string> = {
  'general.partner_name': 'Business name',
  'general.address': 'Address',
  'general.phone': 'Phone',
  'general.email': 'Contact email',
  'booking.max_rental_days': 'Longest rental (days)',
  'booking.hold_minutes': 'Payment hold (minutes)',
  'booking.code_prefix': 'Booking code prefix',
  'booking.member_deposit': 'Deposit for non-members (Rp)',
  'refund.full_min_days_before': 'Full refund from (days before pickup)',
  'refund.full_percent': 'Full refund (%)',
  'refund.partial_percent': 'Partial refund (%)',
  'commission.rate_bps': 'Commission rate (basis points)',
  'commission.flat_fee': 'Commission flat fee (Rp)',
  'commission.due_days': 'Statement due after (days)',
  'driver.daily_wage': 'Default driver daily wage (Rp)',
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

export function SettingsPage({ only }: { only: keyof typeof pageTitles }) {
  usePage(pageTitles[only])
  const { state, reload } = useResource((signal) => getSettings(signal), [])
  const [settings, setSettings] = useState<Setting[] | null>(null)
  const [draft, setDraft] = useState<Record<string, string>>({})
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})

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
  const list = (settings ?? []).filter((setting) => inPage(only, setting.key))
  const changed = list.filter((setting) => draft[setting.key] !== String(setting.value))
  const groups = [...new Set(list.map((setting) => groupOf(setting.key)))].sort((a, b) => groupRank.indexOf(a) - groupRank.indexOf(b))

  const reset = () => {
    load(settings ?? [])
    setNotice(null)
    setProblem(null)
  }

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const form = event.currentTarget
    setNotice(null)
    setProblem(null)
    setFieldErrors({})
    const fail = (error: unknown) => {
      const found = asApiError(error)
      const inline = fieldErrorsOf(form, found)
      if (Object.keys(inline).length === 0) return setProblem(found.message)
      setFieldErrors(inline)
      focusInvalid(form)
    }
    const values: Record<string, number | string> = {}
    try {
      for (const setting of changed) values[setting.key] = valueOf(setting, draft[setting.key])
    } catch (error) {
      fail(error)
      return
    }
    setBusy(true)
    try {
      const result = await updateSettings(values)
      load(result.data)
      setNotice(changed.length === 1 ? 'Setting saved. It applies from the next request.' : `${changed.length} settings saved. They apply from the next request.`)
    } catch (error) {
      fail(error)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="stack">
      <h1>{pageTitles[only]}</h1>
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
                    <TextField label={labelOf(setting.key)} name={setting.key} error={fieldErrors[setting.key] || undefined} inputMode={setting.type === 'integer' ? 'numeric' : inputModeOf(setting.key)} hint={hintOf(setting)} value={draft[setting.key] ?? ''} onChange={(event) => (setDraft({ ...draft, [setting.key]: event.target.value }), fieldErrors[setting.key] && setFieldErrors({ ...fieldErrors, [setting.key]: '' }))} />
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
  if (!/^\d+$/.test(value)) throw new ApiError(0, 'invalid', `${labelOf(setting.key)} must be a whole number.`, setting.key)
  const number = Number(value)
  if ((setting.min !== undefined && number < setting.min) || (setting.max !== undefined && number > setting.max)) {
    throw new ApiError(0, 'invalid', `${labelOf(setting.key)} must be between ${formatNumber(setting.min ?? 0)} and ${formatNumber(setting.max ?? number)}.`, setting.key)
  }
  return number
}

function inputModeOf(key: string): 'tel' | 'email' | undefined {
  if (key === 'general.phone') return 'tel'
  if (key === 'general.email') return 'email'
  return undefined
}
