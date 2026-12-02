import '@testing-library/jest-dom/vitest'
import { cleanup, configure } from '@testing-library/react'
import { afterEach } from 'vitest'
import { clearTokens } from '../api/session'

configure({ asyncUtilTimeout: 5000 })

afterEach(() => {
  cleanup()
  clearTokens()
  localStorage.clear()
  document.documentElement.removeAttribute('data-theme')
})

HTMLDialogElement.prototype.showModal ??= function showModal(this: HTMLDialogElement) {
  this.setAttribute('open', '')
}
HTMLDialogElement.prototype.close ??= function close(this: HTMLDialogElement) {
  this.removeAttribute('open')
  this.dispatchEvent(new Event('close'))
}
URL.createObjectURL ??= () => 'blob:test'
URL.revokeObjectURL ??= () => undefined
