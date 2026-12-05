import { Fragment, useState, type ReactNode } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import {
  getCommissionEntries,
  getCommissionSummary,
  getOperationsReport,
  getRentalType,
  getRevenue,
  getSalesDetails,
  getSummary,
  getTopCars,
  getUtilization,
  listStatements,
} from '../api/queries'
import { useAuth } from '../auth/AuthContext'
import { DateRangeFields } from '../components/DateRange'
import { Pager } from '../components/Pager'
import { StatementStatus } from '../components/StatementStatus'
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

export function DriversReportPage() {
  return <ReportShell title="Drivers & deposits">{(from, to) => <DriversReport from={from} to={to} />}</ReportShell>
}

export function SettlementReportPage() {
  return <ReportShell title="Settlement report">{(from, to) => <SettlementReport from={from} to={to} />}</ReportShell>
}

function SalesReport({ from, to }: { from: string; to: string }) {
  const { state, reload } = useResource(
    async (signal) => {
      const [summary, byType, details] = await Promise.all([
        getSummary(from, to, signal),
        getRentalType(from, to, signal),
        getSalesDetails(from, to, signal),
      ])
      return { summary: summary.data, byType: byType.data, details: details.data }
    },
    [from, to],
  )
  if (state.status === 'loading') return <Loading label="Loading the sales report" />
  if (state.status === 'error') return <Failed message={state.error.message} reload={reload} />
  const { summary, byType, details } = state.data
  const average = summary.bookings > 0 ? Math.round(summary.revenue / summary.bookings) : 0
  const change = details.previous_revenue > 0 ? Math.round(((summary.revenue - details.previous_revenue) / details.previous_revenue) * 100) : null
  const byStatus = summary.bookings_by_status ?? {}
  const cancelled = byStatus.cancelled ?? 0
  const expired = byStatus.expired ?? 0

  return (
    <div className="stack">
      <section className="tiles" aria-label="Sales summary">
        <div className="tile tile-main">
          <span className="tile-number">{formatRupiah(summary.revenue)}</span>
          <span className="tile-label">total revenue</span>
          <span className="sub">
            {change === null ? 'No prior period revenue' : `${change >= 0 ? '+' : ''}${change}% vs prior period (${formatRupiah(details.previous_revenue)})`}
          </span>
        </div>
        <div className="tile">
          <span className="tile-number">{formatNumber(summary.bookings)}</span>
          <span className="tile-label">{summary.bookings === 1 ? 'paid booking' : 'paid bookings'}</span>
          <span className="sub">{formatRupiah(average)} avg</span>
        </div>
        <div className="tile">
          <span className="tile-number">{formatRupiah(details.discount_amount)}</span>
          <span className="tile-label">discounts given</span>
          <span className="sub">{formatRupiah(details.voucher_discount_amount)} from vouchers</span>
        </div>
        <div className="tile">
          <span className="tile-number">{formatRupiah(summary.late_fees)}</span>
          <span className="tile-label">late fees</span>
          <span className="sub">{formatRupiah(details.subtotal_amount)} gross subtotal</span>
        </div>
        <div className="tile">
          <span className="tile-number">{formatRupiah(details.refund_amount)}</span>
          <span className="tile-label">refunded</span>
          <span className="sub">
            {formatNumber(cancelled)} cancelled · {formatNumber(expired)} expired
          </span>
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

      <div className="list-head">
        <h2>Promotions & vouchers used</h2>
        {details.promotions.length > 0 && (
          <button
            type="button"
            className="btn"
            onClick={() =>
              downloadCsv(
                `promotions-${from}-to-${to}.csv`,
                ['Name', 'Code', 'Bookings', 'Discount (Rp)'],
                details.promotions.map((row) => [row.name, row.code ?? 'Auto', row.bookings, row.discount_amount]),
              )
            }
          >
            Export CSV
          </button>
        )}
      </div>

      {details.promotions.length === 0 ? (
        <div className="panel">
          <p>No promotion or voucher was used in this period.</p>
        </div>
      ) : (
        <div className="table-wrap table-sticky" role="region" aria-label="Promotions and vouchers used" tabIndex={0}>
          <table className="table">
            <caption className="visually-hidden">Promotions and vouchers used in the selected period</caption>
            <thead>
              <tr>
                <th scope="col">Name</th>
                <th scope="col">Code</th>
                <th scope="col" className="num">Bookings</th>
                <th scope="col" className="num">Discount</th>
              </tr>
            </thead>
            <tbody>
              {details.promotions.map((row, index) => (
                <tr key={`${row.name}-${index}`}>
                  <th scope="row">{row.name}</th>
                  <td className="mono nowrap">{row.code ?? 'Automatic'}</td>
                  <td className="num">{formatNumber(row.bookings)}</td>
                  <td className="num">{formatRupiah(row.discount_amount)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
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
  const maxRevenue = Math.max(...points.map((point) => point.revenue), 1)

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

      {points.length > 0 && (
        <div className="panel">
          <svg className="chart-svg" viewBox={`0 0 ${Math.max(points.length * 24, 120)} 140`} preserveAspectRatio="none" role="img" aria-label="Revenue trend chart">
            {points.map((point, index) => {
              const height = point.revenue > 0 ? Math.max(4, Math.round((point.revenue / maxRevenue) * 124)) : 2
              const x = index * 24 + 4
              const y = 136 - height
              return (
                <rect key={point.period} className="chart-bar" x={x} y={y} width={16} height={height} rx={3}>
                  <title>{`${formatDate(point.period)}: ${formatRupiah(point.revenue)} (${point.bookings})`}</title>
                </rect>
              )
            })}
          </svg>
        </div>
      )}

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

function DriversReport({ from, to }: { from: string; to: string }) {
  const { state, reload } = useResource((signal) => getOperationsReport(from, to, signal), [from, to])
  if (state.status === 'loading') return <Loading label="Loading the drivers and deposits report" />
  if (state.status === 'error') return <Failed message={state.error.message} reload={reload} />
  const { drivers, deposits } = state.data.data

  return (
    <div className="stack">
      <div className="list-head">
        <h2>Driver performance</h2>
        {drivers.length > 0 && (
          <button
            type="button"
            className="btn"
            onClick={() =>
              downloadCsv(
                `drivers-${from}-to-${to}.csv`,
                ['Driver', 'Phone', 'Trips', 'Days', 'Daily wage (Rp)', 'Base wage (Rp)', 'Overtime (Rp)', 'Total pay (Rp)', 'Revenue (Rp)'],
                drivers.map((driver) => {
                  const pay = driver as typeof driver & { daily_wage?: number; base_wage?: number; overtime_fee?: number; total_pay?: number }
                  return [
                    driver.full_name,
                    driver.phone,
                    driver.trips,
                    driver.days,
                    pay.daily_wage ?? 0,
                    pay.base_wage ?? 0,
                    pay.overtime_fee ?? 0,
                    pay.total_pay ?? 0,
                    driver.revenue,
                  ]
                }),
              )
            }
          >
            Export CSV
          </button>
        )}
      </div>

      {drivers.length === 0 ? (
        <div className="panel">
          <p>No driver trip in this period.</p>
        </div>
      ) : (
        <div className="table-wrap table-sticky" role="region" aria-label="Driver performance" tabIndex={0}>
          <table className="table">
            <caption className="visually-hidden">Trips and revenue per driver</caption>
            <thead>
              <tr>
                <th scope="col">Driver</th>
                <th scope="col">Phone</th>
                <th scope="col" className="num">Trips</th>
                <th scope="col" className="num">Days</th>
                <th scope="col" className="num">Daily wage</th>
                <th scope="col" className="num">Overtime</th>
                <th scope="col" className="num">Total pay</th>
                <th scope="col" className="num">Revenue</th>
              </tr>
            </thead>
            <tbody>
              {drivers.map((driver) => {
                const pay = driver as typeof driver & { daily_wage?: number; base_wage?: number; overtime_fee?: number; total_pay?: number }
                return (
                  <tr key={driver.driver_id}>
                    <th scope="row">
                      <Link to={`/drivers/${driver.driver_id}`}>{driver.full_name}</Link>
                    </th>
                    <td className="nowrap">{driver.phone}</td>
                    <td className="num">{formatNumber(driver.trips)}</td>
                    <td className="num">{formatNumber(driver.days)}</td>
                    <td className="num">{formatRupiah(pay.daily_wage ?? 0)}</td>
                    <td className="num">{formatRupiah(pay.overtime_fee ?? 0)}</td>
                    <td className="num">
                      <strong>{formatRupiah(pay.total_pay ?? 0)}</strong>
                    </td>
                    <td className="num">{formatRupiah(driver.revenue)}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}

      <div className="list-head">
        <h2>Non-member deposits</h2>
        {deposits.items.length > 0 && (
          <button
            type="button"
            className="btn"
            onClick={() =>
              downloadCsv(
                `deposits-${from}-to-${to}.csv`,
                ['Booking', 'Customer', 'Collected (Rp)', 'Returned (Rp)', 'Kept (Rp)', 'Note'],
                deposits.items.map((item) => [item.booking_code, item.customer, item.collected_amount, item.returned_amount ?? '', item.kept_amount, item.deposit_note ?? '']),
              )
            }
          >
            Export CSV
          </button>
        )}
      </div>

      <section className="tiles" aria-label="Deposit summary">
        <div className="tile tile-main">
          <span className="tile-number">{formatRupiah(deposits.collected_amount)}</span>
          <span className="tile-label">collected ({formatNumber(deposits.collected_count)})</span>
        </div>
        <div className="tile">
          <span className="tile-number">{formatRupiah(deposits.returned_amount)}</span>
          <span className="tile-label">returned ({formatNumber(deposits.returned_count)})</span>
        </div>
        <div className="tile">
          <span className="tile-number">{formatRupiah(deposits.kept_amount)}</span>
          <span className="tile-label">kept for damages</span>
        </div>
      </section>

      {deposits.items.length === 0 ? (
        <div className="panel">
          <p>No non-member deposit in this period.</p>
        </div>
      ) : (
        <div className="table-wrap table-sticky" role="region" aria-label="Non-member deposits" tabIndex={0}>
          <table className="table">
            <caption className="visually-hidden">Non-member deposit handovers</caption>
            <thead>
              <tr>
                <th scope="col">Booking</th>
                <th scope="col">Customer</th>
                <th scope="col" className="num">Collected</th>
                <th scope="col" className="num">Returned</th>
                <th scope="col" className="num">Kept</th>
                <th scope="col">Note</th>
              </tr>
            </thead>
            <tbody>
              {deposits.items.map((item) => (
                <tr key={item.booking_id}>
                  <th scope="row" className="mono nowrap">
                    <Link to={`/bookings/${item.booking_id}`}>{item.booking_code}</Link>
                  </th>
                  <td>{item.customer}</td>
                  <td className="num">{formatRupiah(item.collected_amount)}</td>
                  <td className="num">{item.returned_amount === null ? 'With renter' : formatRupiah(item.returned_amount)}</td>
                  <td className="num">{formatRupiah(item.kept_amount)}</td>
                  <td>{item.deposit_note ?? ''}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}

type SettlementEntryExtra = {
  statement_id?: string | null
  statement_status?: string | null
  paid_at?: string | null
  payment_reference?: string | null
}

function SettlementReport({ from, to }: { from: string; to: string }) {
  const [params, setParams] = useSearchParams()
  const [expandedId, setExpandedId] = useState<string | null>(null)
  const page = Math.max(1, Number(params.get('page')) || 1)
  const { state, reload } = useResource(
    async (signal) => {
      const [summary, entries, statements] = await Promise.all([
        getCommissionSummary(from, to, signal),
        getCommissionEntries(from, to, page, 50, signal),
        listStatements({ page: 1, per_page: 50 }, signal).catch(() => ({
          data: [],
          meta: { page: 1, per_page: 50, total: 0, total_pages: 1 },
        })),
      ])
      return { summary: summary.data, entries, statements: statements.data }
    },
    [from, to, page],
  )
  if (state.status === 'loading') return <Loading label="Loading the settlement report" />
  if (state.status === 'error') return <Failed message={state.error.message} reload={reload} />
  const { summary, entries, statements } = state.data
  const paidStatements = statements.filter((item) => item.status === 'paid')
  const totalPaidToPartner = paidStatements.reduce((sum, item) => sum + item.operator_amount, 0)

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
        <div className="tile">
          <span className="tile-number">{formatRupiah(totalPaidToPartner)}</span>
          <span className="tile-label">settled to partner ({paidStatements.length} paid)</span>
        </div>
      </section>

      {statements.length > 0 && (
        <div className="stack">
          <h2>Settlement payouts</h2>
          <div className="list-head">
            <p className="muted">
              {formatNumber(statements.length)} {statements.length === 1 ? 'statement' : 'statements'}
            </p>
            <button
              type="button"
              className="btn"
              onClick={() =>
                downloadCsv(
                  `settlement-payouts-${from}-to-${to}.csv`,
                  ['Statement', 'Period start', 'Period end', 'Status', 'Entries', 'Payments (Rp)', 'MDR (Rp)', 'Commission (Rp)', 'Paid to partner (Rp)', 'Paid at', 'Reference'],
                  statements.map((item) => [
                    item.number,
                    item.period_start,
                    item.period_end,
                    item.overdue ? 'overdue' : item.status,
                    item.entries,
                    item.base_amount,
                    item.mdr_amount,
                    item.commission_amount,
                    item.operator_amount,
                    item.paid_at ?? '',
                    item.payment_reference ?? '',
                  ]),
                )
              }
            >
              Export payouts CSV
            </button>
          </div>
          <div className="table-wrap table-sticky" role="region" aria-label="Settlement payouts" tabIndex={0}>
            <table className="table">
              <caption className="visually-hidden">Settlement payouts from Kuncika to partner</caption>
              <thead>
                <tr>
                  <th scope="col">Statement</th>
                  <th scope="col">Period</th>
                  <th scope="col">Status</th>
                  <th scope="col" className="num">Payments</th>
                  <th scope="col" className="num">MDR</th>
                  <th scope="col" className="num">Commission</th>
                  <th scope="col" className="num">Paid to partner</th>
                  <th scope="col">Settlement proof</th>
                </tr>
              </thead>
              <tbody>
                {statements.map((item) => (
                  <tr key={item.id}>
                    <th scope="row" className="mono nowrap">
                      <Link to={`/commission/${item.id}`}>{item.number}</Link>
                      <span className="sub">
                        {formatNumber(item.entries)} {item.entries === 1 ? 'entry' : 'entries'}
                      </span>
                    </th>
                    <td className="nowrap">
                      {formatDate(item.period_start)}
                      <span className="sub">to {formatDate(item.period_end)}</span>
                    </td>
                    <td className="nowrap">
                      <StatementStatus statement={item} />
                    </td>
                    <td className="num">{formatRupiah(item.base_amount)}</td>
                    <td className="num">{formatRupiah(item.mdr_amount)}</td>
                    <td className="num">{formatRupiah(item.commission_amount)}</td>
                    <td className="num">
                      <strong>{formatRupiah(item.operator_amount)}</strong>
                    </td>
                    <td className="nowrap">
                      {item.paid_at ? (
                        <>
                          {formatDateTime(item.paid_at)}
                          {item.payment_reference && <span className="sub mono">{item.payment_reference}</span>}
                        </>
                      ) : (
                        <span className="muted">Due {formatDate(item.due_date)}</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <h2>Settlement ledger</h2>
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
                ['Booking', 'Kind', 'Base (Rp)', 'MDR (Rp)', 'Rate (%)', 'Flat fee (Rp)', 'Commission (Rp)', 'Operator (Rp)', 'Statement', 'Statement status', 'Paid at', 'Payment reference', 'Recorded'],
                entries.data.map((entry) => {
                  const extra = entry as typeof entry & SettlementEntryExtra
                  return [
                    entry.booking_code,
                    entry.kind,
                    entry.base_amount,
                    entry.mdr_amount,
                    (entry.rate_bps / 100).toFixed(2),
                    entry.flat_fee,
                    entry.commission_amount,
                    entry.operator_amount,
                    entry.statement ?? 'Unbilled',
                    extra.statement_status ?? 'unbilled',
                    extra.paid_at ?? '',
                    extra.payment_reference ?? '',
                    entry.created_at,
                  ]
                }),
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
                  <th scope="col">Detail</th>
                </tr>
              </thead>
              <tbody>
                {entries.data.map((entry) => {
                  const extra = entry as typeof entry & SettlementEntryExtra
                  const open = expandedId === entry.id
                  const ratePct = (entry.rate_bps / 100).toFixed(2)
                  return (
                    <Fragment key={entry.id}>
                      <tr>
                        <th scope="row" className="mono nowrap">
                          <Link to={`/bookings/${entry.booking_id}`}>{entry.booking_code}</Link>
                        </th>
                        <td className="nowrap">{entry.kind}</td>
                        <td className="num">{formatRupiah(entry.base_amount)}</td>
                        <td className="num">{formatRupiah(entry.mdr_amount)}</td>
                        <td className="num">
                          {formatRupiah(entry.commission_amount)}
                          <span className="sub">
                            {ratePct}%{entry.flat_fee > 0 ? ` + ${formatRupiah(entry.flat_fee)}` : ''}
                          </span>
                        </td>
                        <td className="num">
                          <strong>{formatRupiah(entry.operator_amount)}</strong>
                        </td>
                        <td className="nowrap">
                          {entry.statement ? (
                            <>
                              {extra.statement_id ? (
                                <Link className="mono" to={`/commission/${extra.statement_id}`}>
                                  {entry.statement}
                                </Link>
                              ) : (
                                <span className="mono">{entry.statement}</span>
                              )}
                              {extra.statement_status === 'paid' && extra.paid_at && (
                                <span className="sub">Paid {formatDate(extra.paid_at)}</span>
                              )}
                              {extra.statement_status === 'issued' && <span className="sub">Waiting for payment</span>}
                              {extra.statement_status === 'void' && <span className="sub">Void</span>}
                            </>
                          ) : (
                            'Unbilled'
                          )}
                        </td>
                        <td className="nowrap">{formatDateTime(entry.created_at)}</td>
                        <td className="nowrap">
                          <button
                            type="button"
                            className="btn btn-plain"
                            aria-expanded={open}
                            aria-label={`Detail for ${entry.booking_code}`}
                            onClick={() => setExpandedId(open ? null : entry.id)}
                          >
                            {open ? 'Hide' : 'Detail'}
                          </button>
                        </td>
                      </tr>
                      {open && (
                        <tr className="row-detail">
                          <td colSpan={9}>
                            <div className="row-detail-grid">
                              <div>
                                <span className="muted">Payout formula: </span>
                                Base {formatRupiah(entry.base_amount)} − MDR {formatRupiah(entry.mdr_amount)} − Commission ({ratePct}%
                                {entry.flat_fee > 0 ? ` + ${formatRupiah(entry.flat_fee)}` : ''}) {formatRupiah(entry.commission_amount)} ={' '}
                                <strong>Partner net {formatRupiah(entry.operator_amount)}</strong>
                              </div>
                              <div>
                                <span className="muted">Settlement status: </span>
                                {extra.statement_status === 'paid' && extra.paid_at ? (
                                  <>
                                    Settled via <strong>{entry.statement}</strong> on {formatDateTime(extra.paid_at)}
                                    {extra.payment_reference ? ` (Ref: ${extra.payment_reference})` : ''}
                                  </>
                                ) : entry.statement ? (
                                  <>
                                    Included in <strong>{entry.statement}</strong> ({extra.statement_status ?? 'issued'})
                                  </>
                                ) : (
                                  'Not yet billed into a settlement statement'
                                )}
                              </div>
                            </div>
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  )
                })}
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
