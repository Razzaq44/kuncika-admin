import { checkPairs, contrast, darkOf, defaultBase, defaultModes, deriveModes, deriveTheme, fromOklch, generate, isHex, schemes, toOklch, tokenNames, type Base } from './lib/palette'

const bases: Record<string, Base> = {
  default: defaultBase,
  green: { text: '#1c2b22', background: '#f3faf5', primary: '#1d6b3a', secondary: '#dcf0e2', accent: '#f2c230' },
  purple: { text: '#241b33', background: '#f7f3fd', primary: '#6b3fc4', secondary: '#e9ddfa', accent: '#ff7a59' },
  paleBrand: { text: '#222222', background: '#ffffff', primary: '#9fd4f5', secondary: '#eef7fd', accent: '#ffd23f' },
  darkBrand: { text: '#111111', background: '#fafafa', primary: '#14213d', secondary: '#e5e5e5', accent: '#fca311' },
  weakText: { text: '#9aa5b1', background: '#f0f6ff', primary: '#025ba6', secondary: '#deedfe', accent: '#fea92f' },
}

describe('the palette engine', () => {
  it('converts a color to oklch and back without drifting', () => {
    for (const hex of ['#025ba6', '#fea92f', '#1b2737', '#f0f6ff']) {
      const { l, c, h } = toOklch(hex)
      expect(contrast(hex, fromOklch(l, c, h))).toBeLessThan(1.02)
    }
  })

  it('measures contrast the way WCAG does', () => {
    expect(contrast('#000000', '#ffffff')).toBeCloseTo(21, 0)
    expect(contrast('#777777', '#ffffff')).toBeCloseTo(4.48, 1)
  })

  it('derives all sixteen tokens as hex colors in both themes', () => {
    const derived = deriveTheme(defaultBase)
    for (const mode of [derived.light, derived.dark]) {
      expect(Object.keys(mode).sort()).toEqual([...tokenNames].sort())
      for (const name of tokenNames) expect(isHex(mode[name])).toBe(true)
    }
  })

  it.each(Object.entries(bases))('keeps every text pair readable for %s in the light and the dark theme', (_name, base) => {
    const derived = deriveTheme(base)
    for (const mode of [derived.light, derived.dark]) {
      for (const check of checkPairs(mode)) expect(check.ratio, check.label).toBeGreaterThanOrEqual(check.minimum - 0.05)
    }
  })

  it('pulls weak text up to a readable color instead of keeping it', () => {
    const light = deriveTheme(bases.weakText).light
    expect(contrast(light.text, light.bg)).toBeGreaterThanOrEqual(7)
  })

  it('keeps the dark theme dark and the light theme light', () => {
    const derived = deriveTheme(defaultBase)
    expect(toOklch(derived.dark.bg).l).toBeLessThan(0.25)
    expect(toOklch(derived.light.bg).l).toBeGreaterThan(0.9)
  })

  it('reports good, ok and fail levels', () => {
    const tokens = deriveTheme(defaultBase).light
    expect(checkPairs(tokens).find((check) => check.label === 'Text on the background')?.level).toBe('good')
    const weak = { ...tokens, text: '#c0c8d0' }
    expect(checkPairs(weak).find((check) => check.label === 'Text on the background')?.level).toBe('fail')
  })
})

describe('the brand color keeps apart from what it sits on', () => {
  it('keeps the brand fill visible against the page and a card in both themes, whatever the primary', () => {
    for (const primary of ['#025ba6', '#9fd4f5', '#14213d', '#1d6b3a', '#6b3fc4', '#ffd23f']) {
      const derived = deriveTheme({ ...defaultBase, primary })
      for (const mode of [derived.light, derived.dark]) {
        expect(contrast(mode.brand, mode.bg), `${primary} on the page`).toBeGreaterThanOrEqual(2.95)
        expect(contrast(mode.brand, mode.surface), `${primary} on a card`).toBeGreaterThanOrEqual(2.95)
      }
    }
  })

  it('lists the two separation checks, and fails a brand that melts into the page', () => {
    const tokens = deriveTheme(defaultBase).dark
    const labels = checkPairs(tokens).map((check) => check.label)
    expect(labels).toContain('The accent color against the page')
    expect(labels).toContain('The accent color against a card')
    const melted = { ...tokens, brand: tokens.bg }
    expect(checkPairs(melted).find((check) => check.label === 'The accent color against the page')?.level).toBe('fail')
  })
})

