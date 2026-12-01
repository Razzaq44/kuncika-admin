import { useEffect, useState, type ChangeEvent } from 'react'
import { getDriverDocument, type DriverDocumentKind } from '../api/queries'

type Props = {
  label: string
  kind: DriverDocumentKind
  driverId?: string
  present: boolean
  version?: number
  picked: File | null
  editable: boolean
  busy?: boolean
  error?: string
  onPick: (file: File) => void
}

export function DriverDocument({ label, kind, driverId, present, version = 0, picked, editable, busy, error, onPick }: Props) {
  const [url, setUrl] = useState<string | null>(null)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    setFailed(false)
    if (picked) {
      const local = URL.createObjectURL(picked)
      setUrl(local)
      return () => URL.revokeObjectURL(local)
    }
    if (!driverId || !present) {
      setUrl(null)
      return
    }
    const controller = new AbortController()
    let remote: string | null = null
    getDriverDocument(driverId, kind, controller.signal)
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
  }, [picked, driverId, present, kind, version])

  const choose = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (file) onPick(file)
  }

  const has = present || picked !== null
  return (
    <div className="field doc-field">
      <span className="doc-label">{label}</span>
      <div className="doc-box">
        {url && <img src={url} alt={label} />}
        {!url && <p className="muted">{failed ? 'The photo could not be loaded.' : has ? 'Loading the photo' : 'No photo yet'}</p>}
      </div>
      {editable && (
        <label className="btn doc-pick" aria-busy={busy || undefined}>
          {has ? 'Replace photo' : 'Choose photo'}
          <input type="file" className="visually-hidden" name={`${kind}_photo`} aria-label={`${label}: ${has ? 'replace' : 'choose'} the photo`} aria-invalid={error ? true : undefined} accept="image/jpeg,image/png,image/webp" disabled={busy} onChange={choose} />
        </label>
      )}
      {error && <p className="field-error">{error}</p>}
    </div>
  )
}
