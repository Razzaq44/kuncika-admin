import { useEffect, useState, type FormEvent } from 'react'
import { ApiError, asApiError } from '../api/errors'
import { getCommissionRates, replaceCommissionRates, type CommissionRate } from '../api/queries'
import { Alert } from '../components/Alert'
import { Button } from '../components/Button'
import { ErrorDialog } from '../components/ErrorDialog'
import { NoticeDialog } from '../components/NoticeDialog'
import { TextField } from '../components/TextField'
import { fieldErrorsOf, focusInvalid } from '../lib/fieldErrors'
import { useResource } from '../lib/useResource'
import { SettingsPage } from './SettingsPage'

type Row = { payment_type: string; label: string; mdr: string; commission: string }

const percentOf = (bps: number | null | undefined) => (bps === null || bps === undefined ? '' : String(bps / 100))

const rowOf = (rate: CommissionRate): Row => ({ payment_type: rate.payment_type, label: rate.label, mdr: percentOf(rate.mdr_bps), commission: percentOf(rate.commission_bps) })

const invalid = (message: string, field: string) => new ApiError(0, 'invalid', message, field)

function bpsOf(text: string, label: string, field: string): number {
  const value = text.trim().replace(',', '.')
  if (!/^\d+(\.\d{1,2})?$/.test(value) || Number(value) > 100) throw invalid(`${label} must be a percentage from 0 to 100, with at most two decimals.`, field)
  return Math.round(Number(value) * 100)
}

export function CommissionPage() {
  return (
    <div className="stack">
      <SettingsPage only="commission" />
      <RatesPanel />
    </div>
  )
}

function RatesPanel() {
  const { state, reload } = useResource((signal) => getCommissionRates(signal), [])
  const [rows, setRows] = useState<Row[]>([])
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})

  useEffect(() => {
    if (state.status === 'ready') setRows(state.data.data.map(rowOf))
  }, [state])

  if (state.status === 'loading') return <p role="status">Loading the rates</p>
  if (state.status === 'error') {
    return (
      <div className="panel stack">
        <Alert kind="error">{state.error.message}</Alert>
        <button type="button" className="btn" onClick={reload}>
          Try again
        </button>
      </div>
    )
  }

  const saved = state.data.data.map(rowOf)
  const dirty = rows.some((row, index) => row.mdr !== saved[index]?.mdr || row.commission !== saved[index]?.commission)

  const set = (type: string, name: 'mdr' | 'commission', value: string) => {
    setRows((current) => current.map((row) => (row.payment_type === type ? { ...row, [name]: value } : row)))
    setFieldErrors((current) => ({ ...current, [`${type}.${name}`]: '' }))
  }

  const save = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const form = event.currentTarget
    setProblem(null)
    setFieldErrors({})
    const fail = (error: unknown) => {
      const found = asApiError(error)
      const inline = fieldErrorsOf(form, found)
      if (Object.keys(inline).length === 0) return setProblem(found.message)
      setFieldErrors(inline)
      focusInvalid(form)
    }
    let body
    try {
      body = rows.map((row) => ({
        payment_type: row.payment_type,
        mdr_bps: row.mdr.trim() === '' ? 0 : bpsOf(row.mdr, `The MDR of ${row.label}`, `${row.payment_type}.mdr`),
        commission_bps: row.commission.trim() === '' ? null : bpsOf(row.commission, `The commission of ${row.label}`, `${row.payment_type}.commission`),
      }))
    } catch (error) {
      fail(error)
      return
    }
    setBusy(true)
    try {
      await replaceCommissionRates(body)
      reload()
      setNotice('Rates saved. They apply to payments received from now on; entries already in the ledger keep theirs.')
    } catch (error) {
      fail(error)
    } finally {
      setBusy(false)
    }
  }

  return (
    <form className="panel stack" onSubmit={save} noValidate>
      <NoticeDialog message={notice} onClose={() => setNotice(null)} />
      <ErrorDialog message={problem} onClose={() => setProblem(null)} />
      <h2>Rates per payment method</h2>
      <p className="muted measure">
        MDR is the fee the payment gateway keeps from each payment of that method, and the partner bears it. The commission is taken on what is left after the MDR. Leave Commission empty to use the default commission above; leave MDR empty for none.
      </p>
      <ul className="rates">
        {rows.map((row) => (
          <li key={row.payment_type}>
            <strong className="rates-name">{row.label}</strong>
            <TextField label="MDR (%)" name={`${row.payment_type}.mdr`} inputMode="decimal" value={row.mdr} error={fieldErrors[`${row.payment_type}.mdr`] || undefined} onChange={(event) => set(row.payment_type, 'mdr', event.target.value)} />
            <TextField label="Commission (%)" name={`${row.payment_type}.commission`} inputMode="decimal" placeholder="Default" value={row.commission} error={fieldErrors[`${row.payment_type}.commission`] || undefined} onChange={(event) => set(row.payment_type, 'commission', event.target.value)} />
          </li>
        ))}
      </ul>
      <div className="save-bar">
        {!dirty && <span className="muted">Nothing has changed.</span>}
        <button type="button" className="btn btn-plain" disabled={!dirty || busy} onClick={() => setRows(saved)}>
          Reset changes
        </button>
        <Button type="submit" className="btn btn-primary" busy={busy} disabled={!dirty}>
          Save rates
        </Button>
      </div>
    </form>
  )
}
