import { checkPairs, contrast, defaultBase, deriveTheme, fromOklch, isHex, toOklch, tokenNames, type Base } from './lib/palette'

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
