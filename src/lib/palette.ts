export type Base = { text: string; background: string; primary: string; secondary: string; accent: string }
export type Tokens = Record<(typeof tokenNames)[number], string>
export type Derived = { light: Tokens; dark: Tokens }

export const tokenNames = ['bg', 'surface', 'text', 'muted', 'line', 'rule', 'panel', 'panel-line', 'brand', 'on-brand', 'brand-text', 'cta', 'on-cta', 'cta-border', 'ink', 'on-ink'] as const

export const defaultBase: Base = { text: '#1b2737', background: '#f0f6ff', primary: '#025ba6', secondary: '#deedfe', accent: '#b45309' }

type Oklch = { l: number; c: number; h: number }

const toLinear = (value: number) => (value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4)
const fromLinear = (value: number) => (value <= 0.0031308 ? 12.92 * value : 1.055 * value ** (1 / 2.4) - 0.055)

export const isHex = (value: string) => /^#[0-9a-fA-F]{6}$/.test(value)

function rgbOf(hex: string): [number, number, number] {
  return [1, 3, 5].map((index) => parseInt(hex.slice(index, index + 2), 16) / 255) as [number, number, number]
}

function oklabOf(hex: string): [number, number, number] {
  const [r, g, b] = rgbOf(hex).map(toLinear)
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b)
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b)
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b)
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s]
}

function hexOfOklab(lightness: number, a: number, b: number): string {
  const l = (lightness + 0.3963377774 * a + 0.2158037573 * b) ** 3
  const m = (lightness - 0.1055613458 * a - 0.0638541728 * b) ** 3
  const s = (lightness - 0.0894841775 * a - 1.291485548 * b) ** 3
  const linear = [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s]
  return '#' + linear.map((value) => Math.round(Math.min(1, Math.max(0, fromLinear(Math.min(1, Math.max(0, value))))) * 255).toString(16).padStart(2, '0')).join('')
}

export function toOklch(hex: string): Oklch {
  const [l, a, b] = oklabOf(hex)
  return { l, c: Math.hypot(a, b), h: ((Math.atan2(b, a) * 180) / Math.PI + 360) % 360 }
}

export function fromOklch(l: number, c: number, h: number): string {
  let chroma = c
  for (let step = 0; step < 40; step++) {
    const a = chroma * Math.cos((h * Math.PI) / 180)
    const b = chroma * Math.sin((h * Math.PI) / 180)
    const lr = (l + 0.3963377774 * a + 0.2158037573 * b) ** 3
    const mr = (l - 0.1055613458 * a - 0.0638541728 * b) ** 3
    const sr = (l - 0.0894841775 * a - 1.291485548 * b) ** 3
    const raw = [4.0767416621 * lr - 3.3077115913 * mr + 0.2309699292 * sr, -1.2684380046 * lr + 2.6097574011 * mr - 0.3413193965 * sr, -0.0041960863 * lr - 0.7034186147 * mr + 1.707614701 * sr]
    if (raw.every((value) => value >= -0.0005 && value <= 1.0005)) break
    chroma *= 0.95
  }
  return hexOfOklab(l, chroma * Math.cos((h * Math.PI) / 180), chroma * Math.sin((h * Math.PI) / 180))
}

function luminance(hex: string): number {
  const [r, g, b] = rgbOf(hex).map(toLinear)
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

export function contrast(a: string, b: string): number {
  const x = luminance(a)
  const y = luminance(b)
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05)
}

function mix(a: string, b: string, amount: number): string {
  const [l1, a1, b1] = oklabOf(a)
  const [l2, a2, b2] = oklabOf(b)
  return hexOfOklab(l1 + (l2 - l1) * amount, a1 + (a2 - a1) * amount, b1 + (b2 - b1) * amount)
}

function fit(color: string, against: string, minimum: number): string {
  if (contrast(color, against) >= minimum) return color
  const { l, c, h } = toOklch(color)
  const direction = luminance(against) > 0.4 ? -1 : 1
  for (let step = 1; step <= 100; step++) {
    const candidate = fromOklch(Math.min(1, Math.max(0, l + direction * step * 0.01)), c, h)
    if (contrast(candidate, against) >= minimum) return candidate
  }
  return direction === -1 ? '#000000' : '#ffffff'
}

const dark = '#0c1723'

function onColor(color: string, backgrounds: string[] = []): { fill: string; on: string } {
  if (contrast('#ffffff', color) >= 4.5) return { fill: color, on: '#ffffff' }
  const darker = fit(color, '#ffffff', 4.5)
  if (backgrounds.every((back) => contrast(darker, back) >= 3)) return { fill: darker, on: '#ffffff' }
  if (contrast(dark, color) >= 4.5) return { fill: color, on: dark }
  return { fill: fit(color, dark, 4.5), on: dark }
}

