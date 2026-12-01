import { useState, type FormEvent } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import { ApiError, asApiError } from '../api/errors'
import { createCar, createMaintenance, deleteCar, deleteCarPhoto, deleteMaintenance, getCar, listMaintenance, updateCar, uploadCarPhoto, type Car, type CarDetail, type CarPhoto, type CarRequest, type MaintenanceBlock } from '../api/queries'
import { useAuth } from '../auth/AuthContext'
import { Alert } from '../components/Alert'
import { NoticeDialog } from '../components/NoticeDialog'
import { ErrorDialog } from '../components/ErrorDialog'
import { Button } from '../components/Button'
import { DateRangeFields } from '../components/DateRange'
import { Dialog } from '../components/Dialog'
import { SelectField, TextAreaField } from '../components/Fields'
import { Switch } from '../components/Switch'
import { TextField } from '../components/TextField'
import { categoryLabels, fuelLabels, optionsOf, transmissionLabels } from '../lib/car'
import { formatDate, formatRupiah } from '../lib/format'
import { fieldErrorsOf, focusInvalid } from '../lib/fieldErrors'
import { useResource } from '../lib/useResource'
import { usePage } from '../lib/usePage'

type Draft = {
  plate_number: string
  brand: string
  model: string
  year: string
  category: string
  transmission: string
  seats: string
  fuel_type: string
  daily_rate: string
  driver_daily_fee: string
  description: string
  status: string
}

const blank: Draft = { plate_number: '', brand: '', model: '', year: String(new Date().getFullYear()), category: 'city', transmission: 'manual', seats: '', fuel_type: 'petrol', daily_rate: '', driver_daily_fee: '', description: '', status: 'active' }

const maxMoney = 100000000

const invalid = (message: string, field?: string) => new ApiError(0, 'invalid', message, field)

function draftOf(car: Car): Draft {
  return {
    plate_number: car.plate_number,
    brand: car.brand,
    model: car.model,
    year: String(car.year),
    category: car.category,
    transmission: car.transmission,
    seats: String(car.seats),
    fuel_type: car.fuel_type,
    daily_rate: String(car.daily_rate),
    driver_daily_fee: car.driver_daily_fee > 0 ? String(car.driver_daily_fee) : '',
    description: car.description ?? '',
    status: car.status,
  }
}

function whole(text: string, label: string, min: number, max: number, field: string): number {
  const value = text.trim().replace(/[.\s]/g, '')
  if (!/^\d+$/.test(value) || Number(value) < min || Number(value) > max) throw invalid(`${label} must be a whole number from ${min} to ${max.toLocaleString('id-ID')}.`, field)
  return Number(value)
}

function bodyOf(draft: Draft): CarRequest {
  const plate = draft.plate_number.trim()
  const brand = draft.brand.trim()
  const model = draft.model.trim()
  if (brand === '') throw invalid('Enter the brand.', 'brand')
  if (model === '') throw invalid('Enter the model.', 'model')
  if (plate === '') throw invalid('Enter the plate number.', 'plate_number')
  if (plate.length > 15) throw invalid('The plate number can be at most 15 characters.', 'plate_number')
  return {
    plate_number: plate,
    brand,
    model,
    year: whole(draft.year, 'The year', 1990, 2100, 'year'),
    category: draft.category as CarRequest['category'],
    transmission: draft.transmission as CarRequest['transmission'],
    seats: whole(draft.seats, 'The number of seats', 1, 20, 'seats'),
    fuel_type: draft.fuel_type as CarRequest['fuel_type'],
    daily_rate: whole(draft.daily_rate, 'The price per day', 0, maxMoney, 'daily_rate'),
    driver_daily_fee: draft.driver_daily_fee.trim() === '' ? 0 : whole(draft.driver_daily_fee, 'The driver fee per day', 0, maxMoney, 'driver_daily_fee'),
    description: draft.description.trim() || undefined,
    status: draft.status as CarRequest['status'],
  }
}

export function CarPage() {
  const { id } = useParams()
  return id === undefined ? <Editor car={null} /> : <Loader id={id} />
}

