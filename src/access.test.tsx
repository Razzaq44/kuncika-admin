import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { asStaff, json, renderApp } from './test/helpers'

const catalog = [
  { key: 'booking.read', label: 'See bookings', group: 'Bookings' },
  { key: 'booking.cancel', label: 'Cancel a booking', group: 'Bookings' },
  { key: 'promotion.manage', label: 'Manage promotions and banners', group: 'Marketing' },
  { key: 'permission.manage', label: 'Change what each role may do', group: 'Settings' },
]

const matrix = () =>
  json(200, {
    data: {
      permissions: catalog,
      roles: [
        { role: 'admin', name: 'Admin', permissions: ['booking.read', 'booking.cancel'] },
        { role: 'management', name: 'Management', permissions: [] },
        { role: 'superadmin', name: 'Superadmin', permissions: catalog.map((item) => item.key) },
      ],
    },
  })

const owner = ['permission.manage', 'appearance.manage']

const logOf = (entries: unknown[] = []) => json(200, { data: entries })

describe('the permissions page', () => {
  it('shows its link only to a role that may change permissions', async () => {
    asStaff({}, ['booking.read'])
    renderApp('/')
    await screen.findByRole('heading', { name: 'Overview' })
    expect(screen.queryByRole('link', { name: 'Permissions' })).not.toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Appearance' })).not.toBeInTheDocument()
  })

  it('has both links for the owner', async () => {
    asStaff({}, owner)
    renderApp('/')
    expect(await screen.findByRole('link', { name: 'Permissions' })).toHaveAttribute('href', '/permissions')
    expect(screen.getByRole('link', { name: 'Appearance' })).toHaveAttribute('href', '/appearance')
  })

  it('shows one role at a time, chosen from a list, and lets the superadmin switch features off', async () => {
    asStaff({ 'GET /admin/permissions': matrix(), 'GET /admin/access-log': logOf() }, owner)
    renderApp('/permissions')
    const role = await screen.findByRole('combobox', { name: 'Role' })
    expect(within(role).getAllByRole('option').map((option) => option.textContent)).toEqual(['Admin', 'Management', 'Superadmin'])
    expect(screen.getByRole('checkbox', { name: /See bookings/ })).toBeChecked()
    expect(screen.getByRole('checkbox', { name: /Manage promotions and banners/ })).not.toBeChecked()
    expect(screen.getByRole('checkbox', { name: /Change what each role may do/ })).toBeDisabled()
    expect(screen.getByText('No changes yet.')).toBeInTheDocument()

    await userEvent.selectOptions(role, 'superadmin')
    expect(screen.getByRole('checkbox', { name: /Cancel a booking/ })).toBeEnabled()
    expect(screen.getByRole('checkbox', { name: /Change what each role may do/ })).toBeChecked()
    expect(screen.getByRole('checkbox', { name: /Change what each role may do/ })).toBeDisabled()
  })

  it('counts the changes, resets them, and saves only the role on screen', async () => {
    const bodies: Record<string, unknown> = {}
    asStaff(
      {
        'GET /admin/permissions': () => matrix(),
        'GET /admin/access-log': () => logOf(),
        'PUT /admin/permissions/admin': async (request: Request) => {
          bodies.admin = await request.json()
          return json(200, { data: { role: 'admin', name: 'Admin', permissions: ['booking.read', 'promotion.manage'] } })
        },
      },
      owner,
    )
    renderApp('/permissions')
    await userEvent.click(await screen.findByRole('checkbox', { name: /Cancel a booking/ }))
    await userEvent.click(screen.getByRole('checkbox', { name: /Manage promotions and banners/ }))
    expect(screen.getByText('2 changes not saved.')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Reset changes' }))
    expect(screen.getByText('No changes yet.')).toBeInTheDocument()
    expect(screen.getByRole('checkbox', { name: /Cancel a booking/ })).toBeChecked()

    await userEvent.click(screen.getByRole('checkbox', { name: /Cancel a booking/ }))
    await userEvent.click(screen.getByRole('checkbox', { name: /Manage promotions and banners/ }))
    await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Role' }), 'management')
    expect(screen.getByRole('option', { name: 'Admin (unsaved changes)' })).toBeInTheDocument()
    expect(screen.getByText('No changes yet.')).toBeInTheDocument()
    await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Role' }), 'admin')
    await userEvent.click(screen.getByRole('button', { name: 'Save changes' }))
    expect(await screen.findByText(/Saved\. Everyone with the Admin role/)).toBeInTheDocument()
    expect(bodies.admin).toEqual({ permissions: ['booking.read', 'promotion.manage'] })
  })

  it('shows the reason when saving fails and keeps the boxes as they were', async () => {
    asStaff({ 'GET /admin/permissions': matrix(), 'GET /admin/access-log': logOf(), 'PUT /admin/permissions/management': json(400, { error: { code: 'invalid_request', message: 'unknown permission' } }) }, owner)
    renderApp('/permissions')
    await userEvent.selectOptions(await screen.findByRole('combobox', { name: 'Role' }), 'management')
    await userEvent.click(screen.getByRole('checkbox', { name: /See bookings/ }))
    await userEvent.click(screen.getByRole('button', { name: 'Save changes' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('unknown permission')
    expect(screen.getByRole('checkbox', { name: /See bookings/ })).toBeChecked()
  })

  it('lists the recent changes with what was allowed and who made them', async () => {
    const entries = [
      { kind: 'permissions', target: 'admin', detail: { added: ['booking.cancel'], removed: [] }, changed_by: 'Owner', changed_at: '2026-11-30T10:00:00Z' },
      { kind: 'theme', target: 'site', detail: { action: 'reset' }, changed_by: 'Owner', changed_at: '2026-11-30T09:00:00Z' },
    ]
    asStaff({ 'GET /admin/permissions': matrix(), 'GET /admin/access-log': logOf(entries) }, owner)
    renderApp('/permissions')
    expect(await screen.findByText('Admin: allowed: Cancel a booking')).toBeInTheDocument()
    expect(screen.getByText('Went back to the built-in colors')).toBeInTheDocument()
  })

  it('is closed to a role without the permission', async () => {
    asStaff({}, ['booking.read'])
    renderApp('/permissions')
    expect(await screen.findByRole('heading', { name: 'No access' })).toBeInTheDocument()
  })
})

describe('the appearance page', () => {
  const emptyTheme = () => json(200, { data: null })

  it('starts from the built-in colors with a measured contrast for each role', async () => {
    asStaff({ 'GET /admin/theme': emptyTheme() }, owner)
    renderApp('/appearance')
    expect(await screen.findByLabelText('Text')).toHaveValue('#1b2737')
    expect(screen.getByLabelText('Accent')).toHaveValue('#fea92f')
    expect(within(screen.getByRole('list', { name: 'Contrast of each pair' })).getAllByRole('listitem').length).toBeGreaterThanOrEqual(8)
    expect(screen.getByRole('img', { name: /preview of the storefront/ })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Save colors' })).toBeDisabled()
  })

  it('changes the preview when a color is typed and ignores a color that is not complete', async () => {
    asStaff({ 'GET /admin/theme': emptyTheme() }, owner)
    renderApp('/appearance')
    const accent = await screen.findByLabelText('Accent')
    const preview = screen.getByRole('img', { name: /preview of the storefront/ })
    const before = preview.style.getPropertyValue('--cta')
    await userEvent.clear(accent)
    await userEvent.type(accent, '#2ab')
    expect(screen.getByText('Use a color like #1b2737.')).toBeInTheDocument()
    expect(preview.style.getPropertyValue('--cta')).toBe(before)
    await userEvent.type(accent, 'bcc')
    expect(preview.style.getPropertyValue('--cta')).not.toBe(before)
    expect(screen.getByRole('button', { name: 'Save colors' })).toBeEnabled()
  })

  it('previews the dark theme too', async () => {
    asStaff({ 'GET /admin/theme': emptyTheme() }, owner)
    renderApp('/appearance')
    const preview = await screen.findByRole('img', { name: /preview of the storefront/ })
    const light = preview.style.getPropertyValue('--bg')
    await userEvent.click(screen.getByRole('button', { name: 'Dark' }))
    expect(preview.style.getPropertyValue('--bg')).not.toBe(light)
  })

  it('saves the five colors with both derived themes and applies them', async () => {
    let body: { base: Record<string, string>; tokens: { light: Record<string, string>; dark: Record<string, string> } } | undefined
    asStaff(
      {
        'GET /admin/theme': emptyTheme(),
        'PUT /admin/theme': async (request: Request) => {
          body = await request.json()
          return json(200, { data: { base: body!.base, tokens: body!.tokens, updated_at: '2026-11-30T10:00:00Z' } })
        },
      },
      owner,
    )
    renderApp('/appearance')
    const primary = await screen.findByLabelText('Primary')
    await userEvent.clear(primary)
    await userEvent.type(primary, '#1d6b3a')
    await userEvent.click(screen.getByRole('button', { name: 'Save colors' }))
    expect(await screen.findByText(/Saved\. The storefront and this back office/)).toBeInTheDocument()
    expect(body?.base.primary).toBe('#1d6b3a')
    expect(Object.keys(body!.tokens.light)).toHaveLength(16)
    expect(Object.keys(body!.tokens.dark)).toHaveLength(16)
    expect(document.getElementById('site-theme')?.textContent).toContain('--brand')
  })

  it('shows what the API refuses', async () => {
    asStaff({ 'GET /admin/theme': emptyTheme(), 'PUT /admin/theme': json(400, { error: { code: 'invalid_request', message: 'the text on the background is too weak' } }) }, owner)
    renderApp('/appearance')
    const accent = await screen.findByLabelText('Accent')
    await userEvent.clear(accent)
    await userEvent.type(accent, '#112233')
    await userEvent.click(screen.getByRole('button', { name: 'Save colors' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('too weak')
  })

  it('goes back to the built-in colors after a question', async () => {
    const calls = asStaff(
      {
        'GET /admin/theme': json(200, { data: { base: { text: '#111111', background: '#ffffff', primary: '#1d6b3a', secondary: '#e8f3ec', accent: '#f2c230' }, tokens: { light: {}, dark: {} }, updated_at: '2026-11-30T10:00:00Z' } }),
        'DELETE /admin/theme': json(204, null),
      },
      owner,
    )
    renderApp('/appearance')
    await waitFor(() => expect(screen.getByLabelText('Primary')).toHaveValue('#1d6b3a'))
    await userEvent.click(screen.getByRole('button', { name: 'Use the built-in colors' }))
    expect(screen.getByRole('heading', { name: 'Use the built-in colors again?' })).toBeInTheDocument()
    await userEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Use the built-in colors' }))
    expect(await screen.findByText('Back to the built-in colors.')).toBeInTheDocument()
    expect(calls.some((call) => call.method === 'DELETE')).toBe(true)
    expect(screen.getByLabelText('Primary')).toHaveValue('#025ba6')
  })
})
