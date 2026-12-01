import { useState } from 'react'
import { asApiError } from '../api/errors'
import { setPromotionStatus, type Promotion } from '../api/queries'
import { Switch } from './Switch'
import { SwitchOffDialog } from './SwitchOffDialog'

type Props = { promotion: Promotion; onChange: (promotion: Promotion) => void; onError: (message: string) => void }

export function PromotionSwitch({ promotion, onChange, onError }: Props) {
  const [busy, setBusy] = useState(false)
  const [confirming, setConfirming] = useState(false)
  const on = promotion.status === 'active'

  const apply = async (status: 'active' | 'inactive') => {
    setBusy(true)
    try {
      const result = await setPromotionStatus(promotion.id, status)
      onChange(result.data)
    } catch (error) {
      onError(asApiError(error).message)
    } finally {
      setBusy(false)
      setConfirming(false)
    }
  }

  return (
    <>
      <Switch name={`${promotion.name} on or off`} checked={on} disabled={busy} onChange={(next) => (next ? void apply('active') : setConfirming(true))} />
      {confirming && <SwitchOffDialog name={promotion.name} busy={busy} onKeep={() => setConfirming(false)} onConfirm={() => void apply('inactive')} />}
    </>
  )
}
