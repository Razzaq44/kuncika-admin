import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { asApiError } from '../api/errors'
import { deletePromotions, listPromotions, type Promotion, type PromotionFilters } from '../api/queries'
import { ActiveFilters } from '../components/ActiveFilters'
import { Alert } from '../components/Alert'
import { NoticeDialog } from '../components/NoticeDialog'
import { ErrorDialog } from '../components/ErrorDialog'
import { Button } from '../components/Button'
import { Dialog } from '../components/Dialog'
import { SelectField } from '../components/Fields'
import { PhaseLabel } from '../components/PhaseLabel'
import { PromotionSwitch } from '../components/PromotionSwitch'
import { Pager } from '../components/Pager'
import { TextField } from '../components/TextField'
import { formatDate } from '../lib/format'
import { appliesTo, discountLabel, phaseOf } from '../lib/promotion'
import { useResource } from '../lib/useResource'
import { usePage } from '../lib/usePage'

const pageSizes = [20, 50, 100]

export type Kind = 'promotion' | 'voucher'

export const kindWords = {
  promotion: { title: 'Promotions', one: 'promotion', many: 'promotions', base: '/promotions', create: 'New promotion', search: 'Search by name' },
  voucher: { title: 'Vouchers', one: 'voucher', many: 'vouchers', base: '/vouchers', create: 'New voucher', search: 'Search by name or code' },
}

