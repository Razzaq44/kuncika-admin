import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { asStaff, json, renderApp } from './test/helpers'

const reportPermissions = ['report.revenue.read', 'report.fleet.read', 'commission.read']

const summary = {
  revenue: 1500000,
  bookings: 3,
  days: 5,
  late_fees: 100000,
  average_booking_value: 500000,
  from: '2026-12-01',
  to: '2027-01-01',
  bookings_by_status: { cancelled: 1, expired: 2 },
}
const salesDetails = {
  previous_revenue: 1000000,
  previous_bookings: 2,
  subtotal_amount: 1650000,
  discount_amount: 250000,
  voucher_discount_amount: 50000,
  refund_amount: 300000,
  promotions: [{ name: 'Holiday Sale', code: 'HOLIDAY', bookings: 2, discount_amount: 250000 }],
}
const rentalTypes = [
  { rental_type: 'self_drive', revenue: 900000, bookings: 2, days: 3, average_booking_value: 450000 },
  { rental_type: 'with_driver', revenue: 600000, bookings: 1, days: 2, average_booking_value: 600000 },
]
const revenue = {
  from: '2026-12-01',
  to: '2027-01-01',
  group_by: 'day',
  points: [
    { period: '2026-12-01', revenue: 500000, bookings: 1 },
    { period: '2026-12-02', revenue: 1000000, bookings: 2 },
  ],
}
const utilization = {
  fleet: { used_days: 5, available_days: 60, utilization_percent: 8.3 },
  cars: [{ car_id: 'c1', slug: 'honda-brio-2023', brand: 'Honda', model: 'Brio', plate_number: 'B 1234 ABC', status: 'active', used_days: 5, maintenance_days: 1, available_days: 30, utilization_percent: 16.7 }],
}
const topCars = [{ car_id: 'c1', brand: 'Honda', model: 'Brio', revenue: 1500000 }]
const operations = {
  drivers: [{ driver_id: 'd1', full_name: 'Pak Joko', phone: '081234567801', trips: 3, days: 5, revenue: 1500000 }],
  deposits: {
    collected_count: 1,
    collected_amount: 1000000,
    returned_count: 1,
    returned_amount: 800000,
    kept_amount: 200000,
    items: [
      {
        booking_id: 'b1',
        booking_code: 'RC-20261203-R8XY34',
        customer: 'Dev Customer',
        collected_amount: 1000000,
        returned_amount: 800000,
        kept_amount: 200000,
        deposit_note: 'Test minor scratch',
      },
    ],
  },
}
const commissionSummary = { from: '2026-12-01', to: '2027-01-01', base_amount: 1500000, commission_amount: 150000, mdr_amount: 15000, operator_amount: 1335000 }
const commissionEntries = {
  data: [
    {
      id: 'e1',
      booking_id: 'b1',
      booking_code: 'RC-20261201-AAAAAA',
      kind: 'accrual',
      base_amount: 1500000,
      commission_amount: 150000,
      operator_amount: 1335000,
      mdr_amount: 15000,
      rate_bps: 1000,
      flat_fee: 0,
      created_at: '2026-12-01T04:00:00Z',
      statement: 'ST-202612-0001',
      statement_id: 's1',
      statement_status: 'paid',
      paid_at: '2026-12-03T05:00:00Z',
      payment_reference: 'BCA-TRF-9988',
    },
  ],
  meta: { page: 1, per_page: 50, total: 1, total_pages: 1 },
}
const commissionStatements = {
  data: [
    {
      id: 's1',
      number: 'ST-202612-0001',
      status: 'paid',
      period_start: '2026-12-01',
      period_end: '2026-12-02',
      base_amount: 1500000,
      commission_amount: 150000,
      mdr_amount: 15000,
      operator_amount: 1335000,
      accrued_commission: 150000,
      reversed_commission: 0,
      entries: 1,
      issued_at: '2026-12-02T01:00:00Z',
      due_date: '2026-12-09',
      overdue: false,
      paid_at: '2026-12-03T05:00:00Z',
      payment_reference: 'BCA-TRF-9988',
      voided_at: null,
      void_reason: null,
    },
  ],
  meta: { page: 1, per_page: 50, total: 1, total_pages: 1 },
}

