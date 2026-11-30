import { useState } from 'react'
import { Link } from 'react-router-dom'
import { getSummary, getTodayFleet, getTodayQueues, getTopCars, getUtilization, type TodayJob } from '../api/queries'
import { useAuth } from '../auth/AuthContext'
import { formatDate, formatNumber, formatRupiah, monthRange, todayInJakarta } from '../lib/format'
import { useResource } from '../lib/useResource'
import { usePage } from '../lib/usePage'

const topCarCount = 5

export function TodayPage() {
  usePage('Today')
  const { profile } = useAuth()
  if (!profile) return null
  const can = (permission: string) => profile.permissions.includes(permission)
  const hasReports = can('report.revenue.read') || can('report.fleet.read')
  const showsAnything = can('car.read') || can('booking.read') || can('report.revenue.read') || can('report.fleet.read')
  return (
    <div className="stack">
      <div className="page-head">
        <h1>Today</h1>
        <p className="muted">{formatDate(todayInJakarta())}</p>
      </div>
      {can('car.read') && <FleetBlock />}
      {(can('booking.read') || hasReports) && (
        <div className={can('booking.read') && hasReports ? 'today-body' : undefined}>
          {can('booking.read') && <TasksBlock />}
          {hasReports && (
            <div className={can('booking.read') ? 'stack' : 'today-money'}>
              {can('report.revenue.read') && <RevenueBlock />}
              {can('report.fleet.read') && <UseBlock />}
            </div>
          )}
        </div>
      )}
      {!showsAnything && (
        <div className="panel">
          <p>Your role has no work here yet. Ask a superadmin which areas should open for you.</p>
        </div>
      )}
    </div>
  )
}

function Loading({ label }: { label: string }) {
  return (
    <div className="panel skeleton" role="status">
      <span className="visually-hidden">{label}</span>
      <div className="skeleton-row" />
    </div>
  )
}

function Failed({ message, reload }: { message: string; reload: () => void }) {
  return (
    <div className="panel stack">
      <p role="alert">{message}</p>
      <div className="actions">
        <button type="button" className="btn" onClick={reload}>
          Try again
        </button>
      </div>
    </div>
  )
}

function FleetBlock() {
  const { state, reload } = useResource((signal) => getTodayFleet(signal), [])
  if (state.status === 'loading') return <Loading label="Loading the fleet" />
  if (state.status === 'error') return <Failed message={state.error.message} reload={reload} />
  const fleet = state.data.data
  return (
    <section className="tiles" aria-label="The fleet today">
      <div className="tile tile-main">
        <span className="tile-number">{formatNumber(fleet.out)}</span>
        <span className="tile-label">on the road</span>
        <span className="sub">
          of {formatNumber(fleet.active)} active {fleet.active === 1 ? 'car' : 'cars'}
        </span>
      </div>
      <div className="tile">
        <span className="tile-number">{formatNumber(fleet.available)}</span>
        <span className="tile-label">free to rent</span>
      </div>
      <div className="tile">
        <span className="tile-number">{formatNumber(fleet.maintenance)}</span>
        <span className="tile-label">in the workshop</span>
      </div>
    </section>
  )
}

type Task = TodayJob & { kind: 'pickup' | 'return' }

const kindLabels = { pickup: 'Pickup', return: 'Return' }
const kindIcons = { pickup: 'M5 12h14M13 6l6 6-6 6', return: 'M19 12H5M11 6l-6 6 6 6' }

