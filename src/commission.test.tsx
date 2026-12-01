import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { asStaff, json, renderApp } from './test/helpers'

const setting = (overrides: Record<string, unknown>) => ({ key: 'commission.rate_bps', type: 'integer', value: 500, default: 0, min: 0, max: 10000, description: 'Platform commission on each payment received, in basis points (100 = 1%).', ...overrides })

const rates = (overrides: Record<string, Record<string, unknown>> = {}) =>
  [
    { payment_type: 'bank_transfer', label: 'Bank transfer', mdr_bps: 0, commission_bps: null },
    { payment_type: 'qris', label: 'QRIS', mdr_bps: 70, commission_bps: null },
    { payment_type: 'credit_card', label: 'Credit card', mdr_bps: 290, commission_bps: 800 },
  ].map((rate) => ({ ...rate, ...overrides[rate.payment_type] }))

const open = (routes: Record<string, never> = {}) => {
  const calls = asStaff({ 'GET /settings': json(200, { data: [setting({})] }), 'GET /commission/rates': json(200, { data: rates() }), ...routes }, ['settings.manage'])
  renderApp('/settings/commission')
  return calls
}

describe('the commission settings', () => {
  it('lists every payment method with its MDR and commission, in percent', async () => {
    open()
    expect(await screen.findByRole('heading', { name: 'Rates per payment method' })).toBeInTheDocument()
    expect(await screen.findByLabelText('MDR (%)', { selector: '[name="qris.mdr"]' })).toHaveValue('0.7')
    expect(screen.getByLabelText('Commission (%)', { selector: '[name="credit_card.commission"]' })).toHaveValue('8')
    expect(screen.getByLabelText('Commission (%)', { selector: '[name="qris.commission"]' })).toHaveValue('')
    expect(screen.getByLabelText('Commission rate (basis points)')).toHaveValue('500')
  })

  it('sends every method with the rates in basis points, and an empty commission as null', async () => {
    let body: unknown
    open({
      'PUT /commission/rates': async (request: Request) => {
        body = await request.json()
        return json(200, { data: rates() })
      },
    } as never)
    const mdr = await screen.findByLabelText('MDR (%)', { selector: '[name="bank_transfer.mdr"]' })
    await userEvent.type(mdr, '1,5')
    await userEvent.click(screen.getByRole('button', { name: 'Save rates' }))
    expect(await screen.findByText(/Rates saved/)).toBeInTheDocument()
    expect(body).toEqual({
      rates: [
        { payment_type: 'bank_transfer', mdr_bps: 150, commission_bps: null },
        { payment_type: 'qris', mdr_bps: 70, commission_bps: null },
        { payment_type: 'credit_card', mdr_bps: 290, commission_bps: 800 },
      ],
    })
  })

  it('refuses a percentage above 100 next to its field, with the cursor in it', async () => {
    const calls = open()
    const field = await screen.findByLabelText('Commission (%)', { selector: '[name="qris.commission"]' })
    await userEvent.type(field, '150')
    await userEvent.click(screen.getByRole('button', { name: 'Save rates' }))
    expect(await screen.findByText(/The commission of QRIS must be a percentage from 0 to 100/)).toBeInTheDocument()
    await waitFor(() => expect(field).toHaveFocus())
    expect(calls.some((call) => call.method === 'PUT')).toBe(false)
  })

  it('keeps the save button off until something changes', async () => {
    open()
    await screen.findByRole('heading', { name: 'Rates per payment method' })
    expect(screen.getByRole('button', { name: 'Save rates' })).toBeDisabled()
  })
})
