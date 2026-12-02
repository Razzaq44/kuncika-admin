import { useState } from 'react'
import { Link } from 'react-router-dom'
import { asApiError } from '../api/errors'
import { getBooking, type AdminBookingDetail, type TodayJob } from '../api/queries'
import { useAuth } from '../auth/AuthContext'
import { formatDate } from '../lib/format'
import { CancelDialog, PickupDialog, ReturnDialog } from './BookingActions'
import { Button } from './Button'
import { ErrorDialog } from './ErrorDialog'
import { RowMenu } from './RowMenu'

export type Task = TodayJob & { kind: 'pickup' | 'return' }

export const kindLabels = { pickup: 'Pickup', return: 'Return' }
export const kindIcons = { pickup: 'M5 12h14M13 6l6 6-6 6', return: 'M19 12H5M11 6l-6 6 6 6' }

const lateIcon = 'M12 8v5M12 16h.01M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z'
const todayIcon = 'M12 7v5l3 2M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z'

function JobStatus({ task }: { task: Task }) {
  const late = task.days_late > 0
  return (
    <span className={late ? 'status status-warning' : 'status status-neutral'}>
      <svg className="icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
        <path d={late ? lateIcon : todayIcon} />
      </svg>
      {late ? `${task.days_late} ${task.days_late === 1 ? 'day' : 'days'} late` : 'Today'}
    </span>
  )
}

export function WorkTile({ task, onDone }: { task: Task; onDone: (message: string) => void }) {
  return (
    <li className="task" data-kind={task.kind}>
      <Link to={`/bookings/${task.id}`} className="task-main">
        <span className="task-top">
          <span className="job-kind">
            <svg className="icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
              <path d={kindIcons[task.kind]} />
            </svg>
            {kindLabels[task.kind]}
          </span>
          <JobStatus task={task} />
        </span>
        <strong className="task-car">{task.car}</strong>
        <span className="sub">{task.customer}</span>
        <span className="sub">
          {formatDate(task.start_date)} to {formatDate(task.end_date)}
          {task.rental_type === 'with_driver' ? ', with driver' : ''}
        </span>
      </Link>
      <TaskAction task={task} onDone={onDone} />
    </li>
  )
}

export function TaskAction({ task, onDone }: { task: Task; onDone: (message: string) => void }) {
  const { profile } = useAuth()
  const [booking, setBooking] = useState<AdminBookingDetail | null>(null)
  const [dialog, setDialog] = useState<'record' | 'cancel'>('record')
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState<string | null>(null)
  const can = (permission: string) => profile?.permissions.includes(permission) ?? false
  const canRecord = can(task.kind === 'pickup' ? 'booking.pickup' : 'booking.return')
  const canCancel = task.kind === 'pickup' && task.days_late > 0 && can('booking.cancel')
  if (!canRecord && !canCancel) return null
  const open = async (next: 'record' | 'cancel') => {
    setBusy(true)
    try {
      setBooking((await getBooking(task.id)).data)
      setDialog(next)
    } catch (error) {
      setProblem(asApiError(error).message)
    } finally {
      setBusy(false)
    }
  }
  const finish = (message: string) => {
    setBooking(null)
    onDone(message)
  }
  const dialogProps = { onDone: finish, onClose: () => setBooking(null) }
  return (
    <div className="task-actions">
      {canRecord && (
        <Button type="button" className="btn" busy={busy} onClick={() => void open('record')}>
          {task.kind === 'pickup' ? 'Record pickup' : 'Record return'}
        </Button>
      )}
      {canCancel && <RowMenu label={`More actions for ${task.code}`} actions={[{ label: 'Cancel booking', icon: 'cancel', danger: true, onSelect: () => void open('cancel') }]} />}
      <ErrorDialog message={problem} onClose={() => setProblem(null)} />
      {booking && dialog === 'record' && task.kind === 'pickup' && <PickupDialog booking={booking} {...dialogProps} />}
      {booking && dialog === 'record' && task.kind === 'return' && <ReturnDialog booking={booking} {...dialogProps} />}
      {booking && dialog === 'cancel' && <CancelDialog booking={booking} canOverrideRefund={can('refund.override')} {...dialogProps} />}
    </div>
  )
}

export function WorkRow({ task, onDone }: { task: Task; onDone: (message: string) => void }) {
  return (
    <li className="work-row">
      <Link to={`/bookings/${task.id}`} className="work-row-main">
        <strong>{task.car}</strong>
        <span className="sub">
          {task.customer} · {formatDate(task.start_date)} to {formatDate(task.end_date)}
          {task.rental_type === 'with_driver' ? ' · with driver' : ''}
        </span>
      </Link>
      <TaskAction task={task} onDone={onDone} />
    </li>
  )
}

export function WorkTable({ tasks, showLate, onDone }: { tasks: Task[]; showLate: boolean; onDone: (message: string) => void }) {
  return (
    <div className="table-wrap">
      <table className="table work-table">
        <caption className="visually-hidden">{showLate ? 'Late jobs, the most overdue first' : 'Jobs due today'}</caption>
        <thead>
          <tr>
            <th scope="col">Car</th>
            <th scope="col">Job</th>
            <th scope="col">Renter</th>
            <th scope="col">Dates</th>
            {showLate && <th scope="col">Status</th>}
            <th scope="col">
              <span className="visually-hidden">Action</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {tasks.map((task) => (
            <tr key={`${task.kind}-${task.id}`}>
              <th scope="row">
                <Link to={`/bookings/${task.id}`}>{task.car}</Link>
                <span className="sub mono">{task.code}</span>
              </th>
              <td>
                <span className="job-kind">
                  <svg className="icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
                    <path d={kindIcons[task.kind]} />
                  </svg>
                  {kindLabels[task.kind]}
                </span>
              </td>
              <td>
                {task.customer}
                {task.rental_type === 'with_driver' && <span className="sub">With driver</span>}
              </td>
              <td className="nowrap">
                {formatDate(task.start_date)} to {formatDate(task.end_date)}
              </td>
              {showLate && (
                <td className="nowrap">
                  <JobStatus task={task} />
                </td>
              )}
              <td className="num"><TaskAction task={task} onDone={onDone} /></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
