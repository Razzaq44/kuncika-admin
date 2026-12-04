import { useState, type ReactNode } from 'react'
import { ApiError, asApiError } from '../api/errors'
import { cancelBooking, completeBooking, listDrivers, reassignDriver, recordPickup, recordRefund, recordReturn, uploadPickupNote, type AdminBookingDetail } from '../api/queries'
import { formatNumber, formatRupiah } from '../lib/format'
import { useResource } from '../lib/useResource'
import { Alert } from './Alert'
import { ErrorDialog } from './ErrorDialog'
import { Button } from './Button'
import { Dialog } from './Dialog'
import { SelectField, TextAreaField } from './Fields'
import { PickupNotePicker } from './PickupNote'
import { TextField } from './TextField'

export type Outcome = (message: string) => void

type Props = { booking: AdminBookingDetail; canOverrideRefund?: boolean; onDone: Outcome; onClose: () => void }

type FormProps = { title: string; submitLabel: string; danger?: boolean; closeLabel?: string; onClose: () => void; onSubmit: () => Promise<void>; children: ReactNode }

const invalid = (message: string) => new ApiError(0, 'invalid', message)

function whole(text: string, label: string, min: number, max: number): number {
  const value = text.trim()
  if (!/^\d+$/.test(value)) throw invalid(`${label} must be a whole number.`)
  const number = Number(value)
  if (number < min || number > max) throw invalid(`${label} must be between ${formatNumber(min)} and ${formatNumber(max)}.`)
  return number
}

export function ActionForm({ title, submitLabel, danger = false, closeLabel = 'Close', onClose, onSubmit, children }: FormProps) {
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState<string | null>(null)

  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    setBusy(true)
    setProblem(null)
    try {
      await onSubmit()
    } catch (error) {
      setProblem(asApiError(error).message)
      setBusy(false)
    }
  }

  return (
    <Dialog title={title} onClose={onClose}>
      <form className="dialog-form" onSubmit={submit} noValidate>
        <ErrorDialog message={problem} onClose={() => setProblem(null)} />
        {children}
        <div className="dialog-actions">
          <button type="button" className="btn btn-plain" onClick={onClose}>
            {closeLabel}
          </button>
          <Button type="submit" className={danger ? 'btn btn-danger' : 'btn btn-primary'} busy={busy}>
            {submitLabel}
          </Button>
        </div>
      </form>
    </Dialog>
  )
}

export function paidAmount(booking: AdminBookingDetail): number {
  return booking.payments.filter((payment) => payment.status === 'paid').reduce((sum, payment) => sum + payment.gross_amount - payment.refund_amount, 0)
}

export function PickupDialog({ booking, onDone, onClose }: Props) {
  const [odometer, setOdometer] = useState('')
  const [fuel, setFuel] = useState('')
  const [notes, setNotes] = useState('')
  const [note, setNote] = useState<File | null>(null)
  const [received, setReceived] = useState(false)
  return (
    <ActionForm
      title={`Record the pickup of ${booking.code}`}
      submitLabel="Record pickup"
      onClose={onClose}
      onSubmit={async () => {
        const body = { odometer_km: whole(odometer, 'The odometer reading', 0, 2000000), fuel_level: whole(fuel, 'The fuel level', 0, 100), notes: notes.trim() || undefined }
        if (booking.deposit_due > 0 && !received) throw invalid(`Take the deposit of ${formatRupiah(booking.deposit_due)} and tick the box before recording the pickup.`)
        if (!note) throw invalid('Add the photo of the note signed by the renter.')
        await uploadPickupNote(booking.id, note)
        await recordPickup(booking.id, booking.deposit_due > 0 ? { ...body, deposit_amount: booking.deposit_due } : body)
        onDone('Pickup recorded. The booking is now picked up.')
      }}
    >
      <TextField label="Odometer (km)" inputMode="numeric" value={odometer} onChange={(event) => setOdometer(event.target.value)} />
      <TextField label="Fuel level (%)" inputMode="numeric" hint="0 is empty, 100 is full." value={fuel} onChange={(event) => setFuel(event.target.value)} />
      <TextAreaField label="Notes (optional)" value={notes} maxLength={1000} onChange={(event) => setNotes(event.target.value)} />
      {booking.deposit_due > 0 && (
        <div className="stack-small">
          <p className="consequence">Not a member: collect a deposit of {formatRupiah(booking.deposit_due)}.</p>
          <label className="choice">
            <input type="checkbox" checked={received} onChange={(event) => setReceived(event.target.checked)} />
            I have received the deposit
          </label>
        </div>
      )}
      <PickupNotePicker picked={note} onPick={setNote} />
    </ActionForm>
  )
}

