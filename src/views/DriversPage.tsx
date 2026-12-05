import { useEffect, useState, type FormEvent } from 'react'
import { Link, useLocation, useSearchParams } from 'react-router-dom'
import { asApiError } from '../api/errors'
import { deleteDrivers, listDrivers, updateDriver, type Driver, type DriverFilters } from '../api/queries'
import { useAuth } from '../auth/AuthContext'
import { ActiveFilters } from '../components/ActiveFilters'
import { Alert } from '../components/Alert'
import { ConfirmDelete } from '../components/ConfirmDelete'
import { ErrorDialog } from '../components/ErrorDialog'
import { SelectField } from '../components/Fields'
import { NoticeDialog } from '../components/NoticeDialog'
import { Pager } from '../components/Pager'
import { RowMenu } from '../components/RowMenu'
import { RowSwitch } from '../components/RowSwitch'
import { SelectionBar } from '../components/SelectionBar'
import { TextField } from '../components/TextField'
import { formatRupiah } from '../lib/format'
import { useResource } from '../lib/useResource'
import { useSelection } from '../lib/useSelection'
import { usePage } from '../lib/usePage'

const pageSizes = [20, 50, 100]

export function DriversPage() {
  usePage('Drivers')
  const { profile } = useAuth()
  const canWrite = Boolean(profile?.permissions.includes('driver.write'))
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
  }, [key])

  const filters: DriverFilters = { page, per_page: perPage }
  if (q) filters.q = q
  if (status === 'active' || status === 'inactive') filters.status = status
  const { state, reload } = useResource((signal) => listDrivers(filters, signal), [key])
  const [changed, setChanged] = useState<Record<string, Driver>>({})
  const [problem, setProblem] = useState<string | null>(null)
  const location = useLocation()
  const [notice, setNotice] = useState<string | null>((location.state as { notice?: string } | null)?.notice ?? null)
  const [confirming, setConfirming] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const rows = state.status === 'ready' ? state.data.data : []
  const { selected, setSelected, allBox, allSelected, chosen, toggle, toggleAll } = useSelection(rows)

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
      const { data } = await deleteDrivers(chosen.map((row) => row.id))
      const kept = chosen.filter((row) => data.skipped.includes(row.id))
      setNotice(
        `${data.deleted.length} ${data.deleted.length === 1 ? 'driver' : 'drivers'} deleted.` +
          (kept.length ? ` Kept because bookings used them: ${kept.map((row) => row.full_name).join(', ')}. Switch them off instead.` : ''),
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
  const switchTo = async (driver: Driver, next: 'active' | 'inactive') => {
    setProblem(null)
    try {
      const result = await updateDriver(driver.id, { status: next })
      setChanged((current) => ({ ...current, [driver.id]: result.data }))
    } catch (error) {
      setProblem(asApiError(error).message)
    }
  }

  return (
    <div className="stack">
      <div className="page-head">
        <h1>Drivers</h1>
        {canWrite && (
          <Link className="btn btn-primary" to="/drivers/new">
            New driver
          </Link>
        )}
      </div>
      <form className="filters" role="search" aria-label="Filter the drivers" onSubmit={apply} noValidate>
        <TextField label="Search by name or license" type="search" value={draftQ} onChange={(event) => setDraftQ(event.target.value)} />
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
          <span className="visually-hidden">Loading drivers</span>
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
          <p>{q || status ? 'No driver matches these filters.' : 'There are no drivers yet.'}</p>
        </div>
      )}
      {state.status === 'ready' && state.data.data.length > 0 && (
        <>
          <div className="list-head">
            <p className="muted" aria-live="polite">
                {state.data.meta.total} {state.data.meta.total === 1 ? 'driver' : 'drivers'}
            </p>
            {selected.length > 0 && <SelectionBar count={selected.length} onClear={() => setSelected([])} onDelete={() => setConfirming(true)} />}
            <SelectField label="Per page" value={String(perPage)} onChange={(event) => changePerPage(event.target.value)} options={pageSizes.map((size) => ({ value: String(size), label: String(size) }))} />
          </div>
          <div className="table-wrap" role="region" aria-label="Drivers" tabIndex={0}>
            <table className="table">
              <caption className="visually-hidden">Drivers, newest first</caption>
              <thead>
                <tr>
                  {canWrite && (
                    <th scope="col" className="cell-check">
                      <label className="choice">
                        <input ref={allBox} type="checkbox" checked={allSelected} onChange={toggleAll} aria-label="Select all drivers on this page" />
                      </label>
                    </th>
                  )}
                  <th scope="col">Driver</th>
                  <th scope="col">Phone</th>
                  <th scope="col">Active</th>
                  <th scope="col" className="cell-actions">
                    <span className="visually-hidden">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {state.data.data.map((original) => {
                  const driver = changed[original.id] ?? original
                  const active = driver.status === 'active'
                  return (
                    <tr key={driver.id} data-selected={selected.includes(driver.id) || undefined}>
                      {canWrite && (
                        <td className="cell-check">
                          <label className="choice">
                            <input type="checkbox" checked={selected.includes(driver.id)} onChange={() => toggle(driver.id)} aria-label={`Select ${driver.full_name}`} />
                          </label>
                        </td>
                      )}
                      <th scope="row" className="cell-name">
                        <Link to={`/drivers/${driver.id}`}>{driver.full_name}</Link>
                        <span className="sub mono">{driver.license_number}</span>
                        {typeof (driver as Driver & { daily_wage?: number | null }).daily_wage === 'number' && (
                          <span className="sub">Wage: {formatRupiah((driver as Driver & { daily_wage?: number | null }).daily_wage ?? 0)}/day</span>
                        )}
                        {!driver.complete && <span className="sub">Not assigned: details or photos missing</span>}
                      </th>
                      <td className="nowrap">{driver.phone}</td>
                      <td className="nowrap">
                        {canWrite ? (
                          <RowSwitch name={`${driver.full_name} on or off`} checked={active} onToggle={(next) => switchTo(driver, next ? 'active' : 'inactive')} />
                        ) : (
                          <span className={`status status-${active ? 'success' : 'neutral'}`}>{active ? 'Active' : 'Inactive'}</span>
                        )}
                      </td>
                      <td className="cell-actions">
                        <RowMenu
                          label={`Actions for ${driver.full_name}`}
                          actions={[
                            { label: canWrite ? 'Edit' : 'View', icon: canWrite ? 'edit' : 'view', to: `/drivers/${driver.id}` },
                            ...(canWrite
                              ? [
                                  { label: 'Delete', icon: 'trash' as const, danger: true, onSelect: () => (setSelected([driver.id]), setConfirming(true)) },
                                ]
                              : []),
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
          one="driver"
          many="drivers"
          names={chosen.map((row) => row.full_name)}
          note="Their license and KTP photos and their leave days are deleted too. This cannot be undone. A driver that bookings used is kept, and you can switch them off instead."
          busy={deleting}
          onConfirm={() => void confirmDelete()}
          onClose={() => setConfirming(false)}
        />
      )}
    </div>
  )
}