describe('reports', () => {
  it('shows all five report pages for a role with full report permissions', async () => {
    asStaff(
      {
        'GET /reports/summary': json(200, { data: summary }),
        'GET /reports/sales-details': json(200, { data: salesDetails }),
        'GET /reports/rental-type': json(200, { data: rentalTypes }),
        'GET /reports/revenue': json(200, { data: revenue }),
        'GET /reports/utilization': json(200, { data: utilization }),
        'GET /reports/top-cars': json(200, { data: topCars }),
        'GET /reports/operations': json(200, { data: operations }),
        'GET /commission/summary': json(200, { data: commissionSummary }),
        'GET /commission/entries': json(200, commissionEntries),
        'GET /commission/statements': json(200, commissionStatements),
      },
      reportPermissions,
    )
    renderApp('/reports')

    expect(await screen.findByRole('heading', { name: 'Sales report' })).toBeInTheDocument()
    expect(await screen.findByText('Rp 1.500.000')).toBeInTheDocument()
    expect(screen.getByText(/\+50% vs prior period/)).toBeInTheDocument()
    expect(screen.getByText('Holiday Sale')).toBeInTheDocument()

    await userEvent.click(screen.getByRole('link', { name: 'Daily' }))
    expect(await screen.findByRole('heading', { name: 'Daily report' })).toBeInTheDocument()
    expect(await screen.findByRole('img', { name: 'Revenue trend chart' })).toBeInTheDocument()
    expect(screen.getByText('1 Dec 2026')).toBeInTheDocument()

    await userEvent.click(screen.getByRole('link', { name: 'Cars' }))
    expect(await screen.findByRole('heading', { name: 'Cars report' })).toBeInTheDocument()
    expect(await screen.findByText('B 1234 ABC')).toBeInTheDocument()

    await userEvent.click(screen.getByRole('link', { name: 'Drivers' }))
    expect(await screen.findByRole('heading', { name: 'Drivers & deposits' })).toBeInTheDocument()
    expect(await screen.findByText('Pak Joko')).toBeInTheDocument()
    expect(screen.getByText('RC-20261203-R8XY34')).toBeInTheDocument()
    expect(screen.getByText('Test minor scratch')).toBeInTheDocument()

    await userEvent.click(screen.getByRole('link', { name: 'Settlement' }))
    expect(await screen.findByRole('heading', { name: 'Settlement report' })).toBeInTheDocument()
    expect(await screen.findByRole('heading', { name: 'Settlement payouts' })).toBeInTheDocument()
    expect(screen.getByText('BCA-TRF-9988')).toBeInTheDocument()
    expect(await screen.findByText('RC-20261201-AAAAAA')).toBeInTheDocument()
    expect(screen.getAllByText('Rp 1.335.000').length).toBeGreaterThan(0)
    await userEvent.click(screen.getByRole('button', { name: 'Detail for RC-20261201-AAAAAA' }))
    expect(await screen.findByText(/Partner net Rp\s?1\.335\.000/)).toBeInTheDocument()
  })

  it('hides the Settlement link when commission.read is missing', async () => {
    asStaff(
      {
        'GET /reports/summary': json(200, { data: summary }),
        'GET /reports/sales-details': json(200, { data: salesDetails }),
        'GET /reports/rental-type': json(200, { data: rentalTypes }),
      },
      ['report.revenue.read', 'report.fleet.read'],
    )
    renderApp('/reports')
    expect(await screen.findByRole('link', { name: 'Sales' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Daily' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Cars' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Drivers' })).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Settlement' })).not.toBeInTheDocument()
  })
})
