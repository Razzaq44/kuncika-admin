import { useEffect, useState, type FormEvent } from 'react'
import { Link, useLocation, useSearchParams } from 'react-router-dom'
import { asApiError } from '../api/errors'
import { deleteCars, listCars, updateCar, type Car, type CarFilters } from '../api/queries'
import { useAuth } from '../auth/AuthContext'
import { ActiveFilters } from '../components/ActiveFilters'
import { Alert } from '../components/Alert'
import { NoticeDialog } from '../components/NoticeDialog'
import { ErrorDialog } from '../components/ErrorDialog'
import { ConfirmDelete } from '../components/ConfirmDelete'
import { SelectField } from '../components/Fields'
import { Pager } from '../components/Pager'
import { RowMenu } from '../components/RowMenu'
import { RowSwitch } from '../components/RowSwitch'
import { SelectionBar } from '../components/SelectionBar'
import { TextField } from '../components/TextField'
import { categoryLabels, optionsOf } from '../lib/car'
import { formatRupiah } from '../lib/format'
import { useSelection } from '../lib/useSelection'
import { useResource } from '../lib/useResource'
import { usePage } from '../lib/usePage'

const pageSizes = [20, 50, 100]

export function CarsPage() {
  usePage('Cars')
  const { profile } = useAuth()
  const [params, setParams] = useSearchParams()
  const q = params.get('q') ?? ''
  const status = params.get('status') ?? ''
  const category = params.get('category') ?? ''
  const page = Math.max(1, Number(params.get('page')) || 1)
  const perPage = pageSizes.includes(Number(params.get('per_page'))) ? Number(params.get('per_page')) : pageSizes[0]
  const [draftQ, setDraftQ] = useState(q)
  const [draftStatus, setDraftStatus] = useState(status)
  const [draftCategory, setDraftCategory] = useState(category)
  const key = params.toString()
  useEffect(() => {
    setDraftQ(params.get('q') ?? '')
    setDraftStatus(params.get('status') ?? '')
    setDraftCategory(params.get('category') ?? '')
    setSelected([])
    setChanged({})
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])

  const filters: CarFilters = { page, per_page: perPage }
  if (q) filters.q = q
  if (status === 'active' || status === 'inactive') filters.status = status
  if (category in categoryLabels) filters.category = category as CarFilters['category']
  const { state, reload } = useResource((signal) => listCars(filters, signal), [key])
  const canWrite = Boolean(profile?.permissions.includes('car.write'))
  const [confirming, setConfirming] = useState(false)
  const [changed, setChanged] = useState<Record<string, Car>>({})
  const [deleting, setDeleting] = useState(false)
  const [problem, setProblem] = useState<string | null>(null)
  const location = useLocation()
  const [notice, setNotice] = useState<string | null>((location.state as { notice?: string } | null)?.notice ?? null)
  const rows = state.status === 'ready' ? state.data.data : []
  const { selected, setSelected, allBox, allSelected, chosen, toggle, toggleAll } = useSelection(rows)

  const applyWith = (changes: { q?: string; status?: string; category?: string }) => {
    const next = new URLSearchParams()
    const nextQ = (changes.q ?? draftQ).trim()
    const nextStatus = changes.status ?? draftStatus
    const nextCategory = changes.category ?? draftCategory
    if (nextQ) next.set('q', nextQ)
    if (nextStatus) next.set('status', nextStatus)
    if (nextCategory) next.set('category', nextCategory)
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
  const confirmDelete = async () => {
    setDeleting(true)
    try {
      const { data } = await deleteCars(chosen.map((row) => row.id))
      const kept = chosen.filter((row) => data.skipped.includes(row.id))
      setNotice(
        `${data.deleted.length} ${data.deleted.length === 1 ? 'car' : 'cars'} deleted.` +
          (kept.length ? ` Kept because bookings used ${kept.length === 1 ? 'it' : 'them'}: ${kept.map((row) => `${row.brand} ${row.model}`).join(', ')}. Switch ${kept.length === 1 ? 'it' : 'them'} off instead.` : ''),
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
  const switchCar = async (car: Car, next: boolean) => {
    setProblem(null)
    try {
      const result = await updateCar(car.id, { status: next ? 'active' : 'inactive' })
      setChanged((current) => ({ ...current, [car.id]: { ...car, ...result.data } }))
    } catch (error) {
      setProblem(asApiError(error).message)
    }
  }
  const changePerPage = (value: string) => {
    const copy = new URLSearchParams(params)
    copy.delete('page')
    if (value === String(pageSizes[0])) copy.delete('per_page')
    else copy.set('per_page', value)
    setParams(copy)
  }

  return (
    <div className="stack">
      <div className="page-head">
        <h1>Cars</h1>
        {profile?.permissions.includes('car.write') && (
          <Link className="btn btn-primary" to="/cars/new">
            New car
          </Link>
        )}
      </div>
      <form className="filters" role="search" aria-label="Filter the cars" onSubmit={apply} noValidate>
        <TextField label="Search by name or plate" type="search" value={draftQ} onChange={(event) => setDraftQ(event.target.value)} />
        <SelectField
          label="Type"
          value={draftCategory}
          onChange={(event) => {
            setDraftCategory(event.target.value)
            applyWith({ category: event.target.value })
          }}
          options={[{ value: '', label: 'All' }, ...optionsOf(categoryLabels)]}
        />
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
          ...(category in categoryLabels ? [{ label: `Type: ${categoryLabels[category]}`, onRemove: () => removeFilter('category') }] : []),
          ...(status ? [{ label: `Status: ${status === 'active' ? 'Active' : 'Inactive'}`, onRemove: () => removeFilter('status') }] : []),
        ]}
        onClear={() => setParams(new URLSearchParams())}
      />

      <ErrorDialog message={problem} onClose={() => setProblem(null)} />
      <NoticeDialog message={notice} onClose={() => setNotice(null)} />
      {state.status === 'loading' && (
        <div className="panel skeleton" role="status">
          <span className="visually-hidden">Loading cars</span>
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
          <p>{q || status || category ? 'No car matches these filters.' : 'There are no cars yet.'}</p>
        </div>
      )}
      {state.status === 'ready' && state.data.data.length > 0 && (
        <>
          <div className="list-head">
            {selected.length > 0 ? (
              <SelectionBar count={selected.length} onClear={() => setSelected([])} onDelete={() => setConfirming(true)} />
            ) : (
              <p className="muted" aria-live="polite">
                {state.data.meta.total} {state.data.meta.total === 1 ? 'car' : 'cars'}
              </p>
            )}
            <SelectField label="Per page" value={String(perPage)} onChange={(event) => changePerPage(event.target.value)} options={pageSizes.map((size) => ({ value: String(size), label: String(size) }))} />
          </div>
          <div className="table-wrap" role="region" aria-label="Cars" tabIndex={0}>
            <table className="table">
              <caption className="visually-hidden">Cars, newest first</caption>
              <thead>
                <tr>
                  {canWrite && (
                    <th scope="col" className="cell-check">
                      <label className="choice">
                        <input ref={allBox} type="checkbox" checked={allSelected} onChange={toggleAll} aria-label="Select all cars on this page" />
                      </label>
                    </th>
                  )}
                  <th scope="col">Car</th>
                  <th scope="col">Type</th>
                  <th scope="col" className="num">
                    Price per day
                  </th>
                  <th scope="col" className="num">
                    Driver per day
                  </th>
                  <th scope="col">Active</th>
                  <th scope="col" className="cell-actions">
                    <span className="visually-hidden">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {state.data.data.map((original) => {
                  const car = changed[original.id] ?? original
                  return (
                  <tr key={car.id} data-selected={selected.includes(car.id) || undefined}>
                    {canWrite && (
                      <td className="cell-check">
                        <label className="choice">
                          <input type="checkbox" checked={selected.includes(car.id)} onChange={() => toggle(car.id)} aria-label={`Select ${car.brand} ${car.model} ${car.year}`} />
                        </label>
                      </td>
                    )}
                    <th scope="row" className="cell-name">
                      <Link to={`/cars/${car.slug}`}>
                        {car.brand} {car.model} {car.year}
                      </Link>
                      <span className="sub mono">{car.plate_number}</span>
                    </th>
                    <td className="nowrap">
                      {categoryLabels[car.category] ?? car.category}
                      <span className="sub">
                        {car.seats} seats, {car.transmission}
                      </span>
                    </td>
                    <td className="num">{formatRupiah(car.daily_rate)}</td>
                    <td className="num">{car.driver_daily_fee > 0 ? formatRupiah(car.driver_daily_fee) : <span className="muted">None</span>}</td>
                    <td className="nowrap">
                      {canWrite ? (
                        <RowSwitch name={`${car.brand} ${car.model} ${car.year} on or off`} checked={car.status === 'active'} onToggle={(next) => switchCar(car, next)} />
                      ) : (
                        <span className={`status status-${car.status === 'active' ? 'success' : 'neutral'}`}>{car.status === 'active' ? 'Active' : 'Inactive'}</span>
                      )}
                    </td>
                    <td className="cell-actions">
                      <RowMenu
                        label={`Actions for ${car.brand} ${car.model} ${car.year}`}
                        actions={[
                          { label: canWrite ? 'Edit' : 'View', icon: canWrite ? 'edit' : 'view', to: `/cars/${car.slug}` },
                          ...(canWrite ? [{ label: 'Delete', icon: 'trash' as const, danger: true, onSelect: () => (setSelected([car.id]), setConfirming(true)) }] : []),
                        ]}
                      />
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
        <ConfirmDelete
          one="car"
          many="cars"
          names={chosen.map((row) => `${row.brand} ${row.model} ${row.year}`)}
          note="Their photos, maintenance days and any promotion made only for them go with them. This cannot be undone. A car that bookings used is kept, and you can switch it off instead."
          busy={deleting}
          onConfirm={() => void confirmDelete()}
          onClose={() => setConfirming(false)}
        />
      )}
    </div>
  )
}
