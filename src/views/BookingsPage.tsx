import { useEffect, useState, type FormEvent } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { listBookings, type BookingFilters, type BookingStatus } from '../api/queries'
import { Alert } from '../components/Alert'
import { DateRangeFields } from '../components/DateRange'
import { SelectField } from '../components/Fields'
import { Pager } from '../components/Pager'
import { ReviewLabel, StatusLabel } from '../components/StatusLabel'
import { TextField } from '../components/TextField'
import { formatDate, formatDays, formatRupiah } from '../lib/format'
import { bookingStatusLabels, bookingStatuses, paymentStatusLabels } from '../lib/status'
import { useResource } from '../lib/useResource'
import { useWide } from '../lib/useWide'
import { usePage } from '../lib/usePage'

const pageSizes = [20, 50, 100]

type Draft = { q: string; status: string; review: boolean; from: string; to: string }

export function BookingsPage() {
  usePage('Bookings')
  const [params, setParams] = useSearchParams()
  const applied: Draft = { q: params.get('q') ?? '', status: params.get('status') ?? '', review: params.get('review') === '1', from: params.get('from') ?? '', to: params.get('to') ?? '' }
  const page = Math.max(1, Number(params.get('page')) || 1)
  const requested = Number(params.get('per_page'))
  const perPage = pageSizes.includes(requested) ? requested : pageSizes[0]
  const [draft, setDraft] = useState<Draft>(applied)
  const [dateProblem, setDateProblem] = useState<string | null>(null)
  const wide = useWide()

  const key = params.toString()
  useEffect(() => {
    setDraft({ q: params.get('q') ?? '', status: params.get('status') ?? '', review: params.get('review') === '1', from: params.get('from') ?? '', to: params.get('to') ?? '' })
    setDateProblem(null)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])

  const filters: BookingFilters = { page, per_page: perPage }
  if (applied.q) filters.q = applied.q
  if (applied.status) filters.status = applied.status as BookingStatus
  if (applied.review) filters.review = true
  if (applied.from && applied.to) {
    filters.from = applied.from
    filters.to = applied.to
  }
  const { state, reload } = useResource((signal) => listBookings(filters, signal), [key])
  const activeCount = [applied.q !== '', applied.status !== '', applied.review, applied.from !== '' && applied.to !== ''].filter(Boolean).length
  const filtered = activeCount > 0
  const [expanded, setExpanded] = useState(filtered)

  const change = (name: string, value: string) => {
    const next = new URLSearchParams(params)
    if (value) next.set(name, value)
    else next.delete(name)
    if (name !== 'page') next.delete('page')
    setParams(next)
  }

  const submit = (event: FormEvent) => {
    event.preventDefault()
    if ((draft.from === '') !== (draft.to === '')) {
      setDateProblem('Enter both dates or neither.')
      return
    }
    if (draft.from !== '' && draft.to <= draft.from) {
      setDateProblem('The last date must be after the first.')
      return
    }
    const next = new URLSearchParams()
    if (draft.q.trim()) next.set('q', draft.q.trim())
    if (draft.status) next.set('status', draft.status)
    if (draft.review) next.set('review', '1')
    if (draft.from && draft.to) {
      next.set('from', draft.from)
      next.set('to', draft.to)
    }
    if (perPage !== pageSizes[0]) next.set('per_page', String(perPage))
    setParams(next)
  }

  const meta = state.status === 'ready' ? state.data.meta : null
  const first = meta && meta.total > 0 ? (meta.page - 1) * meta.per_page + 1 : 0
  const last = meta ? Math.min(meta.page * meta.per_page, meta.total) : 0

  const filterForm = (
    <form id="filters" className="panel toolbar" onSubmit={submit} noValidate>
      <TextField label="Search" type="search" hint="Booking code, customer name or email." value={draft.q} onChange={(event) => setDraft({ ...draft, q: event.target.value })} />
      <SelectField
        label="Status"
        value={draft.status}
        onChange={(event) => setDraft({ ...draft, status: event.target.value })}
        options={[{ value: '', label: 'All statuses' }, ...bookingStatuses.map((value) => ({ value, label: bookingStatusLabels[value] }))]}
      />
      <DateRangeFields
        startLabel="Rental overlaps from"
        endLabel="until (not included)"
        start={draft.from}
        end={draft.to}
        startError={dateProblem ?? undefined}
        onStart={(value) => setDraft({ ...draft, from: value })}
        onEnd={(value) => setDraft({ ...draft, to: value })}
        onPick={(from, to) => setDraft({ ...draft, from, to })}
      />
      <div className="field">
        <span className="field-label">Refunds</span>
        <label className="choice">
          <input type="checkbox" checked={draft.review} onChange={(event) => setDraft({ ...draft, review: event.target.checked })} />
          Needs a manual refund
        </label>
      </div>
      <div className="toolbar-actions">
        <button type="button" className="btn btn-plain" onClick={() => setParams(new URLSearchParams())}>
          Clear filters
        </button>
        <button type="submit" className="btn btn-primary">
          Apply filters
        </button>
      </div>
    </form>
  )

  return (
    <div className="stack">
      <h1>Bookings</h1>
      {wide ? (
        filterForm
      ) : (
        <div className="stack">
          <button type="button" className="btn" aria-expanded={expanded} aria-controls="filters" onClick={() => setExpanded(!expanded)}>
            {activeCount > 0 ? `Filters (${activeCount})` : 'Filters'}
          </button>
          {expanded && filterForm}
        </div>
      )}

      <div className="list-head">
        <p className="muted" aria-live="polite">
          {meta ? (meta.total === 0 ? '0 bookings' : `${first}–${last} of ${meta.total} bookings`) : '\u00a0'}
        </p>
        <SelectField label="Per page" value={String(perPage)} onChange={(event) => change('per_page', event.target.value === String(pageSizes[0]) ? '' : event.target.value)} options={pageSizes.map((size) => ({ value: String(size), label: String(size) }))} />
      </div>

      {state.status === 'loading' && (
        <div className="panel skeleton" role="status">
          <span className="visually-hidden">Loading bookings</span>
          {Array.from({ length: 5 }, (_, index) => (
            <div key={index} className="skeleton-row" />
          ))}
        </div>
      )}
      {state.status === 'error' && (
        <div className="stack">
          <Alert kind="error">{state.error.message}</Alert>
          <button type="button" className="btn" onClick={reload}>
            Try again
          </button>
        </div>
      )}
      {state.status === 'ready' && state.data.data.length === 0 && (
        <div className="panel stack">
          <p>{filtered ? 'No booking matches these filters.' : 'There are no bookings yet.'}</p>
          {filtered && (
            <button type="button" className="btn" onClick={() => setParams(new URLSearchParams())}>
              Clear filters
            </button>
          )}
        </div>
      )}
      {state.status === 'ready' && state.data.data.length > 0 && (
        <>
          <div className="table-wrap" role="region" aria-label="Bookings" tabIndex={0}>
            <table className="table">
              <caption className="visually-hidden">Bookings, newest first</caption>
              <thead>
                <tr>
                  <th scope="col" className="nowrap">
                    Booking
                  </th>
                  <th scope="col">Customer</th>
                  <th scope="col">Car and rental</th>
                  <th scope="col">Status and payment</th>
                  <th scope="col" className="num">
                    Total
                  </th>
                </tr>
              </thead>
              <tbody>
                {state.data.data.map((booking) => (
                  <tr key={booking.id}>
                    <th scope="row" className="nowrap">
                      <Link className="mono" to={`/bookings/${booking.id}`}>
                        {booking.code}
                      </Link>
                    </th>
                    <td>
                      {booking.customer.full_name}
                      <span className="sub">{booking.customer.email}</span>
                    </td>
                    <td>
                      {booking.car.brand} {booking.car.model}
                      <span className="sub">
                        <span className="dates">{formatDate(booking.start_date)}</span> to <span className="dates">{formatDate(booking.end_date)}</span> · {formatDays(booking.days)}
                      </span>
                    </td>
                    <td>
                      <div className="status-cell">
                        <StatusLabel status={booking.status} />
                        {booking.needs_review && <ReviewLabel />}
                      </div>
                      <span className="sub">{booking.payment_status ? (paymentStatusLabels[booking.payment_status] ?? booking.payment_status) : 'No payment'}</span>
                    </td>
                    <td className="num">{formatRupiah(booking.total_amount)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pager page={state.data.meta.page} perPage={state.data.meta.per_page} total={state.data.meta.total} onPage={(next) => change('page', next > 1 ? String(next) : '')} />
        </>
      )}
    </div>
  )
}
