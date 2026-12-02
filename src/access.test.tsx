import { cleanup, screen, waitFor, within } from '@testing-library/react'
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
    await screen.findByRole('heading', { name: 'Today' })
    expect(screen.queryByRole('link', { name: 'Permissions' })).not.toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Appearance' })).not.toBeInTheDocument()
  })

  it('opens Appearance and Permissions from the Settings menu for the owner', async () => {
    asStaff({ 'GET /admin/permissions': matrix(), 'GET /admin/access-log': logOf() }, owner)
    renderApp('/')
    expect(await screen.findByRole('link', { name: 'Settings' })).toHaveAttribute('href', '/settings')
    renderApp('/settings')
    const menu = await screen.findByRole('navigation', { name: 'Settings' })
    expect(within(menu).getByRole('link', { name: 'Permissions' })).toHaveAttribute('href', '/settings/permissions')
    expect(within(menu).getByRole('link', { name: 'Appearance' })).toHaveAttribute('href', '/settings/appearance')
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
    expect(screen.getByLabelText('Accent')).toHaveValue('#b45309')
    expect(within(screen.getByRole('list', { name: 'Contrast of each pair' })).getAllByRole('listitem').length).toBeGreaterThanOrEqual(8)
    expect(screen.getByRole('img', { name: /preview of the storefront/ })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Save colors' })).toBeDisabled()
  })

  it('changes the preview when a color is typed and ignores a color that is not complete', async () => {
    asStaff({ 'GET /admin/theme': emptyTheme() }, owner)
    renderApp('/appearance')
    const accent = await screen.findByLabelText('Accent')
    const preview = screen.getByRole('img', { name: /preview of the storefront/ })
    const before = preview.style.getPropertyValue('--brand')
    await userEvent.clear(accent)
    await userEvent.type(accent, '#2ab')
    expect(screen.getByText('Use a color like #1b2737.')).toBeInTheDocument()
    expect(preview.style.getPropertyValue('--brand')).toBe(before)
    await userEvent.type(accent, 'bcc')
    expect(preview.style.getPropertyValue('--brand')).not.toBe(before)
    expect(screen.getByRole('button', { name: 'Save colors' })).toBeEnabled()
  })

  it('paints the buttons with the Primary color and the small marks with the Accent color', async () => {
    asStaff({ 'GET /admin/theme': emptyTheme() }, owner)
    renderApp('/appearance')
    const preview = await screen.findByRole('img', { name: /preview of the storefront/ })
    const button = preview.style.getPropertyValue('--cta')
    const mark = preview.style.getPropertyValue('--brand')
    const primary = screen.getByLabelText('Primary')
    await userEvent.clear(primary)
    await userEvent.type(primary, '#6b3fc4')
    expect(preview.style.getPropertyValue('--cta')).not.toBe(button)
    expect(preview.style.getPropertyValue('--brand')).toBe(mark)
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

  it('lets the owner save again when the colors were worked out by an older rule', async () => {
    const base = { text: '#111111', background: '#ffffff', primary: '#1d6b3a', secondary: '#e8f3ec', accent: '#f2c230' }
    asStaff({ 'GET /admin/theme': json(200, { data: { base, tokens: { light: { bg: '#ffffff' }, dark: {} }, updated_at: '2026-11-30T10:00:00Z' } }) }, owner)
    renderApp('/appearance')
    await waitFor(() => expect(screen.getByLabelText('Primary')).toHaveValue('#1d6b3a'))
    expect(screen.getByRole('button', { name: 'Save colors' })).toBeEnabled()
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

describe('the appearance page, light and dark apart', () => {
  const emptyTheme = () => json(200, { data: null })
  const fields = () => ({ text: screen.getByLabelText('Text'), background: screen.getByLabelText('Background'), primary: screen.getByLabelText('Primary'), accent: screen.getByLabelText('Accent') })

  it('keeps five colors for each theme and edits the one that is showing', async () => {
    asStaff({ 'GET /admin/theme': emptyTheme() }, owner)
    renderApp('/appearance')
    await screen.findByLabelText('Text')
    expect(fields().background).toHaveValue('#f0f6ff')
    await userEvent.click(screen.getByRole('button', { name: 'Dark' }))
    expect(fields().background).toHaveValue('#081215')
    expect(fields().primary).toHaveValue('#3a9bfd')
    await userEvent.clear(fields().background)
    await userEvent.type(fields().background, '#101820')
    await userEvent.click(screen.getByRole('button', { name: 'Light' }))
    expect(fields().background).toHaveValue('#f0f6ff')
    const preview = screen.getByRole('img', { name: /preview of the storefront/ })
    expect(preview.style.getPropertyValue('--bg')).toBe('#f0f6ff')
    await userEvent.click(screen.getByRole('button', { name: 'Dark' }))
    expect(preview.style.getPropertyValue('--bg')).toBe('#101820')
  })

  it('works every color out from one primary and a color harmony, for both themes', async () => {
    asStaff({ 'GET /admin/theme': emptyTheme() }, owner)
    renderApp('/appearance')
    await screen.findByLabelText('Text')
    const seed = screen.getByLabelText('Starting color')
    await userEvent.clear(seed)
    await userEvent.type(seed, '#1d6b3a')
    expect(screen.getByText(/Neighbours on the color wheel/)).toBeInTheDocument()
    await userEvent.selectOptions(screen.getByLabelText('Color harmony'), 'complementary')
    expect(screen.getByText(/The opposite hue as the accent/)).toBeInTheDocument()
    expect(screen.getByText(/lifts a very dark starting color/)).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Apply to both' }))
    const light = { primary: (fields().primary as HTMLInputElement).value, accent: (fields().accent as HTMLInputElement).value, background: (fields().background as HTMLInputElement).value }
    expect(light.primary).toBe('#1d6b3a')
    expect(light.accent).not.toBe('#b45309')
    await userEvent.click(screen.getByRole('button', { name: 'Dark' }))
    expect((fields().background as HTMLInputElement).value).not.toBe(light.background)
    expect((fields().primary as HTMLInputElement).value).not.toBe('#1d6b3a')
    expect(screen.getByRole('button', { name: 'Save colors' })).toBeEnabled()
  })

  it('sends both sets of colors, and loads them back as saved', async () => {
    let body: { base: Record<string, string>; base_dark: Record<string, string> } | undefined
    asStaff(
      {
        'GET /admin/theme': emptyTheme(),
        'PUT /admin/theme': async (request: Request) => {
          body = await request.json()
          return json(200, { data: { base: body!.base, base_dark: body!.base_dark, tokens: (body as unknown as { tokens: unknown }).tokens, updated_at: '2026-12-01T10:00:00Z' } })
        },
      },
      owner,
    )
    renderApp('/appearance')
    await screen.findByLabelText('Text')
    await userEvent.click(screen.getByRole('button', { name: 'Dark' }))
    await userEvent.clear(fields().accent)
    await userEvent.type(fields().accent, '#5bc0a8')
    await userEvent.click(screen.getByRole('button', { name: 'Save colors' }))
    expect(await screen.findByText(/Saved\. The storefront and this back office/)).toBeInTheDocument()
    expect(body?.base.accent).toBe('#b45309')
    expect(body?.base_dark.accent).toBe('#5bc0a8')
  })

  it('shows the dark colors that were saved, and works a dark set out for a theme saved before', async () => {
    const stored = { base: { text: '#111111', background: '#ffffff', primary: '#1d6b3a', secondary: '#e8f3ec', accent: '#f2c230' }, tokens: { light: {}, dark: {} }, updated_at: '2026-11-30T10:00:00Z' }
    asStaff({ 'GET /admin/theme': json(200, { data: { ...stored, base_dark: { text: '#eeeeee', background: '#0a0f0c', primary: '#5dbb86', secondary: '#16241c', accent: '#f2c230' } } }) }, owner)
    renderApp('/appearance')
    await waitFor(() => expect(screen.getByLabelText('Primary')).toHaveValue('#1d6b3a'))
    await userEvent.click(screen.getByRole('button', { name: 'Dark' }))
    expect(screen.getByLabelText('Background')).toHaveValue('#0a0f0c')
    cleanup()
    asStaff({ 'GET /admin/theme': json(200, { data: { ...stored, base_dark: null } }) }, owner)
    renderApp('/appearance')
    await waitFor(() => expect(screen.getByLabelText('Primary')).toHaveValue('#1d6b3a'))
    await userEvent.click(screen.getByRole('button', { name: 'Dark' }))
    expect((screen.getByLabelText('Background') as HTMLInputElement).value).toMatch(/^#0|^#1/)
  })

  it('measures the brand color against the page as well as its text', async () => {
    asStaff({ 'GET /admin/theme': emptyTheme() }, owner)
    renderApp('/appearance')
    await screen.findByLabelText('Text')
    await userEvent.click(screen.getByRole('button', { name: 'Dark' }))
    const list = within(screen.getByRole('list', { name: 'Contrast of each pair' }))
    expect(list.getByText('The accent color against the page')).toBeInTheDocument()
    expect(list.getByText('The accent color against a card')).toBeInTheDocument()
  })

  it('applies a harmony to the light theme only, or to the dark theme only', async () => {
    asStaff({ 'GET /admin/theme': emptyTheme() }, owner)
    renderApp('/appearance')
    await screen.findByLabelText('Text')
    const seed = screen.getByLabelText('Starting color')
    await userEvent.clear(seed)
    await userEvent.type(seed, '#1d6b3a')
    await userEvent.click(screen.getByRole('button', { name: 'Apply to light' }))
    expect(fields().primary).toHaveValue('#1d6b3a')
    await userEvent.click(screen.getByRole('button', { name: 'Dark' }))
    expect(fields().primary).toHaveValue('#3a9bfd')
    await userEvent.click(screen.getByRole('button', { name: 'Apply to dark' }))
    expect(fields().primary).not.toHaveValue('#3a9bfd')
    await userEvent.click(screen.getByRole('button', { name: 'Light' }))
    expect(fields().primary).toHaveValue('#1d6b3a')
    const lightBackground = (fields().background as HTMLInputElement).value
    await userEvent.clear(seed)
    await userEvent.type(seed, '#c2410c')
    await userEvent.click(screen.getByRole('button', { name: 'Apply to dark' }))
    expect((fields().background as HTMLInputElement).value).toBe(lightBackground)
  })
})
