import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { getBooking, type AdminBookingDetail } from '../api/queries'
import { useAuth } from '../auth/AuthContext'
import { Alert } from '../components/Alert'
import { NoticeDialog } from '../components/NoticeDialog'
import { PickupNoteView } from '../components/PickupNote'
import { CancelDialog, CompleteDialog, paidAmount, PickupDialog, ReassignDriverDialog, RefundDialog, ReturnDialog } from '../components/BookingActions'
import { ReviewLabel, StatusLabel } from '../components/StatusLabel'
import { formatDate, formatDateTime, formatDays, formatNumber, formatRupiah } from '../lib/format'
import { bookingStatusLabels, paymentStatusLabels, rentalTypeLabels } from '../lib/status'
import { useResource } from '../lib/useResource'
import { usePage } from '../lib/usePage'

type Action = 'pickup' | 'return' | 'complete' | 'cancel' | 'refund' | 'driver'

export function BookingPage() {
  const { id = '' } = useParams()
  const { state, reload, refresh } = useResource((signal) => getBooking(id, signal), [id])
  usePage(state.status === 'ready' ? state.data.data.code : 'Booking')

  if (state.status === 'loading') return <p role="status">Loading the booking</p>
  if (state.status === 'error') {
    return (
      <div className="stack">
        <Link className="back-link" to="/bookings">
          Bookings
        </Link>
        <h1>{state.error.status === 404 ? 'Booking not found' : 'The booking could not be loaded'}</h1>
        <Alert kind="error">{state.error.message}</Alert>
        {state.error.status !== 404 && (
          <button type="button" className="btn" onClick={reload}>
            Try again
          </button>
        )}
      </div>
    )
  }
  return <Detail booking={state.data.data} refresh={refresh} />
}

