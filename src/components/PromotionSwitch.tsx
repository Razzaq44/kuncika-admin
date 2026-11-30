import { useState } from 'react'
import { asApiError } from '../api/errors'
import { setPromotionStatus, type Promotion } from '../api/queries'
import { Button } from './Button'
import { Dialog } from './Dialog'
import { Switch } from './Switch'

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
      {confirming && (
        <Dialog title={`Switch off ${promotion.name}?`} onClose={() => setConfirming(false)}>
          <p>New bookings stop getting this discount and its banner leaves the storefront. Bookings already made keep what they got. You can switch it back on at any time.</p>
          <div className="dialog-actions">
            <button type="button" className="btn btn-plain" onClick={() => setConfirming(false)}>
              Keep it on
            </button>
            <Button type="button" className="btn btn-primary" busy={busy} onClick={() => void apply('inactive')}>
              Switch off promotion
            </Button>
          </div>
        </Dialog>
      )}
    </>
  )
}