const hueOf = (hex: string, fallback: string) => (toOklch(hex).c > 0.01 ? toOklch(hex).h : toOklch(fallback).h)

export type Modes = { light: Base; dark: Base }

export const defaultDark: Base = { text: '#e6ecf3', background: '#081215', primary: '#3a9bfd', secondary: '#2e4a4f', accent: '#b45309' }

export const defaultModes: Modes = { light: defaultBase, dark: defaultDark }

function separated(fill: string, backgrounds: string[], minimum: number): string {
  if (backgrounds.every((back) => contrast(fill, back) >= minimum)) return fill
  const { l, c, h } = toOklch(fill)
  const lighter = backgrounds.every((back) => luminance(back) < 0.3)
  for (let step = 1; step <= 100; step++) {
    const candidate = fromOklch(Math.min(1, Math.max(0, l + (lighter ? 1 : -1) * step * 0.01)), c, h)
    if (backgrounds.every((back) => contrast(candidate, back) >= minimum)) return candidate
  }
  return lighter ? '#ffffff' : '#000000'
}

function deriveLight(base: Base): Tokens {
  const surface = mix(base.background, '#ffffff', 0.8)
  const brand = onColor(separated(base.accent, [base.background, surface], 3), [base.background, surface])
  const cta = onColor(base.primary, [base.background, surface])
  const primary = toOklch(base.primary)
  return {
    bg: base.background,
    surface,
    text: fit(base.text, base.background, 7),
    muted: fit(mix(base.text, base.background, 0.28), base.background, 4.5),
    line: fit(mix(base.text, base.background, 0.55), surface, 3),
    rule: mix(base.background, base.text, 0.1),
    panel: base.secondary,
    'panel-line': mix(base.secondary, base.text, 0.18),
    brand: brand.fill,
    'on-brand': brand.on,
    'brand-text': fit(base.primary, surface, 4.5),
    cta: cta.fill,
    'on-cta': cta.on,
    'cta-border': fit(mix(cta.fill, base.text, 0.45), surface, 3),
    ink: fromOklch(0.24, Math.min(0.06, primary.c), primary.h),
    'on-ink': fromOklch(0.97, 0.01, primary.h),
  }
}

function deriveDark(base: Base): Tokens {
  const surface = lifted(base.background, 1.45)
  const text = fit(base.text, base.background, 7)
  const brand = onColor(separated(base.accent, [base.background, surface], 3), [base.background, surface])
  const cta = onColor(base.primary, [base.background, surface])
  const ink = mix(base.background, '#000000', 0.5)
  const panel = apart(base.secondary, surface, 1.2)
  return {
    bg: base.background,
    surface,
    text,
    muted: fit(mix(text, base.background, 0.3), base.background, 4.5),
    line: fit(mix(text, base.background, 0.5), surface, 3),
    rule: mix(base.background, text, 0.12),
    panel,
    'panel-line': mix(panel, text, 0.18),
    brand: brand.fill,
    'on-brand': brand.on,
    'brand-text': fit(base.primary, surface, 4.5),
    cta: cta.fill,
    'on-cta': cta.on,
    'cta-border': fit(mix(cta.fill, text, 0.45), surface, 3),
    ink,
    'on-ink': fit(text, ink, 4.5),
  }
}

export function deriveModes(modes: Modes): Derived {
  return { light: deriveLight(modes.light), dark: deriveDark(modes.dark) }
}

export function darkOf(light: Base): Base {
  const primary = toOklch(light.primary)
  const hB = hueOf(light.background, light.primary)
  const hS = hueOf(light.secondary, light.primary)
  const accent = toOklch(light.accent)
  return {
    text: fromOklch(0.94, 0.012, hB),
    background: fromOklch(0.17, 0.02, hB),
    primary: fromOklch(Math.max(primary.l, 0.72), Math.min(primary.c, 0.14), primary.h),
    secondary: fromOklch(0.255, 0.045, hS),
    accent: accent.l < 0.72 ? fromOklch(0.8, accent.c, accent.h) : light.accent,
  }
}

export function deriveTheme(base: Base): Derived {
  return deriveModes({ light: base, dark: darkOf(base) })
}

export type SchemeId = 'monochromatic' | 'analogous' | 'complementary' | 'split' | 'triadic'

