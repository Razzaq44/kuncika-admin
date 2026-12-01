import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { todayInJakarta } from './lib/format'
import { asStaff, json, renderApp } from './test/helpers'

const statement = (overrides: Record<string, unknown> = {}) => ({
  id: 's1',
  number: 'CS-00001',
  status: 'issued',
  period_start: '2026-11-01',
  period_end: '2026-12-01',
  base_amount: 10000000,
  commission_amount: 900000,
  mdr_amount: 200000,
  operator_amount: 8900000,
  accrued_commission: 900000,
  reversed_commission: 0,
  entries: 4,
  issued_at: '2026-12-01T03:00:00Z',
  due_date: '2026-12-15',
  overdue: false,
  paid_at: null,
  payment_reference: null,
  voided_at: null,
  void_reason: null,
  ...overrides,
})

const entry = (overrides: Record<string, unknown> = {}) => ({
  id: 'e1',
  booking_id: 'b1',
  booking_code: 'RC-20261120-ABCDEF',
  kind: 'accrual',
  base_amount: 2500000,
  commission_amount: 225000,
  operator_amount: 2225000,
  mdr_amount: 50000,
  rate_bps: 1000,
  flat_fee: 0,
  created_at: '2026-11-20T04:00:00Z',
  statement: 'CS-00001',
  ...overrides,
})

const page = (rows: unknown[]) => json(200, { data: rows, meta: { page: 1, per_page: 20, total: rows.length } })

const summary = json(200, { data: { from: '2026-12-01', to: '2027-01-01', base_amount: 5000000, commission_amount: 450000, mdr_amount: 100000, operator_amount: 4450000, accrued_commission: 450000, reversed_commission: 0, entries: 2 } })

const preview = (overrides: Record<string, unknown> = {}) =>
  json(200, { data: { period_start: '2026-11-20', period_end: todayInJakarta(), base_amount: 3000000, commission_amount: 270000, mdr_amount: 60000, operator_amount: 2670000, accrued_commission: 270000, reversed_commission: 0, entries: 3, ...overrides } })

const biller = ['commission.read', 'commission.bill', 'settings.manage']