export function ReturnDialog({ booking, onDone, onClose }: Props) {
  const pickup = booking.handovers.find((handover) => handover.kind === 'pickup')
  const [odometer, setOdometer] = useState('')
  const [fuel, setFuel] = useState('')
  const [lateDays, setLateDays] = useState('0')
  const [overtimeFee, setOvertimeFee] = useState('0')
  const [notes, setNotes] = useState('')
  const deposit = pickup?.deposit_amount ?? 0
  const [givenBack, setGivenBack] = useState(String(deposit))
  const [depositNote, setDepositNote] = useState('')
  const kept = /^\d+$/.test(givenBack.trim()) ? Math.max(0, deposit - Number(givenBack)) : 0
  const days = /^\d+$/.test(lateDays.trim()) ? Math.min(Number(lateDays), 365) : 0
  const lateFee = Math.floor(days * 1.5 * (booking.daily_rate + booking.driver_daily_fee))
  const withDriver = booking.rental_type === 'with_driver'
  const overtime = withDriver && /^\d+$/.test(overtimeFee.trim()) ? Math.min(Number(overtimeFee), 100000000) : 0
  return (
    <ActionForm
      title={`Record the return of ${booking.code}`}
      submitLabel="Record return"
      onClose={onClose}
      onSubmit={async () => {
        const reading = whole(odometer, 'The odometer reading', pickup?.odometer_km ?? 0, 2000000)
        const driverOvertime = withDriver && overtimeFee.trim() !== '' ? whole(overtimeFee, 'The driver overtime fee', 0, 100000000) : 0
        const body = {
          odometer_km: reading,
          fuel_level: whole(fuel, 'The fuel level', 0, 100),
          late_days: whole(lateDays, 'The late days', 0, 365),
          ...(driverOvertime > 0 ? { driver_overtime_fee: driverOvertime } : {}),
          notes: notes.trim() || undefined,
        } as Parameters<typeof recordReturn>[1]
        if (deposit > 0) {
          const returned = whole(givenBack, 'The deposit given back', 0, deposit)
          if (returned < deposit && !depositNote.trim()) throw invalid('Write why part of the deposit is kept.')
          await recordReturn(booking.id, { ...body, deposit_returned: returned, deposit_note: returned < deposit ? depositNote.trim() : undefined })
        } else await recordReturn(booking.id, body)
        const extra = lateFee + driverOvertime
        onDone(extra > 0 ? `Return recorded. Extra fee ${formatRupiah(extra)}, paid on the spot.` : 'Return recorded. The booking is now returned.')
      }}
    >
      <TextField label="Odometer (km)" inputMode="numeric" hint={pickup ? `At pickup: ${formatNumber(pickup.odometer_km)} km. The reading cannot be lower.` : undefined} value={odometer} onChange={(event) => setOdometer(event.target.value)} />
      <TextField label="Fuel level (%)" inputMode="numeric" hint={pickup ? `At pickup: ${pickup.fuel_level}%.` : '0 is empty, 100 is full.'} value={fuel} onChange={(event) => setFuel(event.target.value)} />
      <TextField label="Days late" inputMode="numeric" hint="Each late day costs 1.5 times the daily rate (with the driver fee)." value={lateDays} onChange={(event) => setLateDays(event.target.value)} />
      <p className="consequence">{days > 0 ? `Late fee: ${formatRupiah(lateFee)}, paid on the spot.` : 'No late fee.'}</p>
      {withDriver && (
        <TextField
          label="Driver overtime fee (Rp, optional)"
          inputMode="numeric"
          hint={overtime > 0 ? `Overtime: ${formatRupiah(overtime)}, paid on the spot.` : 'For usage past 23:59, paid on the spot.'}
          value={overtimeFee}
          onChange={(event) => setOvertimeFee(event.target.value)}
        />
      )}
      {deposit > 0 && (
        <>
          <TextField label="Deposit given back (Rp)" inputMode="numeric" hint={`Received at pickup: ${formatRupiah(deposit)}.`} value={givenBack} onChange={(event) => setGivenBack(event.target.value)} />
          {kept > 0 && <TextAreaField label={`Why ${formatRupiah(kept)} is kept`} value={depositNote} maxLength={500} onChange={(event) => setDepositNote(event.target.value)} />}
        </>
      )}
      <TextAreaField label="Notes (optional)" value={notes} maxLength={1000} onChange={(event) => setNotes(event.target.value)} />
    </ActionForm>
  )
}