export const schemes: { id: SchemeId; label: string; about: string; accent: number; secondary: number }[] = [
  { id: 'monochromatic', label: 'Monochromatic', about: 'One hue in several lightnesses: calm and uniform.', accent: 0, secondary: 0 },
  { id: 'analogous', label: 'Analogous', about: 'Neighbours on the color wheel: harmonious, a gentle accent.', accent: 30, secondary: -20 },
  { id: 'complementary', label: 'Complementary', about: 'The opposite hue as the accent: the strongest contrast.', accent: 180, secondary: 0 },
  { id: 'split', label: 'Split complementary', about: 'The two hues beside the opposite: lively but less harsh.', accent: 150, secondary: 0 },
  { id: 'triadic', label: 'Triadic', about: 'Three hues spaced evenly: colorful and balanced.', accent: 120, secondary: 0 },
]

export function generate(primary: string, scheme: SchemeId): Modes {
  const found = schemes.find((item) => item.id === scheme) ?? schemes[0]
  const { c, h } = toOklch(primary)
  const hue = c > 0.01 ? h : 250
  const around = (offset: number) => (hue + offset + 360) % 360
  const chroma = Math.min(0.18, Math.max(c, 0.1))
  const dark = toOklch(primary).l < 0.72 ? fromOklch(0.72, Math.min(c, 0.15), hue) : primary
  return {
    light: {
      text: fromOklch(0.24, 0.035, hue),
      background: fromOklch(0.972, 0.012, hue),
      primary,
      secondary: fromOklch(0.94, 0.035, around(found.secondary)),
      accent: fromOklch(0.8, chroma, around(found.accent)),
    },
    dark: {
      text: fromOklch(0.94, 0.012, hue),
      background: fromOklch(0.17, 0.02, hue),
      primary: dark,
      secondary: fromOklch(0.255, 0.045, around(found.secondary)),
      accent: fromOklch(0.82, chroma, around(found.accent)),
    },
  }
}

export type PairCheck = { label: string; ratio: number; minimum: number; level: 'good' | 'ok' | 'fail' }

const pairs: { label: string; front: keyof Tokens; back: keyof Tokens; minimum: number }[] = [
  { label: 'Text on the background', front: 'text', back: 'bg', minimum: 4.5 },
  { label: 'Text on a card', front: 'text', back: 'surface', minimum: 4.5 },
  { label: 'Secondary text on the background', front: 'muted', back: 'bg', minimum: 4.5 },
  { label: 'Text on a panel', front: 'text', back: 'panel', minimum: 4.5 },
  { label: 'Text on the accent color', front: 'on-brand', back: 'brand', minimum: 4.5 },
  { label: 'The accent color as text on a card', front: 'brand-text', back: 'surface', minimum: 4.5 },
  { label: 'The accent color against the page', front: 'brand', back: 'bg', minimum: 3 },
  { label: 'The accent color against a card', front: 'brand', back: 'surface', minimum: 3 },
  { label: 'Text on the primary button', front: 'on-cta', back: 'cta', minimum: 4.5 },
  { label: 'Text on the dark band', front: 'on-ink', back: 'ink', minimum: 4.5 },
  { label: 'Edge of the primary button on a card', front: 'cta-border', back: 'surface', minimum: 3 },
  { label: 'Border of a field on a card', front: 'line', back: 'surface', minimum: 3 },
]

export function checkPairs(tokens: Tokens): PairCheck[] {
  return pairs.map(({ label, front, back, minimum }) => {
    const ratio = contrast(tokens[front], tokens[back])
    return { label, ratio, minimum, level: ratio >= 7 || (minimum === 3 && ratio >= 3) ? 'good' : ratio >= minimum ? 'ok' : 'fail' }
  })
}

export function cssOf(tokens: Derived | null): string {
  if (!tokens) return ''
  const block = (set: Tokens, indent: string) => tokenNames.map((name) => `${indent}--${name}: ${set[name]};`).join('\n')
  return `:root {\n${block(tokens.light, '  ')}\n}\n:root[data-theme='dark'] {\n${block(tokens.dark, '  ')}\n}\n@media (prefers-color-scheme: dark) {\n  :root:not([data-theme='light']) {\n${block(tokens.dark, '    ')}\n  }\n}\n`
}

function lifted(color: string, ratio: number): string {
  for (let amount = 0.05; amount <= 0.6; amount += 0.01) {
    const candidate = mix(color, '#ffffff', amount)
    if (contrast(candidate, color) >= ratio) return candidate
  }
  return mix(color, '#ffffff', 0.6)
}

function apart(color: string, from: string, ratio: number): string {
  if (contrast(color, from) >= ratio) return color
  for (let amount = 0.05; amount <= 0.6; amount += 0.01) {
    const candidate = mix(color, '#ffffff', amount)
    if (contrast(candidate, from) >= ratio) return candidate
  }
  return color
}