function TasksBlock() {
  const { state, reload } = useResource((signal) => getTodayQueues(signal), [])
  const [show, setShow] = useState<'all' | Task['kind']>('all')
  if (state.status === 'loading') return <Loading label="Loading the work for today" />
  if (state.status === 'error') return <Failed message={state.error.message} reload={reload} />
  const queues = state.data.data
  const tasks: Task[] = [...queues.pickups.map((job) => ({ ...job, kind: 'pickup' as const })), ...queues.returns.map((job) => ({ ...job, kind: 'return' as const }))].sort((a, b) => b.days_late - a.days_late)
  const late = queues.returns_late + queues.pickups.filter((job) => job.days_late > 0).length
  const total = queues.pickups_total + queues.returns_total
  const shown = tasks.filter((task) => show === 'all' || task.kind === show)
  const choices = [
    { value: 'all', label: `All ${total}` },
    { value: 'pickup', label: `Pickups ${queues.pickups_total}` },
    { value: 'return', label: `Returns ${queues.returns_total}` },
  ] as const
  return (
    <section className="panel stack tasks" aria-labelledby="tasks-title">
      <div className="queue-head">
        <h2 id="tasks-title">Work due today</h2>
        {late > 0 && (
          <span className="status status-warning">
            <svg className="icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
              <path d="M12 8v5M12 16h.01M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z" />
            </svg>
            {late} late
          </span>
        )}
      </div>
      {total === 0 && (
        <div className="tasks-empty">
          <p>Nothing is due today: no car to hand over and none to take back.</p>
        </div>
      )}
      {total > 0 && (
        <>
          <div className="segmented" role="group" aria-label="Show">
            {choices.map((choice) => (
              <button key={choice.value} type="button" className="btn" aria-pressed={show === choice.value} onClick={() => setShow(choice.value)}>
                {choice.label}
              </button>
            ))}
          </div>
          {shown.length === 0 && <p className="muted">{show === 'pickup' ? 'No car waits to be picked up.' : 'No car is due back.'}</p>}
          <ul className="queue">
            {shown.map((task) => (
              <li key={`${task.kind}-${task.id}`}>
                <Link to={`/bookings/${task.id}`}>
                  <span className="queue-main">
                    <span className="job-kind">
                      <svg className="icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
                        <path d={kindIcons[task.kind]} />
                      </svg>
                      {kindLabels[task.kind]}
                    </span>
                    <strong>{task.car}</strong>
                    <span className="sub">
                      {task.customer}, {formatDate(task.start_date)} to {formatDate(task.end_date)}
                      {task.rental_type === 'with_driver' ? ', with driver' : ''}
                    </span>
                  </span>
                  <span className={task.days_late > 0 ? 'status status-warning' : 'status status-neutral'}>
                    {task.days_late === 0 ? 'Today' : `${task.days_late} ${task.days_late === 1 ? 'day' : 'days'} late`}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
          {total > tasks.length && <p className="muted">Showing the {tasks.length} most urgent of {total}. <Link to="/bookings">Open all bookings</Link></p>}
        </>
      )}
    </section>
  )
}

function RevenueBlock() {
  const today = todayInJakarta()
  const thisMonth = monthRange(today, 0)
  const lastMonth = monthRange(today, 1)
  const { state, reload } = useResource(
    async (signal) => {
      const [now, before, cars] = await Promise.all([getSummary(thisMonth.from, thisMonth.to, signal), getSummary(lastMonth.from, lastMonth.to, signal), getTopCars(thisMonth.from, thisMonth.to, topCarCount, signal)])
      return { now: now.data, before: before.data, cars: cars.data }
    },
    [],
  )
  if (state.status === 'loading') return <Loading label="Loading the revenue" />
  if (state.status === 'error') return <Failed message={state.error.message} reload={reload} />
  const { now, before, cars } = state.data
  const change = before.revenue > 0 ? Math.round(((now.revenue - before.revenue) / before.revenue) * 100) : null
  return (
    <section className="panel stack" aria-labelledby="revenue-title">
      <div className="stat">
        <h2 id="revenue-title">Revenue this month</h2>
        <p className="money-number">{formatRupiah(now.revenue)}</p>
        <p className="muted">
          {formatNumber(now.bookings)} {now.bookings === 1 ? 'paid booking' : 'paid bookings'}
          {change === null ? '. Last month had none to compare with.' : `, ${change >= 0 ? 'up' : 'down'} ${Math.abs(change)}% on last month (${formatRupiah(before.revenue)}).`}
        </p>
      </div>
      {cars.length > 0 && (
        <>
          <h3>Cars that earned most</h3>
          <ol className="top-cars">
            {cars.map((car) => (
              <li key={car.car_id}>
                <span>
                  {car.brand} {car.model}
                </span>
                <span className="num">{formatRupiah(car.revenue)}</span>
              </li>
            ))}
          </ol>
        </>
      )}
    </section>
  )
}

function UseBlock() {
  const today = todayInJakarta()
  const thisMonth = monthRange(today, 0)
  const { state, reload } = useResource((signal) => getUtilization(thisMonth.from, thisMonth.to, signal), [])
  if (state.status === 'loading') return <Loading label="Loading the fleet use" />
  if (state.status === 'error') return <Failed message={state.error.message} reload={reload} />
  const fleet = state.data.data.fleet
  return (
    <section className="panel stack" aria-labelledby="use-title">
      <div className="stat">
        <h2 id="use-title">Fleet in use this month</h2>
        <p className="money-number">{Math.round(fleet.utilization_percent)}%</p>
        <p className="muted">
          {formatNumber(fleet.used_days)} of {formatNumber(fleet.available_days)} car days were rented.
        </p>
      </div>
    </section>
  )
}