describe('separate light and dark colors', () => {
  it('uses the dark colors as they are chosen, not worked out from the light ones', () => {
    const dark = { text: '#f2efe6', background: '#14110c', primary: '#e0a63a', secondary: '#2a2214', accent: '#5bc0a8' }
    const derived = deriveModes({ light: defaultBase, dark })
    expect(derived.dark.bg).toBe('#14110c')
    expect(toOklch(derived.dark.panel).l).toBeLessThan(0.3)
    expect(contrast(derived.dark.text, derived.dark.bg)).toBeGreaterThanOrEqual(7)
  })

  it('works a dark set out from a light one when only the light is known', () => {
    const dark = darkOf(defaultBase)
    expect(toOklch(dark.background).l).toBeLessThan(0.25)
    expect(toOklch(dark.text).l).toBeGreaterThan(0.85)
    expect(deriveTheme(defaultBase).dark.bg).toBe(deriveModes({ light: defaultBase, dark }).dark.bg)
  })

  it('ships built-in dark colors that pass every check', () => {
    for (const mode of [deriveModes(defaultModes).light, deriveModes(defaultModes).dark]) {
      for (const check of checkPairs(mode)) expect(check.ratio, check.label).toBeGreaterThanOrEqual(check.minimum - 0.05)
    }
  })
})

describe('color theory presets', () => {
  const primaries = ['#025ba6', '#1d6b3a', '#6b3fc4', '#c2410c', '#0f766e']

  it.each(schemes.map((scheme) => [scheme.id]))('builds a palette for %s that passes every check in both themes', (id) => {
    for (const primary of primaries) {
      const derived = deriveModes(generate(primary, id as never))
      for (const mode of [derived.light, derived.dark]) {
        for (const check of checkPairs(mode)) expect(check.ratio, `${id} ${primary} ${check.label}`).toBeGreaterThanOrEqual(check.minimum - 0.05)
      }
    }
  })

  it('keeps the chosen primary in the light theme and makes the dark primary light enough to see', () => {
    const modes = generate('#1d6b3a', 'triadic')
    expect(modes.light.primary).toBe('#1d6b3a')
    expect(toOklch(modes.dark.primary).l).toBeGreaterThanOrEqual(0.7)
  })

  it('moves the accent around the wheel the way each scheme says', () => {
    const hueOfAccent = (id: string) => toOklch(generate('#025ba6', id as never).light.accent).h
    const base = toOklch('#025ba6').h
    const turn = (id: string) => Math.round((((hueOfAccent(id) - base) % 360) + 360) % 360)
    expect(Math.abs(turn('complementary') - 180)).toBeLessThanOrEqual(6)
    expect(Math.abs(turn('triadic') - 120)).toBeLessThanOrEqual(6)
    expect(Math.abs(turn('split') - 150)).toBeLessThanOrEqual(6)
    expect(Math.abs(turn('analogous') - 30)).toBeLessThanOrEqual(6)
    expect(turn('monochromatic')).toBeLessThanOrEqual(6)
  })

  it('gives different results for different schemes', () => {
    const accents = new Set(schemes.map((scheme) => generate('#025ba6', scheme.id).light.accent))
    expect(accents.size).toBeGreaterThanOrEqual(4)
  })

  it('puts white text on the brand and action colors in the light theme, darkening the fill instead of using dark text', () => {
    const saved: Base = { text: '#10212f', background: '#eff7fe', primary: '#62aae4', secondary: '#dbeefe', accent: '#81c5fe' }
    const light = deriveTheme(saved).light
    expect(light['on-brand']).toBe('#ffffff')
    expect(light['on-cta']).toBe('#ffffff')
    expect(contrast(light.brand, light['on-brand'])).toBeGreaterThanOrEqual(4.5)
    expect(contrast(light.cta, light['on-cta'])).toBeGreaterThanOrEqual(4.5)
    expect(contrast(light.brand, light.bg)).toBeGreaterThanOrEqual(3)
  })

  it('falls back to dark text when darkening the fill would make it vanish into the page', () => {
    const base: Base = { text: '#e6ecf3', background: '#081215', primary: '#9fd4f5', secondary: '#2e4a4f', accent: '#ffd23f' }
    const dark = deriveTheme({ ...defaultBase, primary: '#9fd4f5' }).dark
    for (const mode of [dark, deriveModes({ light: defaultBase, dark: base }).dark]) {
      expect(contrast(mode.brand, mode['on-brand'])).toBeGreaterThanOrEqual(4.5)
      expect(contrast(mode.brand, mode.surface)).toBeGreaterThanOrEqual(3)
    }
  })

  it.each(Object.entries(bases))('lifts a card clearly off the page in the dark theme for %s, and keeps a panel apart from a card', (_name, base) => {
    const dark = deriveTheme(base).dark
    expect(contrast(dark.surface, dark.bg)).toBeGreaterThanOrEqual(1.4)
    expect(contrast(dark.panel, dark.surface)).toBeGreaterThanOrEqual(1.15)
  })
})

