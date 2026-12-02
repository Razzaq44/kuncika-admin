import { useEffect, useState, type ChangeEvent } from 'react'
import { getPickupNote } from '../api/queries'

const label = 'Note signed by the renter'

export function PickupNotePicker({ picked, onPick }: { picked: File | null; onPick: (file: File) => void }) {
  const [url, setUrl] = useState<string | null>(null)

  useEffect(() => {
    if (!picked) {
      setUrl(null)
      return
    }
    const local = URL.createObjectURL(picked)
    setUrl(local)
    return () => URL.revokeObjectURL(local)
  }, [picked])

  const choose = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (file) onPick(file)
  }

  return (
    <div className="field doc-field">
      <span className="doc-label">{label}</span>
      <div className="doc-box">{url ? <img src={url} alt={label} /> : <p className="muted">Photograph the pickup note after the renter has signed it.</p>}</div>
      <label className="btn doc-pick">
        {picked ? 'Replace photo' : 'Choose photo'}
        <input type="file" className="visually-hidden" name="pickup_note" aria-label={`${label}: ${picked ? 'replace' : 'choose'} the photo`} accept="image/jpeg,image/png,image/webp" onChange={choose} />
      </label>
    </div>
  )
}

export function PickupNoteView({ bookingId }: { bookingId: string }) {
  const [url, setUrl] = useState<string | null>(null)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    const controller = new AbortController()
    let remote: string | null = null
    getPickupNote(bookingId, controller.signal)
      .then((blob) => {
        remote = URL.createObjectURL(blob)
        setUrl(remote)
      })
      .catch(() => {
        if (!controller.signal.aborted) setFailed(true)
      })
    return () => {
      controller.abort()
      if (remote) URL.revokeObjectURL(remote)
    }
  }, [bookingId])

  return (
    <div className="doc-box">
      {url && <img src={url} alt={label} />}
      {!url && <p className="muted">{failed ? 'The photo could not be loaded.' : 'Loading the photo'}</p>}
    </div>
  )
}
