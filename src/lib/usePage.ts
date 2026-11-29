import { useEffect } from 'react'

export function usePage(title: string): void {
  useEffect(() => {
    document.title = `${title} · Back office`
    const heading = document.querySelector('h1')
    heading?.setAttribute('tabindex', '-1')
    heading?.focus({ preventScroll: true })
  }, [title])
}