function Loader({ id }: { id: string }) {
  const { state, reload } = useResource((signal) => getCar(id, signal), [id])
  if (state.status === 'loading') return <p role="status">Loading the car</p>
  if (state.status === 'error') {
    return (
      <div className="stack">
        <Link className="back-link" to="/cars">
          Cars
        </Link>
        <h1>{state.error.status === 404 ? 'Car not found' : 'The car could not be loaded'}</h1>
        <Alert kind="error">{state.error.message}</Alert>
        {state.error.status !== 404 && (
          <button type="button" className="btn" onClick={reload}>
            Try again
          </button>
        )}
      </div>
    )
  }
  return <Editor key={state.data.data.id} car={state.data.data} />
}

function Editor({ car: initial }: { car: CarDetail | null }) {
  const { profile } = useAuth()
  const can = (permission: string) => Boolean(profile?.permissions.includes(permission))
  usePage(initial ? `${initial.brand} ${initial.model}` : 'New car')
  const navigate = useNavigate()
  const location = useLocation()
  const [car, setCar] = useState<CarDetail | null>(initial)
  const [draft, setDraft] = useState<Draft>(initial ? draftOf(initial) : blank)
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState<string | null>(null)
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})
  const [notice, setNotice] = useState<string | null>((location.state as { notice?: string } | null)?.notice ?? null)
  const set = (name: keyof Draft, value: string) => {
    setDraft({ ...draft, [name]: value })
    if (fieldErrors[name]) setFieldErrors({ ...fieldErrors, [name]: '' })
  }
  const editable = can('car.write')

  const save = async (event: FormEvent<HTMLFormElement>) => {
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
    let body
    try {
      body = bodyOf(draft)
    } catch (error) {
      fail(error)
      return
    }
    setBusy(true)
    try {
      if (car) {
        const result = await updateCar(car.id, body)
        setCar({ ...car, ...result.data })
        setDraft(draftOf(result.data))
        setNotice('Car saved.')
      } else {
        const result = await createCar(body)
        navigate(`/cars/${result.data.slug}`, { replace: true, state: { notice: 'Car added. You can add photos for it below.' } })
      }
    } catch (error) {
      fail(error)
    } finally {
      setBusy(false)
    }
  }

  const [confirmingDelete, setConfirmingDelete] = useState(false)
  const removeCar = async () => {
    if (!car) return
    setBusy(true)
    setProblem(null)
    try {
      await deleteCar(car.id)
      navigate('/cars', { state: { notice: `${car.brand} ${car.model} ${car.year} deleted.` } })
    } catch (error) {
      setProblem(asApiError(error).message)
      setConfirmingDelete(false)
      setBusy(false)
    }
  }

  const switchStatus = async (next: boolean) => {
    const status = next ? 'active' : 'inactive'
    if (!car) {
      set('status', status)
      return
    }
    setNotice(null)
    setProblem(null)
    setBusy(true)
    try {
      const result = await updateCar(car.id, { status })
      setCar({ ...car, ...result.data })
      setDraft((current) => ({ ...current, status: result.data.status }))
      setNotice(next ? 'The car is offered for rent again.' : 'The car is switched off and no longer shows on the storefront.')
    } catch (error) {
      setProblem(asApiError(error).message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="stack">
      <Link className="back-link" to="/cars">
        Cars
      </Link>
      <div className="page-head">
        <h1>{car ? `${car.brand} ${car.model} ${car.year}` : 'New car'}</h1>
        {editable ? (
          <Switch name="Offered for rent on the storefront" labels={['Active', 'Inactive']} checked={draft.status === 'active'} disabled={busy} onChange={(next) => void switchStatus(next)} />
        ) : (
          <span className={`status status-${draft.status === 'active' ? 'success' : 'neutral'}`}>{draft.status === 'active' ? 'Active' : 'Inactive'}</span>
        )}
      </div>
      <NoticeDialog message={notice} onClose={() => setNotice(null)} />
      <ErrorDialog message={problem} onClose={() => setProblem(null)} />

      <form className="panel stack" onSubmit={save} noValidate>
        <h2>Car</h2>
        <fieldset className="plain-fieldset" disabled={!editable}>
          <div className="form-columns">
            <TextField label="Brand" name="brand" error={fieldErrors.brand || undefined} value={draft.brand} maxLength={60} onChange={(event) => set('brand', event.target.value)} />
            <TextField label="Model" name="model" error={fieldErrors.model || undefined} value={draft.model} maxLength={60} onChange={(event) => set('model', event.target.value)} />
            <TextField label="Year" name="year" error={fieldErrors.year || undefined} inputMode="numeric" value={draft.year} onChange={(event) => set('year', event.target.value)} />
            <TextField label="Plate number" name="plate_number" error={fieldErrors.plate_number || undefined} value={draft.plate_number} maxLength={15} onChange={(event) => set('plate_number', event.target.value)} />
            <SelectField label="Type" value={draft.category} onChange={(event) => set('category', event.target.value)} options={optionsOf(categoryLabels)} />
            <SelectField label="Transmission" value={draft.transmission} onChange={(event) => set('transmission', event.target.value)} options={optionsOf(transmissionLabels)} />
            <TextField label="Seats" name="seats" error={fieldErrors.seats || undefined} inputMode="numeric" value={draft.seats} onChange={(event) => set('seats', event.target.value)} />
            <SelectField label="Fuel" value={draft.fuel_type} onChange={(event) => set('fuel_type', event.target.value)} options={optionsOf(fuelLabels)} />
          </div>
        </fieldset>
        <h2>Price</h2>
        <fieldset className="plain-fieldset" disabled={!editable}>
          <div className="form-columns">
            <TextField label="Price per day (Rp)" name="daily_rate" error={fieldErrors.daily_rate || undefined} inputMode="numeric" value={draft.daily_rate} onChange={(event) => set('daily_rate', event.target.value)} />
            <TextField label="Driver per day (Rp, optional)" name="driver_daily_fee" error={fieldErrors.driver_daily_fee || undefined} inputMode="numeric" value={draft.driver_daily_fee} onChange={(event) => set('driver_daily_fee', event.target.value)} />
          </div>
          {draft.daily_rate.trim() !== '' && /^\d+$/.test(draft.daily_rate.trim()) && <p className="price-summary muted">Customers see {formatRupiah(Number(draft.daily_rate.trim()))} a day{draft.driver_daily_fee.trim() !== '' && /^\d+$/.test(draft.driver_daily_fee.trim()) ? `, or ${formatRupiah(Number(draft.daily_rate.trim()) + Number(draft.driver_daily_fee.trim()))} with a driver` : ''}.</p>}
        </fieldset>
        <fieldset className="plain-fieldset" disabled={!editable}>
          <TextAreaField label="Description (optional)" maxLength={2000} hint="Shown on the car's page on the storefront." value={draft.description} onChange={(event) => set('description', event.target.value)} />
        </fieldset>
        {editable && (
          <div className="save-bar">
            <Link className="btn btn-plain" to="/cars">
              Cancel
            </Link>
            <Button type="submit" className="btn btn-primary" busy={busy}>
              {car ? 'Save car' : 'Add car'}
            </Button>
          </div>
        )}
      </form>

      {car ? (
        <>
          <PhotosPanel car={car} editable={editable} onChange={(photos) => setCar({ ...car, photos })} />
          <MaintenancePanel car={car} editable={can('maintenance.write')} />
          {editable && (
            <section className="panel stack" aria-labelledby="delete-title">
              <h2 id="delete-title">Delete this car</h2>
              <p className="muted">A car that no booking used can be deleted, with its photos and maintenance days. If bookings used it, switch it off instead.</p>
              <div className="save-bar">
                <button type="button" className="btn btn-danger" onClick={() => setConfirmingDelete(true)}>
                  Delete car
                </button>
              </div>
            </section>
          )}
          {confirmingDelete && (
            <Dialog title={`Delete ${car.brand} ${car.model} ${car.year}?`} onClose={() => setConfirmingDelete(false)}>
              <p>Its photos, maintenance days and any promotion made only for it go with it. This cannot be undone.</p>
              <div className="dialog-actions">
                <button type="button" className="btn btn-plain" onClick={() => setConfirmingDelete(false)}>
                  Keep it
                </button>
                <Button type="button" className="btn btn-danger" busy={busy} onClick={() => void removeCar()}>
                  Delete car
                </Button>
              </div>
            </Dialog>
          )}
        </>
      ) : (
        <p className="muted">Add the car first; then you can add its photos and block it for maintenance.</p>
      )}
    </div>
  )
}

const maxPhotoBytes = 5 * 1024 * 1024
const photoTypes = ['image/jpeg', 'image/png', 'image/webp']

function PhotosPanel({ car, editable, onChange }: { car: CarDetail; editable: boolean; onChange: (photos: CarPhoto[]) => void }) {
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [removing, setRemoving] = useState<CarPhoto | null>(null)

  const choose = async (files: FileList | null) => {
    setNotice(null)
    setProblem(null)
    const chosen = Array.from(files ?? [])
    if (chosen.length === 0) return
    const wrong = chosen.find((file) => !photoTypes.includes(file.type) || file.size > maxPhotoBytes)
    if (wrong) {
      setProblem(`${wrong.name}: choose a JPG, PNG or WebP image of 5 MB or less.`)
      return
    }
    setBusy(true)
    let photos = car.photos
    try {
      for (const file of chosen) {
        const result = await uploadCarPhoto(car.id, file)
        photos = [...photos, result.data]
        onChange(photos)
      }
      setNotice(chosen.length === 1 ? 'Photo added.' : `${chosen.length} photos added.`)
    } catch (error) {
      setProblem(asApiError(error).message)
    } finally {
      setBusy(false)
    }
  }

  const remove = async () => {
    if (!removing) return
    setBusy(true)
    setProblem(null)
    try {
      await deleteCarPhoto(car.id, removing.id)
      onChange(car.photos.filter((photo) => photo.id !== removing.id))
      setNotice('Photo removed.')
    } catch (error) {
      setProblem(asApiError(error).message)
    } finally {
      setBusy(false)
      setRemoving(null)
    }
  }

  return (
    <section className="panel stack" aria-labelledby="photos-title">
      <h2 id="photos-title">Photos</h2>
      <p className="muted">The first photo is the one customers see in the list. Add the front, the side, the rear and the inside. JPG, PNG or WebP, up to 5 MB each.</p>
      <NoticeDialog message={notice} onClose={() => setNotice(null)} />
      <ErrorDialog message={problem} onClose={() => setProblem(null)} />
      {car.photos.length === 0 && <p className="muted">This car has no photos yet.</p>}
      {car.photos.length > 0 && (
        <ul className="photo-grid">
          {car.photos.map((photo, index) => (
            <li key={photo.id}>
              <img src={photo.url} alt={`${car.brand} ${car.model}, photo ${index + 1}`} loading="lazy" />
              <div className="photo-foot">
                {index === 0 && <span className="status status-neutral">Main photo</span>}
                {editable && (
                  <button type="button" className="btn btn-plain" disabled={busy} onClick={() => setRemoving(photo)}>
                    Remove <span className="visually-hidden">photo {index + 1}</span>
                  </button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
      {editable && (
        <div className="image-actions">
          <label className="btn file-button">
            Add photos
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              multiple
              disabled={busy}
              onChange={(event) => {
                void choose(event.target.files)
                event.target.value = ''
              }}
            />
          </label>
          {busy && (
            <span className="muted" role="status">
              Working
            </span>
          )}
        </div>
      )}
      {removing && (
        <Dialog title="Remove this photo?" onClose={() => setRemoving(null)}>
          <img className="photo-confirm" src={removing.url} alt="The photo to remove" />
          <p>Customers will no longer see it. This cannot be undone.</p>
          <div className="dialog-actions">
            <button type="button" className="btn btn-plain" onClick={() => setRemoving(null)}>
              Keep it
            </button>
            <Button type="button" className="btn btn-danger" busy={busy} onClick={() => void remove()}>
              Remove photo
            </Button>
          </div>
        </Dialog>
      )}
    </section>
  )
}

function MaintenancePanel({ car, editable }: { car: CarDetail; editable: boolean }) {
  const { state, reload } = useResource((signal) => listMaintenance(car.id, signal), [car.id])
  const [start, setStart] = useState('')
  const [end, setEnd] = useState('')
  const [reason, setReason] = useState('')
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [removing, setRemoving] = useState<MaintenanceBlock | null>(null)

  const add = async (event: FormEvent) => {
    event.preventDefault()
    setNotice(null)
    setProblem(null)
    if (!start || !end || end <= start) {
      setProblem('Pick the first day and the day the car is back. The last day is not included.')
      return
    }
    setBusy(true)
    try {
      await createMaintenance(car.id, { start_date: start, end_date: end, reason: reason.trim() || undefined })
      setStart('')
      setEnd('')
      setReason('')
      setNotice('The car is blocked for those days.')
      reload()
    } catch (error) {
      setProblem(asApiError(error).message)
    } finally {
      setBusy(false)
    }
  }

  const remove = async () => {
    if (!removing) return
    setBusy(true)
    setProblem(null)
    try {
      await deleteMaintenance(car.id, removing.id)
      setNotice('The block is removed. The car can be booked on those days again.')
      reload()
    } catch (error) {
      setProblem(asApiError(error).message)
    } finally {
      setBusy(false)
      setRemoving(null)
    }
  }

  return (
    <section className="panel stack" aria-labelledby="maintenance-title">
      <h2 id="maintenance-title">Maintenance</h2>
      <p className="muted">Days the car is in the workshop. It cannot be booked on them, and a block is refused while a booking already covers those days.</p>
      <NoticeDialog message={notice} onClose={() => setNotice(null)} />
      <ErrorDialog message={problem} onClose={() => setProblem(null)} />
      {state.status === 'loading' && <p role="status">Loading the maintenance days</p>}
      {state.status === 'error' && (
        <div className="stack">
          <Alert kind="error">{state.error.message}</Alert>
          <button type="button" className="btn" onClick={reload}>
            Try again
          </button>
        </div>
      )}
      {state.status === 'ready' && state.data.data.length === 0 && <p className="muted">No maintenance is planned.</p>}
      {state.status === 'ready' && state.data.data.length > 0 && (
        <ul className="queue block-list">
          {state.data.data.map((block) => (
            <li key={block.id}>
              <span className="block-row">
                <span className="queue-main">
                  <strong>
                    {formatDate(block.start_date)} to {formatDate(block.end_date)}
                  </strong>
                  <span className="sub">{block.reason ?? 'No reason given'}</span>
                </span>
                {editable && (
                  <button type="button" className="btn btn-plain" disabled={busy} onClick={() => setRemoving(block)}>
                    Remove <span className="visually-hidden">the block from {formatDate(block.start_date)}</span>
                  </button>
                )}
              </span>
            </li>
          ))}
        </ul>
      )}
      {editable && (
        <form className="stack" onSubmit={add} noValidate>
          <h3>Block days</h3>
          <div className="form-columns">
            <DateRangeFields
              startLabel="First day"
              endLabel="Back in service on"
              start={start}
              end={end}
              onStart={(value) => {
                setStart(value)
                if (end && end <= value) setEnd('')
              }}
              onEnd={setEnd}
              onPick={(from, to) => {
                setStart(from)
                setEnd(to)
              }}
            />
            <TextField label="Reason (optional)" maxLength={500} value={reason} onChange={(event) => setReason(event.target.value)} />
          </div>
          <div className="save-bar">
            <Button type="submit" className="btn btn-primary" busy={busy}>
              Block these days
            </Button>
          </div>
        </form>
      )}
      {removing && (
        <Dialog title="Remove this maintenance block?" onClose={() => setRemoving(null)}>
          <p>
            {formatDate(removing.start_date)} to {formatDate(removing.end_date)}. Customers can book the car on those days again.
          </p>
          <div className="dialog-actions">
            <button type="button" className="btn btn-plain" onClick={() => setRemoving(null)}>
              Keep it
            </button>
            <Button type="button" className="btn btn-danger" busy={busy} onClick={() => void remove()}>
              Remove block
            </Button>
          </div>
        </Dialog>
      )}
    </section>
  )
}