describe('the commission page', () => {
  it('has a sidebar link for a role that may see the commission', async () => {
    asStaff({}, ['commission.read'])
    renderApp('/')
    expect(await screen.findByRole('link', { name: 'Commission' })).toHaveAttribute('href', '/commission')
  })

  it('shows what is not billed yet, this month, and the statements with their state', async () => {
    asStaff(
      {
        'GET /commission/summary': summary,
        'GET /commission/statements/preview': preview(),
        'GET /commission/statements': page([
          statement(),
          statement({ id: 's2', number: 'CS-00002', status: 'issued', overdue: true }),
          statement({ id: 's3', number: 'CS-00003', status: 'paid' }),
          statement({ id: 's4', number: 'CS-00004', status: 'void' }),
          statement({ id: 's5', number: 'CS-00005', commission_amount: -50000 }),
        ]),
      },
      biller,
    )
    renderApp('/commission')
    expect(await screen.findByRole('heading', { name: 'Not billed yet' })).toBeInTheDocument()
    expect(await screen.findByText(/270\.000/)).toBeInTheDocument()
    expect(screen.getByText(/commission owed from 3 entries/)).toBeInTheDocument()
    expect(screen.getByText('commission this month')).toBeInTheDocument()
    const rows = (await screen.findAllByRole('row')).slice(1)
    expect(within(rows[0]).getByRole('link', { name: 'CS-00001' })).toHaveAttribute('href', '/commission/s1')
    expect(within(rows[0]).getByText('Waiting for payment')).toBeInTheDocument()
    expect(within(rows[1]).getByText('Overdue')).toBeInTheDocument()
    expect(within(rows[2]).getByText('Paid')).toBeInTheDocument()
    expect(within(rows[3]).getByText('Void')).toBeInTheDocument()
    expect(within(rows[4]).getByText('credit for the partner')).toBeInTheDocument()
  })

  it('sends the chosen status to the API', async () => {
    const seen: string[] = []
    asStaff({ 'GET /commission/summary': summary, 'GET /commission/statements/preview': preview({ entries: 0 }), 'GET /commission/statements': (request) => (seen.push(new URL(request.url).search), page([])) }, biller)
    renderApp('/commission')
    await userEvent.selectOptions(await screen.findByLabelText('Show'), 'paid')
    await waitFor(() => expect(seen.at(-1)).toContain('status=paid'))
    expect(await screen.findByText('No statement matches this filter.')).toBeInTheDocument()
  })

  it('says when nothing is waiting and offers no Issue button', async () => {
    asStaff({ 'GET /commission/summary': summary, 'GET /commission/statements/preview': preview({ entries: 0, period_start: null }), 'GET /commission/statements': page([]) }, biller)
    renderApp('/commission')
    expect(await screen.findByText(/Nothing is waiting/)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Issue statement' })).not.toBeInTheDocument()
    expect(await screen.findByText('No statement has been issued yet.')).toBeInTheDocument()
  })

  it('has no Issue button and no link to the rates for a role that may only look', async () => {
    asStaff({ 'GET /commission/summary': summary, 'GET /commission/statements/preview': preview(), 'GET /commission/statements': page([]) }, ['commission.read'])
    renderApp('/commission')
    await screen.findByText(/commission owed from 3 entries/)
    expect(screen.queryByRole('button', { name: 'Issue statement' })).not.toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Change the rates' })).not.toBeInTheDocument()
  })
})

describe('issuing a statement', () => {
  it('shows what it bills and names the amount on the button', async () => {
    let body: unknown
    asStaff(
      {
        'GET /commission/summary': summary,
        'GET /commission/statements/preview': preview(),
        'GET /commission/statements': page([]),
        'POST /commission/statements': async (request: Request) => {
          body = await request.json()
          return json(201, { data: statement() })
        },
        'GET /commission/statements/s1': json(200, { data: statement() }),
        'GET /commission/statements/s1/entries': page([entry()]),
      },
      biller,
    )
    renderApp('/commission')
    await userEvent.click(await screen.findByRole('button', { name: 'Issue statement' }))
    const dialog = await screen.findByRole('dialog')
    expect(await within(dialog).findByText('Gateway fees (MDR)')).toBeInTheDocument()
    await userEvent.click(within(dialog).getByRole('button', { name: /Issue Rp.*270\.000/ }))
    expect(await screen.findByText('CS-00001 is issued.')).toBeInTheDocument()
    expect(body).toEqual({ period_end: todayInJakarta() })
  })

  it('shows the reason when the API refuses', async () => {
    asStaff(
      {
        'GET /commission/summary': summary,
        'GET /commission/statements/preview': preview(),
        'GET /commission/statements': page([]),
        'POST /commission/statements': json(409, { error: { code: 'nothing_to_bill', message: 'Nothing to bill' } }),
      },
      biller,
    )
    renderApp('/commission')
    await userEvent.click(await screen.findByRole('button', { name: 'Issue statement' }))
    const dialog = await screen.findByRole('dialog')
    await userEvent.click(await within(dialog).findByRole('button', { name: /Issue Rp/ }))
    expect(await within(dialog).findByText('Nothing to bill')).toBeInTheDocument()
  })
})

describe('a statement', () => {
  const open = (routes: Record<string, never> = {}, row = statement()) => {
    asStaff({ 'GET /commission/statements/s1': json(200, { data: row }), 'GET /commission/statements/s1/entries': page([entry(), entry({ id: 'e2', kind: 'reversal', base_amount: -500000, commission_amount: -45000, mdr_amount: 0 })]), ...routes }, biller)
    renderApp('/commission/s1')
  }

  it('shows the amounts, what the partner keeps, and the lines', async () => {
    open()
    expect(await screen.findByRole('heading', { name: 'CS-00001' })).toBeInTheDocument()
    expect(screen.getByText('Commission owed')).toBeInTheDocument()
    expect(screen.getByText('The partner keeps')).toBeInTheDocument()
    expect(screen.getByText(/8\.900\.000/)).toBeInTheDocument()
    const rows = (await screen.findAllByRole('row')).slice(1)
    expect(within(rows[0]).getByText('RC-20261120-ABCDEF')).toBeInTheDocument()
    expect(within(rows[0]).getByText(/10% of the payment after MDR/)).toBeInTheDocument()
    expect(within(rows[1]).getByText('Refund, taken back')).toBeInTheDocument()
  })

  it('marks it paid with a reference', async () => {
    let body: unknown
    open({
      'POST /commission/statements/s1/paid': async (request: Request) => {
        body = await request.json()
        return json(200, { data: statement({ status: 'paid', paid_at: '2026-12-02T03:00:00Z', payment_reference: 'TRF-77' }) })
      },
    } as never)
    await userEvent.click(await screen.findByRole('button', { name: 'Mark as paid' }))
    const dialog = screen.getByRole('dialog')
    await userEvent.type(within(dialog).getByLabelText('Transfer reference (optional)'), 'TRF-77')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Mark as paid' }))
    expect(await screen.findByText('CS-00001 is marked as paid.')).toBeInTheDocument()
    expect(body).toEqual({ reference: 'TRF-77' })
    await userEvent.click(screen.getByRole('button', { name: 'OK' }))
    expect(screen.queryByRole('button', { name: 'Mark as paid' })).not.toBeInTheDocument()
    expect(screen.getByText(/TRF-77/)).toBeInTheDocument()
  })

  it('voids it after a question and says what happens to the lines', async () => {
    let body: unknown
    open({
      'POST /commission/statements/s1/void': async (request: Request) => {
        body = await request.json()
        return json(200, { data: statement({ status: 'void', voided_at: '2026-12-02T03:00:00Z', void_reason: 'Wrong period' }) })
      },
    } as never)
    await userEvent.click(await screen.findByRole('button', { name: 'Void statement' }))
    const dialog = screen.getByRole('dialog')
    expect(within(dialog).getByText(/go back to unbilled/)).toBeInTheDocument()
    await userEvent.type(within(dialog).getByLabelText('Reason (optional)'), 'Wrong period')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Void statement' }))
    expect(await screen.findByText(/is voided\. Its entries go into the next statement/)).toBeInTheDocument()
    expect(body).toEqual({ reason: 'Wrong period' })
  })

  it('offers no actions once it is paid or void', async () => {
    open({}, statement({ status: 'paid', paid_at: '2026-12-02T03:00:00Z' }))
    await screen.findByRole('heading', { name: 'CS-00001' })
    expect(screen.queryByRole('button', { name: 'Mark as paid' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Void statement' })).not.toBeInTheDocument()
  })

  it('names a credit as a credit', async () => {
    open({}, statement({ commission_amount: -50000 }))
    expect(await screen.findByText('Credit for the partner')).toBeInTheDocument()
  })

  it('says when the statement does not exist', async () => {
    asStaff({ 'GET /commission/statements/zzz': json(404, { error: { code: 'not_found', message: 'Resource not found' } }) }, biller)
    renderApp('/commission/zzz')
    expect(await screen.findByRole('heading', { name: 'Statement not found' })).toBeInTheDocument()
  })
})
