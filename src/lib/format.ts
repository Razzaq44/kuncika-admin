const rupiah = new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 })
const number = new Intl.NumberFormat('id-ID')
const clock = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Jakarta', hour: '2-digit', minute: '2-digit', hour12: false })
const dayOfMonth = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta', year: 'numeric', month: '2-digit', day: '2-digit' })
const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

export function formatRupiah(amount: number): string {
  return rupiah.format(amount).replace(/ /g, ' ')
}

export function formatNumber(value: number): string {
  return number.format(value)
}

export function formatDate(date: string): string {
  const [year, month, day] = date.split('-').map(Number)
  return `${day} ${months[month - 1]} ${year}`
}

export function formatDateTime(iso: string): string {
  const date = new Date(iso)
  return `${formatDate(dayOfMonth.format(date))}, ${clock.format(date)} WIB`
}

export function formatDays(count: number): string {
  return count === 1 ? '1 day' : `${count} days`
}

export function todayInJakarta(): string {
  return dayOfMonth.format(new Date())
}

export function monthRange(today: string, monthsBack: number): { from: string; to: string } {
  const [year, month] = today.split('-').map(Number)
  const start = new Date(Date.UTC(year, month - 1 - monthsBack, 1))
  const end = new Date(Date.UTC(year, month - monthsBack, 1))
  return { from: start.toISOString().slice(0, 10), to: end.toISOString().slice(0, 10) }
}
