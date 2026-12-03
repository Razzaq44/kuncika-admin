import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { getSummary, getTodayFleet, getTodayQueues, getTopCars, getUtilization, listMembers } from '../api/queries'
import { useAuth } from '../auth/AuthContext'
import { NoticeDialog } from '../components/NoticeDialog'
import { WorkRow, type Task } from '../components/WorkTile'
import { formatDate, formatNumber, formatRupiah, monthRange, todayInJakarta } from '../lib/format'
import { useResource } from '../lib/useResource'
import { usePage } from '../lib/usePage'

const topCarCount = 3
const shortcutCount = 3

export function TodayPage() {
  usePage('Today')
  const { profile } = useAuth()
  if (!profile) return null
  const can = (permission: string) => profile.permissions.includes(permission)
  const hasReports = can('report.revenue.read') || can('report.fleet.read')
  const showsAnything = can('car.read') || can('booking.read') || can('report.revenue.read') || can('report.fleet.read') || can('member.read')
  return (
    <div className="stack">
      <div className="page-head">
        <h1>Today</h1>
        <p className="muted">{formatDate(todayInJakarta())}</p>
      </div>
      {can('member.read') && <NewMembersNote />}
      {can('car.read') && <FleetBlock />}
      {(can('booking.read') || hasReports) && (
        <div className={can('booking.read') && hasReports ? 'today-body' : undefined}>
          {can('booking.read') && <WorkBlock />}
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

export function Loading({ label }: { label: string }) {
  return (
    <div className="panel skeleton" role="status">
      <span className="visually-hidden">{label}</span>
      <div className="skeleton-row" />
    </div>
  )
}

export function Failed({ message, reload }: { message: string; reload: () => void }) {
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

function WorkBlock() {
  const { state, reload } = useResource((signal) => getTodayQueues(signal, shortcutCount, 'today'), [])
  const [chosen, setChosen] = useState<Task['kind'] | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  if (state.status === 'loading') return <Loading label="Loading the work for today" />
  if (state.status === 'error') return <Failed message={state.error.message} reload={reload} />
  const queues = state.data.data
  const late = queues.returns_late + queues.pickups_late
  const total = queues.pickups_total + queues.returns_total
  const kind = chosen ?? (queues.pickups_total === 0 && queues.returns_total > 0 ? 'return' : 'pickup')
  const jobs: Task[] = (kind === 'pickup' ? queues.pickups : queues.returns).slice(0, shortcutCount).map((job) => ({ ...job, kind }))
  const choices = [
    { value: 'pickup', label: `Pickups ${formatNumber(queues.pickups_total)}` },
    { value: 'return', label: `Returns ${formatNumber(queues.returns_total)}` },
  ] as const
  return (
    <section className="panel work-card" aria-labelledby="tasks-title">
      <div className="work-head">
        <div className="work-title">
          <h2 id="tasks-title">Work due today</h2>
          {total > 0 && (
            <Link to="/work" className="work-all">
              See all {formatNumber(total)}
              <svg className="icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
                <path d="M5 12h14M13 6l6 6-6 6" />
              </svg>
            </Link>
          )}
        </div>
        {late > 0 && (
          <p className="late-note">
            <span>
              <svg className="icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
                <path d="M12 8v5M12 16h.01M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z" />
              </svg>
              {late} {late === 1 ? 'job is' : 'jobs are'} late and still open
            </span>
            <Link to="/work?tab=late">Update {late === 1 ? 'it' : 'them'}</Link>
          </p>
        )}
      </div>
      {total === 0 ? (
        <p className="muted">Nothing is due today: no car to hand over and none to take back</p>
      ) : (
        <>
          <div className="segmented" role="group" aria-label="Show">
            {choices.map((choice) => (
              <button key={choice.value} type="button" className="btn" aria-pressed={kind === choice.value} onClick={() => setChosen(choice.value)}>
                {choice.label}
              </button>
            ))}
          </div>
          {jobs.length === 0 ? (
            <p className="muted">{kind === 'pickup' ? 'No car waits to be picked up today' : 'No car is due back today'}</p>
          ) : (
            <ul className="work-rows">
              {jobs.map((task) => (
                <WorkRow key={`${task.kind}-${task.id}`} task={task} onDone={(message) => (setNotice(message), reload())} />
              ))}
            </ul>
          )}
        </>
      )}
      <NoticeDialog message={notice} onClose={() => setNotice(null)} />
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
          <h3 className="block-title">Cars that earned most</h3>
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

function NewMembersNote() {
  const [count, setCount] = useState(0)
  useEffect(() => {
    const controller = new AbortController()
    listMembers({ status: 'submitted', per_page: 1 }, controller.signal)
      .then((res) => setCount(res.meta.total))
      .catch(() => {})
    return () => controller.abort()
  }, [])
  if (count === 0) return null
  return (
    <p className="late-note">
      <span>
        <svg className="icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
          <path d="M12 8v5M12 16h.01M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z" />
        </svg>
        {formatNumber(count)} {count === 1 ? 'new membership application is' : 'new membership applications are'} waiting for review
      </span>
      <Link to="/members?status=submitted">Review</Link>
    </p>
  )
}
