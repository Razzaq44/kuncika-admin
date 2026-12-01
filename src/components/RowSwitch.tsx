import { useState } from 'react'
import { Switch } from './Switch'

type Props = { name: string; checked: boolean; onToggle: (next: boolean) => Promise<void> }

export function RowSwitch({ name, checked, onToggle }: Props) {
  const [busy, setBusy] = useState(false)
  const change = async (next: boolean) => {
    setBusy(true)
    try {
      await onToggle(next)
    } finally {
      setBusy(false)
    }
  }
  return <Switch name={name} checked={checked} disabled={busy} onChange={(next) => void change(next)} />
}
