import { useState, type ReactNode } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import {
  getCommissionEntries,
  getCommissionSummary,
  getRentalType,
  getRevenue,
  getSummary,
  getTopCars,
  getUtilization,
} from '../api/queries'
import { useAuth } from '../auth/AuthContext'
import { DateRangeFields } from '../components/DateRange'
import { Pager } from '../components/Pager'
import { formatDate, formatDateTime, formatNumber, formatRupiah, monthRange, todayInJakarta } from '../lib/format'
import { rentalTypeLabels } from '../lib/status'
import { usePage } from '../lib/usePage'
import { useResource } from '../lib/useResource'
import { Failed, Loading } from './TodayPage'

type GroupBy = 'day' | 'week' | 'month'

function downloadCsv(filename: string, headers: string[], rows: (string | number)[][]) {
  const escape = (value: string | number) => {
    const text = String(value)
    return /[",\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text
  }
  const csv = [headers, ...rows].map((row) => row.map(escape).join(',')).join('\n')
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  link.click()
  URL.revokeObjectURL(url)
}

function ReportShell({ title, children }: { title: string; children: (from: string, to: string) => ReactNode }) {
  usePage(title)
  const [params, setParams] = useSearchParams()
  const defaults = monthRange(todayInJakarta(), 0)
  const from = params.get('from') ?? defaults.from
  const to = params.get('to') ?? defaults.to
  const [draftFrom, setDraftFrom] = useState(from)
  const [draftTo, setDraftTo] = useState(to)
  const rangeError = draftFrom && draftTo && draftTo <= draftFrom ? 'The end date must be after the start date.' : undefined

  const applyRange = (nextFrom: string, nextTo: string) => {
    setDraftFrom(nextFrom)
    setDraftTo(nextTo)
    if (!nextFrom || !nextTo || nextTo <= nextFrom) return
    const next = new URLSearchParams(params)
    next.set('from', nextFrom)
    next.set('to', nextTo)
    next.delete('page')
    setParams(next, { replace: true })
  }

  return (
    <div className="stack">
      <div className="page-head">
        <h1>{title}</h1>
        <p className="muted">
          {formatDate(from)} to {formatDate(to)} (last day not included)
        </p>
      </div>
      <form className="filters" aria-label="Report period" onSubmit={(event) => event.preventDefault()} noValidate>
        <DateRangeFields
          startLabel="From"
          endLabel="Until (not included)"
          start={draftFrom}
          end={draftTo}
          startError={rangeError}
          onStart={(value) => applyRange(value, draftTo)}
          onEnd={(value) => applyRange(draftFrom, value)}
          onPick={(start, end) => applyRange(start, end)}
        />
      </form>
      {children(from, to)}
    </div>
  )
}

export function SalesReportPage() {
  return <ReportShell title="Sales report">{(from, to) => <SalesReport from={from} to={to} />}</ReportShell>
}

export function DailyReportPage() {
  return <ReportShell title="Daily report">{(from, to) => <DailyReport from={from} to={to} />}</ReportShell>
}

export function CarsReportPage() {
  const { profile } = useAuth()
  const canRevenue = Boolean(profile?.permissions.includes('report.revenue.read'))
  return <ReportShell title="Cars report">{(from, to) => <CarsReport from={from} to={to} canRevenue={canRevenue} />}</ReportShell>
}

export function SettlementReportPage() {
  return <ReportShell title="Settlement report">{(from, to) => <SettlementReport from={from} to={to} />}</ReportShell>
}

function SalesReport({ from, to }: { from: string; to: string }) {
  const { state, reload } = useResource(
    async (signal) => {
      const [summary, byType] = await Promise.all([getSummary(from, to, signal), getRentalType(from, to, signal)])
      return { summary: summary.data, byType: byType.data }
    },
    [from, to],
  )
  if (state.status === 'loading') return <Loading label="Loading the sales report" />
  if (state.status === 'error') return <Failed message={state.error.message} reload={reload} />
  const { summary, byType } = state.data
  const average = summary.bookings > 0 ? Math.round(summary.revenue / summary.bookings) : 0

  return (
    <div className="stack">
      <section className="tiles" aria-label="Sales summary">
        <div className="tile tile-main">
          <span className="tile-number">{formatRupiah(summary.revenue)}</span>
          <span className="tile-label">total revenue</span>
        </div>
        <div className="tile">
          <span className="tile-number">{formatNumber(summary.bookings)}</span>
          <span className="tile-label">{summary.bookings === 1 ? 'paid booking' : 'paid bookings'}</span>
        </div>
        <div className="tile">
          <span className="tile-number">{formatRupiah(average)}</span>
          <span className="tile-label">average per booking</span>
        </div>
      </section>

      <div className="list-head">
        <h2>By rental type</h2>
        <button
          type="button"
          className="btn"
          onClick={() =>
            downloadCsv(
              `sales-${from}-to-${to}.csv`,
              ['Rental type', 'Bookings', 'Days', 'Average booking (Rp)', 'Revenue (Rp)'],
              byType.map((row) => [rentalTypeLabels[row.rental_type] ?? row.rental_type, row.bookings, row.days, row.average_booking_value, row.revenue]),
            )
          }
        >
          Export CSV
        </button>
      </div>

      <div className="table-wrap table-sticky" role="region" aria-label="Sales by rental type" tabIndex={0}>
        <table className="table">
          <caption className="visually-hidden">Sales breakdown by rental type</caption>
          <thead>
            <tr>
              <th scope="col">Rental type</th>
              <th scope="col" className="num">Bookings</th>
              <th scope="col" className="num">Days</th>
              <th scope="col" className="num">Average</th>
              <th scope="col" className="num">Revenue</th>
            </tr>
          </thead>
          <tbody>
            {byType.map((row) => (
              <tr key={row.rental_type}>
                <th scope="row">{rentalTypeLabels[row.rental_type] ?? row.rental_type}</th>
                <td className="num">{formatNumber(row.bookings)}</td>
                <td className="num">{formatNumber(row.days)}</td>
                <td className="num">{formatRupiah(row.average_booking_value)}</td>
                <td className="num">{formatRupiah(row.revenue)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}

function DailyReport({ from, to }: { from: string; to: string }) {
  const [groupBy, setGroupBy] = useState<GroupBy>('day')
  const { state, reload } = useResource((signal) => getRevenue(from, to, groupBy, signal), [from, to, groupBy])
  if (state.status === 'loading') return <Loading label="Loading the daily report" />
  if (state.status === 'error') return <Failed message={state.error.message} reload={reload} />
  const points = state.data.data.points
  const totalRevenue = points.reduce((sum, point) => sum + point.revenue, 0)
  const totalBookings = points.reduce((sum, point) => sum + point.bookings, 0)

  return (
    <div className="stack">
      <div className="list-head">
        <div className="segmented" role="group" aria-label="Group by">
          {(['day', 'week', 'month'] as const).map((unit) => (
            <button key={unit} type="button" className="btn" aria-pressed={groupBy === unit} onClick={() => setGroupBy(unit)}>
              {unit[0].toUpperCase() + unit.slice(1)}
            </button>
          ))}
        </div>
        <button
          type="button"
          className="btn"
          onClick={() =>
            downloadCsv(
              `revenue-${groupBy}-${from}-to-${to}.csv`,
              ['Period', 'Paid bookings', 'Revenue (Rp)'],
              points.map((point) => [point.period, point.bookings, point.revenue]),
            )
          }
        >
          Export CSV
        </button>
      </div>

      <div className="table-wrap table-sticky" role="region" aria-label="Revenue by period" tabIndex={0}>
        <table className="table">
          <caption className="visually-hidden">Revenue grouped by {groupBy}</caption>
          <thead>
            <tr>
              <th scope="col">Period</th>
              <th scope="col" className="num">Paid bookings</th>
              <th scope="col" className="num">Revenue</th>
            </tr>
          </thead>
          <tbody>
            {points.map((point) => (
              <tr key={point.period}>
                <th scope="row">{formatDate(point.period)}</th>
                <td className="num">{formatNumber(point.bookings)}</td>
                <td className="num">{formatRupiah(point.revenue)}</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr>
              <th scope="row">Total</th>
              <td className="num">{formatNumber(totalBookings)}</td>
              <td className="num">{formatRupiah(totalRevenue)}</td>
            </tr>
          </tfoot>
        </table>
      </div>
    </div>
  )
}

function CarsReport({ from, to, canRevenue }: { from: string; to: string; canRevenue: boolean }) {
  const { state, reload } = useResource(
    async (signal) => {
      const [utilization, topCars] = await Promise.all([
        getUtilization(from, to, signal),
        canRevenue ? getTopCars(from, to, 10, signal) : Promise.resolve(null),
      ])
      return { utilization: utilization.data, topCars: topCars?.data ?? null }
    },
    [from, to, canRevenue],
  )
  if (state.status === 'loading') return <Loading label="Loading the vehicle report" />
  if (state.status === 'error') return <Failed message={state.error.message} reload={reload} />
  const { utilization, topCars } = state.data

  return (
    <div className="stack">
      <section className="tiles" aria-label="Fleet utilization">
        <div className="tile tile-main">
          <span className="tile-number">{Math.round(utilization.fleet.utilization_percent)}%</span>
          <span className="tile-label">fleet in use</span>
        </div>
        <div className="tile">
          <span className="tile-number">{formatNumber(utilization.fleet.used_days)}</span>
          <span className="tile-label">rented days</span>
        </div>
        <div className="tile">
          <span className="tile-number">{formatNumber(utilization.fleet.available_days)}</span>
          <span className="tile-label">available days</span>
        </div>
      </section>

      <div className="list-head">
        <h2>Utilization by car</h2>
        <button
          type="button"
          className="btn"
          onClick={() =>
            downloadCsv(
              `cars-utilization-${from}-to-${to}.csv`,
              ['Car', 'Plate', 'Status', 'Rented days', 'Maintenance days', 'Available days', 'Utilization (%)'],
              utilization.cars.map((car) => [`${car.brand} ${car.model}`, car.plate_number, car.status, car.used_days, car.maintenance_days, car.available_days, Math.round(car.utilization_percent)]),
            )
          }
        >
          Export CSV
        </button>
      </div>

      <div className="table-wrap table-sticky" role="region" aria-label="Car utilization" tabIndex={0}>
        <table className="table">
          <caption className="visually-hidden">Utilization per car</caption>
          <thead>
            <tr>
              <th scope="col">Car</th>
              <th scope="col">Plate</th>
              <th scope="col" className="num">Rented</th>
              <th scope="col" className="num">Maintenance</th>
              <th scope="col" className="num">Available</th>
              <th scope="col" className="num">Use</th>
            </tr>
          </thead>
          <tbody>
            {utilization.cars.map((car) => (
              <tr key={car.car_id}>
                <th scope="row">
                  {car.brand} {car.model}
                </th>
                <td className="mono nowrap">{car.plate_number}</td>
                <td className="num">{formatNumber(car.used_days)}</td>
                <td className="num">{formatNumber(car.maintenance_days)}</td>
                <td className="num">{formatNumber(car.available_days)}</td>
                <td className="num">{Math.round(car.utilization_percent)}%</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {topCars && topCars.length > 0 && (
        <>
          <h2>Top earning cars</h2>
          <div className="table-wrap table-sticky" role="region" aria-label="Top earning cars" tabIndex={0}>
            <table className="table">
              <caption className="visually-hidden">Top earning cars in the selected period</caption>
              <thead>
                <tr>
                  <th scope="col">Car</th>
                  <th scope="col" className="num">Revenue</th>
                </tr>
              </thead>
              <tbody>
                {topCars.map((car) => (
                  <tr key={car.car_id}>
                    <th scope="row">
                      {car.brand} {car.model}
                    </th>
                    <td className="num">{formatRupiah(car.revenue)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  )
}

function SettlementReport({ from, to }: { from: string; to: string }) {
  const [params, setParams] = useSearchParams()
  const page = Math.max(1, Number(params.get('page')) || 1)
  const { state, reload } = useResource(
    async (signal) => {
      const [summary, entries] = await Promise.all([getCommissionSummary(from, to, signal), getCommissionEntries(from, to, page, 50, signal)])
      return { summary: summary.data, entries }
    },
    [from, to, page],
  )
  if (state.status === 'loading') return <Loading label="Loading the settlement report" />
  if (state.status === 'error') return <Failed message={state.error.message} reload={reload} />
  const { summary, entries } = state.data

  return (
    <div className="stack">
      <section className="tiles" aria-label="Settlement summary">
        <div className="tile tile-main">
          <span className="tile-number">{formatRupiah(summary.operator_amount)}</span>
          <span className="tile-label">operator net</span>
        </div>
        <div className="tile">
          <span className="tile-number">{formatRupiah(summary.base_amount)}</span>
          <span className="tile-label">payments received</span>
        </div>
        <div className="tile">
          <span className="tile-number">{formatRupiah(summary.mdr_amount)}</span>
          <span className="tile-label">gateway MDR</span>
        </div>
        <div className="tile">
          <span className="tile-number">{formatRupiah(summary.commission_amount)}</span>
          <span className="tile-label">platform commission</span>
        </div>
      </section>

      <div className="list-head">
        <p className="muted" aria-live="polite">
          {formatNumber(entries.meta.total)} {entries.meta.total === 1 ? 'entry' : 'entries'}
        </p>
        {entries.data.length > 0 && (
          <button
            type="button"
            className="btn"
            onClick={() =>
              downloadCsv(
                `settlement-${from}-to-${to}.csv`,
                ['Booking', 'Kind', 'Base (Rp)', 'MDR (Rp)', 'Commission (Rp)', 'Operator (Rp)', 'Statement', 'Recorded'],
                entries.data.map((entry) => [
                  entry.booking_code,
                  entry.kind,
                  entry.base_amount,
                  entry.mdr_amount,
                  entry.commission_amount,
                  entry.operator_amount,
                  entry.statement ?? 'Unbilled',
                  entry.created_at,
                ]),
              )
            }
          >
            Export CSV
          </button>
        )}
      </div>

      {entries.data.length === 0 ? (
        <div className="panel">
          <p>No settlement entry in this period.</p>
        </div>
      ) : (
        <>
          <div className="table-wrap table-sticky" role="region" aria-label="Settlement ledger" tabIndex={0}>
            <table className="table">
              <caption className="visually-hidden">Settlement ledger entries</caption>
              <thead>
                <tr>
                  <th scope="col">Booking</th>
                  <th scope="col">Kind</th>
                  <th scope="col" className="num">Base</th>
                  <th scope="col" className="num">MDR</th>
                  <th scope="col" className="num">Commission</th>
                  <th scope="col" className="num">Operator</th>
                  <th scope="col">Statement</th>
                  <th scope="col">Recorded</th>
                </tr>
              </thead>
              <tbody>
                {entries.data.map((entry) => (
                  <tr key={entry.id}>
                    <th scope="row" className="mono nowrap">
                      <Link to={`/bookings/${entry.booking_id}`}>{entry.booking_code}</Link>
                    </th>
                    <td className="nowrap">{entry.kind}</td>
                    <td className="num">{formatRupiah(entry.base_amount)}</td>
                    <td className="num">{formatRupiah(entry.mdr_amount)}</td>
                    <td className="num">{formatRupiah(entry.commission_amount)}</td>
                    <td className="num">{formatRupiah(entry.operator_amount)}</td>
                    <td className="mono nowrap">{entry.statement ?? 'Unbilled'}</td>
                    <td className="nowrap">{formatDateTime(entry.created_at)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pager
            page={entries.meta.page}
            perPage={entries.meta.per_page}
            total={entries.meta.total}
            onPage={(nextPage) => {
              const next = new URLSearchParams(params)
              next.set('page', String(nextPage))
              setParams(next, { replace: true })
            }}
          />
        </>
      )}
    </div>
  )
}