export function PromotionsPage({ kind = 'promotion' }: { kind?: Kind }) {
  const words = kindWords[kind]
  usePage(words.title)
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
    setSelected([])
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, kind])

  const filters: PromotionFilters = { kind, page, per_page: perPage }
  if (q) filters.q = q
  if (status === 'active' || status === 'inactive') filters.status = status
  const { state, reload } = useResource((signal) => listPromotions(filters, signal), [key, kind])
  const [problem, setProblem] = useState<string | null>(null)
  const [changed, setChanged] = useState<Record<string, Promotion>>({})
  const [selected, setSelected] = useState<string[]>([])
  const [confirming, setConfirming] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [notice, setNotice] = useState<string | null>(null)
  const allBox = useRef<HTMLInputElement>(null)
  const rows = state.status === 'ready' ? state.data.data : []
  const allSelected = rows.length > 0 && rows.every((row) => selected.includes(row.id))
  useEffect(() => {
    if (allBox.current) allBox.current.indeterminate = selected.length > 0 && !allSelected
  }, [selected, allSelected])

  const applyWith = (changes: { q?: string; status?: string }) => {
    const next = new URLSearchParams()
    const nextQ = (changes.q ?? draftQ).trim()
    const nextStatus = changes.status ?? draftStatus
    if (nextQ) next.set('q', nextQ)
    if (nextStatus) next.set('status', nextStatus)
    setParams(next)
  }
  const apply = (event: FormEvent) => {
    event.preventDefault()
    applyWith({})
  }
  useEffect(() => {
    if (draftQ.trim() === q) return
    const timer = setTimeout(() => applyWith({}), 400)
    return () => clearTimeout(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draftQ])
  const removeFilter = (name: string) => {
    const copy = new URLSearchParams(params)
    copy.delete(name)
    copy.delete('page')
    setParams(copy)
  }
  const goTo = (next: number) => {
    const copy = new URLSearchParams(params)
    if (next > 1) copy.set('page', String(next))
    else copy.delete('page')
    setParams(copy)
  }

  const toggle = (id: string) => setSelected((current) => (current.includes(id) ? current.filter((item) => item !== id) : [...current, id]))
  const toggleAll = () => setSelected(allSelected ? [] : rows.map((row) => row.id))
  const chosen = rows.filter((row) => selected.includes(row.id))
  const changePerPage = (value: string) => {
    const copy = new URLSearchParams(params)
    copy.delete('page')
    if (value === String(pageSizes[0])) copy.delete('per_page')
    else copy.set('per_page', value)
    setParams(copy)
  }
  const confirmDelete = async () => {
    setDeleting(true)
    try {
      const { data } = await deletePromotions(chosen.map((row) => row.id))
      const kept = chosen.filter((row) => data.skipped.includes(row.id))
      setNotice(
        `${data.deleted.length} ${data.deleted.length === 1 ? words.one : words.many} deleted.` +
          (kept.length ? ` Kept because bookings used ${kept.length === 1 ? 'it' : 'them'}: ${kept.map((row) => row.name).join(', ')}. Switch ${kept.length === 1 ? 'it' : 'them'} off instead.` : ''),
      )
      setProblem(null)
      setSelected([])
      if (data.deleted.length === rows.length && page > 1) goTo(page - 1)
      else reload()
    } catch (error) {
      setProblem(asApiError(error).message)
    } finally {
      setDeleting(false)
      setConfirming(false)
    }
  }

  return (
    <div className="stack">
      <div className="page-head">
        <h1>{words.title}</h1>
        <Link className="btn btn-primary" to={`${words.base}/new`}>
          {words.create}
        </Link>
      </div>
      <form className="filters" role="search" aria-label={`Filter the ${words.many}`} onSubmit={apply} noValidate>
        <TextField label={words.search} type="search" value={draftQ} onChange={(event) => setDraftQ(event.target.value)} />
        <SelectField
          label="Status"
          value={draftStatus}
          onChange={(event) => {
            setDraftStatus(event.target.value)
            applyWith({ status: event.target.value })
          }}
          options={[
            { value: '', label: 'All' },
            { value: 'active', label: 'Active' },
            { value: 'inactive', label: 'Inactive' },
          ]}
        />
      </form>
      <ActiveFilters
        items={[
          ...(q ? [{ label: `Search: ${q}`, onRemove: () => removeFilter('q') }] : []),
          ...(status ? [{ label: `Status: ${status === 'active' ? 'Active' : 'Inactive'}`, onRemove: () => removeFilter('status') }] : []),
        ]}
        onClear={() => setParams(new URLSearchParams())}
      />

      <ErrorDialog message={problem} onClose={() => setProblem(null)} />
      <NoticeDialog message={notice} onClose={() => setNotice(null)} />
      {state.status === 'loading' && (
        <div className="panel skeleton" role="status">
          <span className="visually-hidden">Loading {words.many}</span>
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
          <p>{q || status ? `No ${words.one} matches these filters.` : `There are no ${words.many} yet.`}</p>
        </div>
      )}
      {state.status === 'ready' && state.data.data.length > 0 && (
        <>
          <div className="list-head">
            {selected.length > 0 ? (
              <div className="selection-bar" role="status">
                <strong>{selected.length} selected</strong>
                <button type="button" className="btn btn-plain" onClick={() => setSelected([])}>
                  Clear selection
                </button>
                <button type="button" className="btn btn-danger" onClick={() => setConfirming(true)}>
                  Delete {selected.length}
                </button>
              </div>
            ) : (
              <p className="muted" aria-live="polite">
                {state.data.meta.total} {state.data.meta.total === 1 ? words.one : words.many}
              </p>
            )}
            <SelectField label="Per page" value={String(perPage)} onChange={(event) => changePerPage(event.target.value)} options={pageSizes.map((size) => ({ value: String(size), label: String(size) }))} />
          </div>
          <div className="table-wrap" role="region" aria-label={words.title} tabIndex={0}>
            <table className="table">
              <caption className="visually-hidden">{words.title}, newest first</caption>
              <thead>
                <tr>
                  <th scope="col" className="cell-check">
                    <label className="choice">
                      <input ref={allBox} type="checkbox" checked={allSelected} onChange={toggleAll} aria-label={`Select all ${words.many} on this page`} />
                    </label>
                  </th>
                  <th scope="col">{kind === 'voucher' ? 'Voucher' : 'Promotion'}</th>
                  {kind === 'voucher' && <th scope="col">Code</th>}
                  <th scope="col" className="num">
                    Discount
                  </th>
                  <th scope="col">{kind === 'voucher' ? 'Valid' : 'Period'}</th>
                  <th scope="col" className="num">
                    {kind === 'voucher' ? 'Used' : 'Quota'}
                  </th>
                  <th scope="col">Status</th>
                  {kind === 'promotion' && <th scope="col">Banner</th>}
                  <th scope="col">Active</th>
                </tr>
              </thead>
              <tbody>
                {state.data.data.map((original) => {
                  const promotion = changed[original.id] ?? original
                  const phase = phaseOf(promotion)
                  return (
                    <tr key={promotion.id} data-selected={selected.includes(promotion.id) || undefined}>
                      <td className="cell-check">
                        <label className="choice">
                          <input type="checkbox" checked={selected.includes(promotion.id)} onChange={() => toggle(promotion.id)} aria-label={`Select ${promotion.name}`} />
                        </label>
                      </td>
                      <th scope="row" className="cell-name">
                        <Link to={`${words.base}/${promotion.id}`}>{promotion.name}</Link>
                        <span className="sub">
                          {kind === 'voucher' ? appliesTo(promotion) : promotion.flash_sale ? 'Flash sale' : 'Regular promotion'}
                          {promotion.combinable ? (kind === 'voucher' ? ', with a promotion' : ', with a voucher') : ''}
                        </span>
                      </th>
                      {kind === 'voucher' && (
                        <td className="nowrap">
                          <span className="mono">{promotion.code}</span>
                        </td>
                      )}
                      <td className="num">
                        {discountLabel(promotion)}
                        {kind === 'promotion' && <span className="sub">{appliesTo(promotion)}</span>}
                      </td>
                      <td className="nowrap">
                        {formatDate(promotion.starts_at.slice(0, 10))}
                        <span className="sub">{promotion.ends_at ? `until ${formatDate(promotion.ends_at.slice(0, 10))}` : 'No end date'}</span>
                      </td>
                      <td className="num nowrap">
                        {promotion.max_redemptions ? `${promotion.redeemed} of ${promotion.max_redemptions}` : promotion.redeemed}
                        <span className="sub">{promotion.max_redemptions ? 'used' : 'used, no limit'}</span>
                      </td>
                      <td className="nowrap">
                        <PhaseLabel phase={phase} />
                      </td>
                      {kind === 'promotion' && <td className="nowrap">{promotion.banner ? (promotion.banner.status === 'active' ? 'On' : 'Off') : <span className="muted">None</span>}</td>}
                      <td className="nowrap">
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
      {confirming && (
        <Dialog title={`Delete ${chosen.length} ${chosen.length === 1 ? words.one : words.many}?`} onClose={() => setConfirming(false)}>
          <ul>
            {chosen.slice(0, 5).map((row) => (
              <li key={row.id}>{row.name}</li>
            ))}
            {chosen.length > 5 && <li>and {chosen.length - 5} more</li>}
          </ul>
          <p>Their banners go with them. This cannot be undone. A {words.one} that bookings used is kept, and you can switch it off instead.</p>
          <div className="dialog-actions">
            <button type="button" className="btn btn-plain" onClick={() => setConfirming(false)}>
              Keep them
            </button>
            <Button type="button" className="btn btn-danger" busy={deleting} onClick={() => void confirmDelete()}>
              Delete {chosen.length} {chosen.length === 1 ? words.one : words.many}
            </Button>
          </div>
        </Dialog>
      )}
    </div>
  )
}
