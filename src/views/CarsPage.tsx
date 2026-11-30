import { useEffect, useState, type FormEvent } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { listCars, type CarFilters } from '../api/queries'
import { useAuth } from '../auth/AuthContext'
import { Alert } from '../components/Alert'
import { SelectField } from '../components/Fields'
import { Pager } from '../components/Pager'
import { TextField } from '../components/TextField'
import { categoryLabels, optionsOf } from '../lib/car'
import { formatRupiah } from '../lib/format'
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
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])

  const filters: CarFilters = { page, per_page: perPage }
  if (q) filters.q = q
  if (status === 'active' || status === 'inactive') filters.status = status
  if (category in categoryLabels) filters.category = category as CarFilters['category']
  const { state, reload } = useResource((signal) => listCars(filters, signal), [key])

  const apply = (event: FormEvent) => {
    event.preventDefault()
    const next = new URLSearchParams()
    if (draftQ.trim()) next.set('q', draftQ.trim())
    if (draftStatus) next.set('status', draftStatus)
    if (draftCategory) next.set('category', draftCategory)
    setParams(next)
  }
  const goTo = (next: number) => {
    const copy = new URLSearchParams(params)
    if (next > 1) copy.set('page', String(next))
    else copy.delete('page')
    setParams(copy)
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
      <form className="panel toolbar-inline" onSubmit={apply} noValidate>
        <TextField label="Search by name or plate" type="search" value={draftQ} onChange={(event) => setDraftQ(event.target.value)} />
        <SelectField label="Type" value={draftCategory} onChange={(event) => setDraftCategory(event.target.value)} options={[{ value: '', label: 'All' }, ...optionsOf(categoryLabels)]} />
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
            <p className="muted" aria-live="polite">
              {state.data.meta.total} {state.data.meta.total === 1 ? 'car' : 'cars'}
            </p>
            <SelectField label="Per page" value={String(perPage)} onChange={(event) => changePerPage(event.target.value)} options={pageSizes.map((size) => ({ value: String(size), label: String(size) }))} />
          </div>
          <div className="table-wrap" role="region" aria-label="Cars" tabIndex={0}>
            <table className="table">
              <caption className="visually-hidden">Cars, newest first</caption>
              <thead>
                <tr>
                  <th scope="col">Car</th>
                  <th scope="col">Type</th>
                  <th scope="col" className="num">
                    Price per day
                  </th>
                  <th scope="col" className="num">
                    Driver per day
                  </th>
                  <th scope="col">Status</th>
                </tr>
              </thead>
              <tbody>
                {state.data.data.map((car) => (
                  <tr key={car.id}>
                    <th scope="row" className="cell-name">
                      <Link to={`/cars/${car.slug}`}>
                        {car.brand} {car.model} {car.year}
                      </Link>
                      <span className="sub mono">{car.plate_number}</span>
                    </th>
                    <td>
                      {categoryLabels[car.category] ?? car.category}
                      <span className="sub">
                        {car.seats} seats, {car.transmission}
                      </span>
                    </td>
                    <td className="num">{formatRupiah(car.daily_rate)}</td>
                    <td className="num">{car.driver_daily_fee > 0 ? formatRupiah(car.driver_daily_fee) : <span className="muted">None</span>}</td>
                    <td className="nowrap">
                      <span className={`status status-${car.status === 'active' ? 'success' : 'neutral'}`}>
                        <svg className="icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
                          <path d={car.status === 'active' ? 'M5 12l5 5 9-10' : 'M6 6l12 12M18 6L6 18'} />
                        </svg>
                        {car.status === 'active' ? 'Active' : 'Inactive'}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pager page={state.data.meta.page} perPage={state.data.meta.per_page} total={state.data.meta.total} onPage={goTo} />
        </>
      )}
    </div>
  )
}
