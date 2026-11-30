import { cssOf, type Derived } from './palette'

export function applySiteTheme(tokens: Derived | null): void {
  let element = document.getElementById('site-theme')
  if (!element) {
    element = document.createElement('style')
    element.id = 'site-theme'
    document.head.appendChild(element)
  }
  element.textContent = cssOf(tokens)
}