function Detail({ booking, refresh }: { booking: AdminBookingDetail; refresh: () => void }) {
  const { profile } = useAuth()
  const [action, setAction] = useState<Action | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const can = (permission: string) => profile?.permissions.includes(permission) ?? false
  const done = (message: string) => {
    setAction(null)
    setNotice(message)
    refresh()
  }
  const paid = paidAmount(booking)
  const open = booking.status === 'held' || booking.status === 'confirmed'
  const dialogProps = { booking, canOverrideRefund: can('refund.override'), onDone: done, onClose: () => setAction(null) }

  return (
    <div className="stack">
      <Link className="back-link" to="/bookings">
        Bookings
      </Link>
      <div className="page-head">
        <h1 className="mono">{booking.code}</h1>
        <div className="status-cell">
          <StatusLabel status={booking.status} />
          {booking.needs_review && <ReviewLabel />}
        </div>
      </div>
      <NoticeDialog message={notice} onClose={() => setNotice(null)} />

      <section className="panel stack" aria-labelledby="next">
        <h2 id="next">Next step</h2>
        <p>{nextStep(booking, paid)}</p>
        <div className="actions">
          {open && can('booking.cancel') && (
            <button type="button" className="btn btn-danger" onClick={() => setAction('cancel')}>
              Cancel booking
            </button>
          )}
          {booking.rental_type === 'with_driver' && (open || booking.status === 'picked_up') && can('booking.reassign_driver') && (
            <button type="button" className="btn" onClick={() => setAction('driver')}>
              Change driver
            </button>
          )}
          {booking.status === 'confirmed' && can('booking.pickup') && (
            <button type="button" className="btn btn-primary" onClick={() => setAction('pickup')}>
              Record pickup
            </button>
          )}
          {booking.status === 'picked_up' && can('booking.return') && (
            <button type="button" className="btn btn-primary" onClick={() => setAction('return')}>
              Record return
            </button>
          )}
          {booking.status === 'returned' && can('booking.complete') && (
            <button type="button" className="btn btn-primary" onClick={() => setAction('complete')}>
              Complete booking
            </button>
          )}
          {booking.needs_review && can('refund.override') && (
            <button type="button" className="btn btn-primary" onClick={() => setAction('refund')}>
              Record refund
            </button>
          )}
        </div>
      </section>

      <div className="columns">
        <section className="panel stack" aria-labelledby="rental">
          <h2 id="rental">Rental</h2>
          <dl className="facts">
            <dt>Car</dt>
            <dd>
              {booking.car.brand} {booking.car.model}
            </dd>
            <dt>Type</dt>
            <dd>{rentalTypeLabels[booking.rental_type] ?? booking.rental_type}</dd>
            <dt>Dates</dt>
            <dd>
              {formatDate(booking.start_date)} to {formatDate(booking.end_date)} ({formatDays(booking.days)})
            </dd>
            {booking.driver && (
              <>
                <dt>Driver</dt>
                <dd>
                  {booking.driver.full_name}
                  <span className="sub">{booking.driver.phone}</span>
                </dd>
              </>
            )}
            {booking.hold_expires_at && booking.status === 'held' && (
              <>
                <dt>Held until</dt>
                <dd>{formatDateTime(booking.hold_expires_at)}</dd>
              </>
            )}
            <dt>Booked</dt>
            <dd>{formatDateTime(booking.created_at)}</dd>
          </dl>
        </section>

        <section className="panel stack" aria-labelledby="customer">
          <h2 id="customer">Customer</h2>
          <dl className="facts">
            <dt>Name</dt>
            <dd>{booking.customer.full_name}</dd>
            <dt>Email</dt>
            <dd>{booking.customer.email}</dd>
            <dt>Phone</dt>
            <dd>{booking.customer.phone ?? <span className="muted">Not given</span>}</dd>
            <dt>Membership</dt>
            <dd>{booking.member ? 'Member' : 'Not a member'}</dd>
          </dl>
        </section>

        <section className="panel stack" aria-labelledby="price">
          <h2 id="price">Price</h2>
          <dl className="facts facts-money">
            <dt>Daily rate</dt>
            <dd>{formatRupiah(booking.daily_rate)}</dd>
            {booking.driver_daily_fee > 0 && (
              <>
                <dt>Driver fee per day</dt>
                <dd>{formatRupiah(booking.driver_daily_fee)}</dd>
              </>
            )}
            <dt>Subtotal</dt>
            <dd>{formatRupiah(booking.subtotal_amount)}</dd>
            {booking.discount_amount > 0 && (
              <>
                <dt>Discount{booking.promotion ? `: ${booking.promotion.name}${booking.promotion.code ? ` (${booking.promotion.code})` : ''}` : ''}</dt>
                <dd>−{formatRupiah(booking.discount_amount)}</dd>
              </>
            )}
            <dt className="total">Total</dt>
            <dd className="total">{formatRupiah(booking.total_amount)}</dd>
            {booking.late_fee > 0 && (
              <>
                <dt>Late fee, paid on the spot</dt>
                <dd>{formatRupiah(booking.late_fee)}</dd>
              </>
            )}
            {((booking as { driver_overtime_fee?: number }).driver_overtime_fee ?? 0) > 0 && (
              <>
                <dt>Driver overtime, paid on the spot</dt>
                <dd>{formatRupiah((booking as { driver_overtime_fee?: number }).driver_overtime_fee ?? 0)}</dd>
              </>
            )}
          </dl>
        </section>

        <section className="panel stack" aria-labelledby="payments">
          <h2 id="payments">Payments</h2>
          {booking.payments.length === 0 ? (
            <p className="muted">No payment yet.</p>
          ) : (
            <ul className="lines">
              {booking.payments.map((payment) => (
                <li key={payment.id}>
                  <span className="mono">{payment.order_id}</span>
                  <span>
                    {paymentStatusLabels[payment.status] ?? payment.status}, {formatRupiah(payment.gross_amount)}
                    {payment.refund_amount > 0 && `, refunded ${formatRupiah(payment.refund_amount)}`}
                  </span>
                  {payment.paid_at && <span className="muted">Paid {formatDateTime(payment.paid_at)}</span>}
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="panel stack" aria-labelledby="handovers">
          <h2 id="handovers">Handovers</h2>
          {booking.handovers.length === 0 ? (
            <p className="muted">The car has not been handed over yet.</p>
          ) : (
            <ul className="lines">
              {booking.handovers.map((handover) => (
                <li key={handover.kind}>
                  <strong>{handover.kind === 'pickup' ? 'Pickup' : 'Return'}</strong>
                  <span>
                    {formatNumber(handover.odometer_km)} km, fuel {handover.fuel_level}%
                  </span>
                  {handover.deposit_amount != null && handover.deposit_amount + (handover.kind === 'return' ? 1 : 0) > 0 && (
                    <span>
                      Deposit {handover.kind === 'pickup' ? 'received' : 'given back'}: {formatRupiah(handover.deposit_amount)}
                      {handover.deposit_note && `. Kept: ${handover.deposit_note}`}
                    </span>
                  )}
                  <span className="muted">{formatDateTime(handover.handled_at)}</span>
                  {handover.notes && <span>{handover.notes}</span>}
                </li>
              ))}
            </ul>
          )}
          {booking.pickup_note && (
            <>
              <h3>Note signed by the renter</h3>
              <PickupNoteView bookingId={booking.id} />
            </>
          )}
        </section>

        <section className="panel stack" aria-labelledby="history">
          <h2 id="history">History</h2>
          <ol className="lines">
            {booking.events.map((event, index) => (
              <li key={index}>
                <span>
                  {event.from_status ? `${bookingStatusLabels[event.from_status] ?? event.from_status} to ` : ''}
                  <strong>{bookingStatusLabels[event.to_status] ?? event.to_status}</strong>
                </span>
                <span className="muted">{formatDateTime(event.created_at)}</span>
                {event.note && <span>{event.note}</span>}
              </li>
            ))}
          </ol>
          {booking.cancel_reason && <p>Reason for cancelling: {booking.cancel_reason}</p>}
        </section>
      </div>

      {action === 'pickup' && <PickupDialog {...dialogProps} />}
      {action === 'return' && <ReturnDialog {...dialogProps} />}
      {action === 'complete' && <CompleteDialog {...dialogProps} />}
      {action === 'cancel' && <CancelDialog {...dialogProps} />}
      {action === 'refund' && <RefundDialog {...dialogProps} />}
      {action === 'driver' && <ReassignDriverDialog {...dialogProps} />}
    </div>
  )
}

function nextStep(booking: AdminBookingDetail, paid: number): string {
  switch (booking.status) {
    case 'held':
      return 'Waiting for the customer to pay. The car is held and is released when the hold runs out.'
    case 'confirmed':
      return `${paid > 0 ? `Paid ${formatRupiah(paid)}. ` : ''}Hand the car over on ${formatDate(booking.start_date)}.${booking.deposit_due > 0 ? ` Not a member: collect a deposit of ${formatRupiah(booking.deposit_due)} at pickup.` : ''}`
    case 'picked_up':
      return `The car is with the customer until ${formatDate(booking.end_date)}. Record the return when it is back.`
    case 'returned':
      return 'The car is back. Complete the booking to close it.'
    case 'completed':
      return 'This booking is complete. Nothing more to do.'
    case 'cancelled':
    case 'expired':
      return booking.needs_review ? `A payment of ${formatRupiah(paid)} arrived after the booking ended. Refund it to the customer and record it here.` : `This booking is ${bookingStatusLabels[booking.status].toLowerCase()}. Nothing more to do.`
  }
}
