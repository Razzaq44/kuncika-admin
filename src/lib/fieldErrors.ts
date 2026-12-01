import type { ApiError } from '../api/errors'

export function fieldErrorsOf(form: HTMLFormElement, error: ApiError): Record<string, string> {
  const all = error.field ? { [error.field]: error.message } : error.fields
  return Object.fromEntries(Object.entries(all).filter(([name]) => form.elements.namedItem(name)))
}

export function focusInvalid(form: HTMLFormElement) {
  setTimeout(() => {
    const target = form.querySelector<HTMLElement>('[aria-invalid="true"]')
    target?.scrollIntoView?.({ block: 'center' })
    target?.focus({ preventScroll: true })
  }, 0)
}
