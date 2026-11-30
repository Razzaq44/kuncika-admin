import { useEffect, useState, type FormEvent } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { listPromotions, type Promotion, type PromotionFilters } from '../api/queries'
import { Alert } from '../components/Alert'
import { SelectField } from '../components/Fields'
import { PromotionSwitch } from '../components/PromotionSwitch'
import { Pager } from '../components/Pager'
import { TextField } from '../components/TextField'
import { formatDateTime } from '../lib/format'
import { discountLabel, phaseOf } from '../lib/promotion'
import { useResource } from '../lib/useResource'
import { usePage } from '../lib/usePage'

const pageSizes = [20, 50, 100]

export function PromotionsPage() {
  usePage('Promotions')
  const [params, setParams] = useSearchParams()
  const q = params.get('q') ?? ''
  const status = params.get('status') ?? ''
  const page = Math.max(1, Number(params.get('page')) || 1)
  const perPage = pageSizes.includes(Number(params.get('per_page'))) ? Number(params.get('per_page')) : pageSizes[0]
  const [draftQ, setDraftQ] = useState(q)
  const [draftStatus, setDraftStatus] = useState(status)
  const key = params.toString()
  useEffect(() => {
    setDraftQ(params.get('q') ?? '')
    setDraftStatus(params.get('status') ?? '')
    setChanged({})
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])

  const filters: PromotionFilters = { page, per_page: perPage }
  if (q) filters.q = q
  if (status === 'active' || status === 'inactive') filters.status = status
  const { state, reload } = useResource((signal) => listPromotions(filters, signal), [key])
  const [problem, setProblem] = useState<string | null>(null)
  const [changed, setChanged] = useState<Record<string, Promotion>>({})

  const apply = (event: FormEvent) => {
    event.preventDefault()
    const next = new URLSearchParams()
    if (draftQ.trim()) next.set('q', draftQ.trim())
    if (draftStatus) next.set('status', draftStatus)
    setParams(next)
  }
  const goTo = (next: number) => {
    const copy = new URLSearchParams(params)
    if (next > 1) copy.set('page', String(next))
    else copy.delete('page')
    setParams(copy)
  }

  return (
    <div className="stack">
      <div className="page-head">
        <h1>Promotions</h1>
        <Link className="btn btn-primary" to="/promotions/new">
          New promotion
        </Link>
      </div>
      <form className="panel toolbar-inline" onSubmit={apply} noValidate>
        <TextField label="Search by name or code" type="search" value={draftQ} onChange={(event) => setDraftQ(event.target.value)} />
        <SelectField
          label="Status"
          value={draftStatus}
          onChange={(event) => setDraftStatus(event.target.value)}
          options={[
            { value: '', label: 'All' },
            { value: 'active', label: 'Active' },
            { value: 'inactive', label: 'Inactive' },
          ]}
        />
        <div className="toolbar-actions">
          <button type="button" className="btn btn-plain" onClick={() => setParams(new URLSearchParams())}>
            Clear filters
          </button>
          <button type="submit" className="btn btn-primary">
            Apply filters
          </button>
        </div>
      </form>

      {problem && <Alert kind="error">{problem}</Alert>}
      {state.status === 'loading' && (
        <div className="panel skeleton" role="status">
          <span className="visually-hidden">Loading promotions</span>
          {Array.from({ length: 4 }, (_, index) => (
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
        <div className="panel">
          <p>{q || status ? 'No promotion matches these filters.' : 'There are no promotions yet.'}</p>
        </div>
      )}
      {state.status === 'ready' && state.data.data.length > 0 && (
        <>
          <p className="muted" aria-live="polite">
            {state.data.meta.total} {state.data.meta.total === 1 ? 'promotion' : 'promotions'}
          </p>
          <div className="table-wrap" role="region" aria-label="Promotions" tabIndex={0}>
            <table className="table">
              <caption className="visually-hidden">Promotions, newest first</caption>
              <thead>
                <tr>
                  <th scope="col">Promotion</th>
                  <th scope="col">Discount</th>
                  <th scope="col">Period</th>
                  <th scope="col">Status</th>
                  <th scope="col">Banner</th>
                  <th scope="col">On or off</th>
                </tr>
              </thead>
              <tbody>
                {state.data.data.map((original) => {
                  const promotion = changed[original.id] ?? original
                  const phase = phaseOf(promotion)
                  return (
                    <tr key={promotion.id}>
                      <th scope="row">
                        <Link to={`/promotions/${promotion.id}`}>{promotion.name}</Link>
                        <span className="sub">{promotion.code ? <span className="mono">{promotion.code}</span> : 'Automatic'}</span>
                      </th>
                      <td className="nowrap">
                        {discountLabel(promotion)}
                        <span className="sub">{promotion.category ? `${promotion.category} cars` : promotion.car_id ? 'One car' : 'All cars'}</span>
                      </td>
                      <td>
                        <span className="dates">{formatDateTime(promotion.starts_at)}</span>
                        <span className="sub">{promotion.ends_at ? `until ${formatDateTime(promotion.ends_at)}` : 'No end date'}</span>
                      </td>
                      <td className="nowrap">
                        <span className={`status status-${phase.tone}`}>{phase.label}</span>
                        <span className="sub">
                          {promotion.redeemed}
                          {promotion.max_redemptions ? ` of ${promotion.max_redemptions}` : ''} used
                        </span>
                      </td>
                      <td className="nowrap">{promotion.banner ? (promotion.banner.status === 'active' ? 'On' : 'Off') : <span className="muted">None</span>}</td>
                      <td>
                        <PromotionSwitch promotion={promotion} onChange={(next) => setChanged({ ...changed, [next.id]: next })} onError={setProblem} />
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
          <Pager page={state.data.meta.page} perPage={state.data.meta.per_page} total={state.data.meta.total} onPage={goTo} />
        </>
      )}
    </div>
  )
}