export function CompleteDialog({ booking, onDone, onClose }: Props) {
  return (
    <ActionForm
      title={`Complete ${booking.code}`}
      submitLabel="Complete booking"
      closeLabel="Not yet"
      onClose={onClose}
      onSubmit={async () => {
        await completeBooking(booking.id)
        onDone('Booking completed.')
      }}
    >
      <p>The car is back and the booking is settled. Completing it closes the booking and cannot be undone.</p>
    </ActionForm>
  )
}

export function CancelDialog({ booking, canOverrideRefund = false, onDone, onClose }: Props) {
  const paid = paidAmount(booking)
  const [reason, setReason] = useState('')
  const [refund, setRefund] = useState('')
  return (
    <ActionForm
      title={`Cancel ${booking.code}`}
      submitLabel="Cancel this booking"
      closeLabel="Keep the booking"
      danger
      onClose={onClose}
      onSubmit={async () => {
        const body: { reason?: string; refund_amount?: number } = {}
        if (reason.trim()) body.reason = reason.trim()
        if (canOverrideRefund && paid > 0 && refund.trim() !== '') body.refund_amount = whole(refund, 'The refund', 0, paid)
        const result = await cancelBooking(booking.id, body)
        onDone(result.data.refund_amount > 0 ? `Booking cancelled. Refund of ${formatRupiah(result.data.refund_amount)} recorded.` : 'Booking cancelled. No refund was due.')
      }}
    >
      <p>{paid > 0 ? `The customer has paid ${formatRupiah(paid)}.` : 'Nothing has been paid yet, so there is nothing to refund.'}</p>
      {canOverrideRefund && paid > 0 && (
        <TextField label="Refund amount (Rp)" inputMode="numeric" hint={`Leave empty to apply the standard refund for the days left. At most ${formatRupiah(paid)}; 0 means no refund.`} value={refund} onChange={(event) => setRefund(event.target.value)} />
      )}
      <TextAreaField label="Reason (optional)" value={reason} maxLength={500} onChange={(event) => setReason(event.target.value)} />
    </ActionForm>
  )
}

export function RefundDialog({ booking, onDone, onClose }: Props) {
  const paid = paidAmount(booking)
  const [amount, setAmount] = useState(String(paid))
  const [note, setNote] = useState('')
  const parsed = /^\d+$/.test(amount.trim()) ? Number(amount) : 0
  return (
    <ActionForm
      title={`Record a refund for ${booking.code}`}
      submitLabel={parsed > 0 ? `Record refund of ${formatRupiah(parsed)}` : 'Record refund'}
      onClose={onClose}
      onSubmit={async () => {
        const value = whole(amount, 'The refund', 1, paid)
        await recordRefund(booking.id, { refund_amount: value, note: note.trim() || undefined })
        onDone(`Refund of ${formatRupiah(value)} recorded. The payment is marked refunded.`)
      }}
    >
      <p>A payment arrived for a booking that is no longer active. Record the amount you sent back to the customer; the payment is marked refunded.</p>
      <TextField label="Refund amount (Rp)" inputMode="numeric" hint={`At most ${formatRupiah(paid)}, what is still held.`} value={amount} onChange={(event) => setAmount(event.target.value)} />
      <TextAreaField label="Note (optional)" value={note} maxLength={500} onChange={(event) => setNote(event.target.value)} />
    </ActionForm>
  )
}

export function ReassignDriverDialog({ booking, onDone, onClose }: Props) {
  const { state } = useResource((signal) => listDrivers({ status: 'active', per_page: 100 }, signal), [])
  const [driverId, setDriverId] = useState(booking.driver?.id ?? '')
  const drivers = state.status === 'ready' ? state.data.data.filter((driver) => driver.complete) : []
  const selected = driverId || drivers[0]?.id || ''

  return (
    <ActionForm
      title={`Change the driver of ${booking.code}`}
      submitLabel="Change driver"
      onClose={onClose}
      onSubmit={async () => {
        if (!selected) throw invalid('Choose a driver first.')
        await reassignDriver(booking.id, selected)
        const chosen = drivers.find((driver) => driver.id === selected)
        onDone(chosen ? `Driver changed to ${chosen.full_name}.` : 'Driver changed.')
      }}
    >
      {state.status === 'loading' && <p role="status">Loading drivers</p>}
      {state.status === 'error' && <Alert kind="error">{state.error.message}</Alert>}
      {state.status === 'ready' && drivers.length === 0 && <p>No active driver with complete details is available.</p>}
      {state.status === 'ready' && drivers.length > 0 && (
        <SelectField
          label="Driver"
          value={selected}
          onChange={(event) => setDriverId(event.target.value)}
          options={drivers.map((driver) => ({
            value: driver.id,
            label: `${driver.full_name} (${driver.phone})${driver.id === booking.driver?.id ? ' — current' : ''}`,
          }))}
        />
      )}
    </ActionForm>
  )
}
