import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { getTodayQueues } from '../api/queries'
import { NoticeDialog } from '../components/NoticeDialog'
import { WorkTable, WorkTile, type Task } from '../components/WorkTile'
import { formatDate, todayInJakarta } from '../lib/format'
import { useResource } from '../lib/useResource'
import { usePage } from '../lib/usePage'
import { useWide } from '../lib/useWide'
import { Failed, Loading } from './TodayPage'

const listLimit = 100

export function WorkPage() {
  usePage('Work due today')
  const { state, reload } = useResource((signal) => getTodayQueues(signal, listLimit, 'all'), [])
  const wide = useWide()
  const [params, setParams] = useSearchParams()
  const [show, setShow] = useState<'all' | Task['kind']>('all')
  const [notice, setNotice] = useState<string | null>(null)
  const tab = params.get('tab') === 'late' ? 'late' : 'today'
  const done = (message: string) => (setNotice(message), reload())
  const body = () => {
    if (state.status === 'loading') return <Loading label="Loading the work for today" />
    if (state.status === 'error') return <Failed message={state.error.message} reload={reload} />
    const queues = state.data.data
    const everything: Task[] = [...queues.pickups.map((job) => ({ ...job, kind: 'pickup' as const })), ...queues.returns.map((job) => ({ ...job, kind: 'return' as const }))].sort((a, b) => b.days_late - a.days_late)
    const late = everything.filter((task) => task.days_late > 0)
    const today = everything.filter((task) => task.days_late === 0)
    const lateTotal = queues.pickups_late + queues.returns_late
    const todayTotal = queues.pickups_total + queues.returns_total - lateTotal
    const inTab = tab === 'late' ? late : today
    const shown = inTab.filter((task) => show === 'all' || task.kind === show)
    const kinds = [
      { value: 'all', label: `All ${inTab.length}` },
      { value: 'pickup', label: `Pickups ${inTab.filter((task) => task.kind === 'pickup').length}` },
      { value: 'return', label: `Returns ${inTab.filter((task) => task.kind === 'return').length}` },
    ] as const
    const choose = (next: 'today' | 'late') => setParams(next === 'late' ? { tab: 'late' } : {}, { replace: true })
    return (
      <>
        <div className="work-bar">
          <div className="work-tabs" role="group" aria-label="When">
            <button type="button" className="btn" aria-pressed={tab === 'today'} onClick={() => choose('today')}>
              Today {todayTotal}
            </button>
            <button type="button" className="btn" aria-pressed={tab === 'late'} onClick={() => choose('late')}>
              Late {lateTotal}
            </button>
          </div>
          {inTab.length > 0 && (
            <div className="segmented" role="group" aria-label="Show">
              {kinds.map((choice) => (
                <button key={choice.value} type="button" className="btn" aria-pressed={show === choice.value} onClick={() => setShow(choice.value)}>
                  {choice.label}
                </button>
              ))}
            </div>
          )}
        </div>
        {tab === 'late' && lateTotal > 0 && <p className="work-note">These should already be done. Open each one and record what happened, so the car is back in the fleet and the booking is closed.</p>}
        {inTab.length === 0 ? (
          <div className="panel">
            <p>{tab === 'late' ? 'Nothing is late. Every pickup and return that was due has been recorded.' : 'Nothing else is due today: no car to hand over and none to take back.'}</p>
          </div>
        ) : (
          <>
            {shown.length === 0 && <p className="muted">{show === 'pickup' ? 'No car waits to be picked up.' : 'No car is due back.'}</p>}
            {shown.length > 0 &&
              (wide ? (
                <WorkTable tasks={shown} showLate={tab === 'late'} onDone={done} />
              ) : (
                <ul className="task-list">
                  {shown.map((task) => (
                    <WorkTile key={`${task.kind}-${task.id}`} task={task} onDone={done} />
                  ))}
                </ul>
              ))}
            {queues.pickups_total + queues.returns_total > everything.length && (
              <p className="muted">
                Showing the {everything.length} most urgent of {queues.pickups_total + queues.returns_total}. <Link to="/bookings">Open all bookings</Link>
              </p>
            )}
          </>
        )}
      </>
    )
  }
  return (
    <div className="stack">
      <Link className="back-link" to="/">
        Today
      </Link>
      <div className="page-head">
        <h1>Work due today</h1>
        <p className="muted">{formatDate(todayInJakarta())}</p>
      </div>
      <NoticeDialog message={notice} onClose={() => setNotice(null)} />
      {body()}
    </div>
  )
}
