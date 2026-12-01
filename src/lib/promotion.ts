import type { Promotion } from '../api/queries'
import { formatRupiah } from './format'

export function discountLabel(promotion: Promotion): string {
  return promotion.discount_type === 'percent' ? `${promotion.discount_value}%` : formatRupiah(promotion.discount_value)
}

export type Phase = { label: string; tone: 'success' | 'warning' | 'neutral' }

export function phaseOf(promotion: Promotion, now = new Date()): Phase {
  if (promotion.status === 'inactive') return { label: 'Inactive', tone: 'neutral' }
  if (promotion.live) return { label: 'Live', tone: 'success' }
  if (new Date(promotion.starts_at) > now) return { label: 'Scheduled', tone: 'warning' }
  if (promotion.ends_at && new Date(promotion.ends_at) <= now) return { label: 'Ended', tone: 'neutral' }
  return { label: 'Used up', tone: 'warning' }
}

export function toLocalInput(iso: string | null): string {
  if (!iso) return ''
  const date = new Date(iso)
  const part = (value: number) => String(value).padStart(2, '0')
  return `${date.getFullYear()}-${part(date.getMonth() + 1)}-${part(date.getDate())}T${part(date.getHours())}:${part(date.getMinutes())}`
}

export function fromLocalInput(value: string): string | null {
  return value ? new Date(value).toISOString() : null
}

export function fitsBanner(width: number, height: number): boolean {
  if (height <= 0 || width < 1200 || width > 4000) return false
  const ratio = width / height
  return ratio >= 3.2 * 0.97 && ratio <= 3.2 * 1.03
}

export async function imageSize(file: File): Promise<{ width: number; height: number } | null> {
  if (typeof createImageBitmap !== 'function') return null
  try {
    const bitmap = await createImageBitmap(file)
    const size = { width: bitmap.width, height: bitmap.height }
    bitmap.close()
    return size
  } catch {
    return null
  }
}

const categoryNames: Record<string, string> = { city: 'City car', sedan: 'Sedan', suv: 'SUV', mpv: 'MPV', luxury: 'Luxury' }

export function appliesTo(promotion: Promotion): string {
  if (promotion.scope === 'all') return 'All cars'
  const types = promotion.categories.map((value) => categoryNames[value] ?? value)
  const names = promotion.cars.slice(0, 2).map((car) => car.name.replace(/ \d{4}$/, ''))
  const more = promotion.cars.length > 2 ? ` +${promotion.cars.length - 2}` : ''
  const all = [...types, ...names]
  return all.length === 0 ? 'No cars left' : `${all.join(', ')}${more}`
}
