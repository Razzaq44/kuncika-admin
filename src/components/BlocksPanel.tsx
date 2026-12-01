import { useState, type FormEvent } from 'react'
import { asApiError } from '../api/errors'
import { useResource } from '../lib/useResource'
import { formatDate } from '../lib/format'
import { Alert } from './Alert'
import { Button } from './Button'
import { DateRangeFields } from './DateRange'
import { Dialog } from './Dialog'
import { ErrorDialog } from './ErrorDialog'
import { NoticeDialog } from './NoticeDialog'
import { TextField } from './TextField'

export type Block = { id: string; start_date: string; end_date: string; reason?: string | null }

type Words = {
  key: string
  title: string
  intro: string
  loading: string
  empty: string
  addTitle: string
  endLabel: string
  submit: string
  pickDays: string
  added: string
  removed: string
  removeTitle: string
  removeBody: string
}

type BlockApi = {
  list: (ownerId: string, signal?: AbortSignal) => Promise<{ data: Block[] }>
  create: (ownerId: string, body: { start_date: string; end_date: string; reason?: string }) => Promise<unknown>
  remove: (ownerId: string, blockId: string) => Promise<unknown>
}

type Props = { ownerId: string; editable: boolean; words: Words; api: BlockApi }

export function BlocksPanel({ ownerId, editable, words, api }: Props) {
  const { state, reload } = useResource((signal) => api.list(ownerId, signal), [ownerId])
  const [start, setStart] = useState('')
  const [end, setEnd] = useState('')
  const [reason, setReason] = useState('')
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [removing, setRemoving] = useState<Block | null>(null)

  const add = async (event: FormEvent) => {
    event.preventDefault()
    setNotice(null)
    setProblem(null)
    if (!start || !end || end <= start) {
      setProblem(words.pickDays)
      return
    }
    setBusy(true)
    try {
      await api.create(ownerId, { start_date: start, end_date: end, reason: reason.trim() || undefined })
      setStart('')
      setEnd('')
      setReason('')
      setNotice(words.added)
      reload()
    } catch (error) {
      setProblem(asApiError(error).message)
    } finally {
      setBusy(false)
    }
  }

  const remove = async () => {
    if (!removing) return
    setBusy(true)
    setProblem(null)
    try {
      await api.remove(ownerId, removing.id)
      setNotice(words.removed)
      reload()
    } catch (error) {
      setProblem(asApiError(error).message)
    } finally {
      setBusy(false)
      setRemoving(null)
    }
  }

  return (
    <section className="panel stack" aria-labelledby={`${words.key}-title`}>
      <h2 id={`${words.key}-title`}>{words.title}</h2>
      <p className="muted">{words.intro}</p>
      <NoticeDialog message={notice} onClose={() => setNotice(null)} />
      <ErrorDialog message={problem} onClose={() => setProblem(null)} />
      {state.status === 'loading' && <p role="status">{words.loading}</p>}
      {state.status === 'error' && (
        <div className="stack">
          <Alert kind="error">{state.error.message}</Alert>
          <button type="button" className="btn" onClick={reload}>
            Try again
          </button>
        </div>
      )}
      {state.status === 'ready' && state.data.data.length === 0 && <p className="muted">{words.empty}</p>}
      {state.status === 'ready' && state.data.data.length > 0 && (
        <ul className="queue block-list">
          {state.data.data.map((block) => (
            <li key={block.id}>
              <span className="block-row">
                <span className="queue-main">
                  <strong>
                    {formatDate(block.start_date)} to {formatDate(block.end_date)}
                  </strong>
                  <span className="sub">{block.reason ?? 'No reason given'}</span>
                </span>
                {editable && (
                  <button type="button" className="btn btn-plain" disabled={busy} onClick={() => setRemoving(block)}>
                    Remove <span className="visually-hidden">the block from {formatDate(block.start_date)}</span>
                  </button>
                )}
              </span>
            </li>
          ))}
        </ul>
      )}
      {editable && (
        <form className="stack" onSubmit={add} noValidate>
          <h3>{words.addTitle}</h3>
          <div className="form-columns">
            <DateRangeFields
              startLabel="First day"
              endLabel={words.endLabel}
              start={start}
              end={end}
              onStart={(value) => {
                setStart(value)
                if (end && end <= value) setEnd('')
              }}
              onEnd={setEnd}
              onPick={(from, to) => {
                setStart(from)
                setEnd(to)
              }}
            />
            <TextField label="Reason (optional)" maxLength={500} value={reason} onChange={(event) => setReason(event.target.value)} />
          </div>
          <div className="save-bar">
            <Button type="submit" className="btn btn-primary" busy={busy}>
              {words.submit}
            </Button>
          </div>
        </form>
      )}
      {removing && (
        <Dialog title={words.removeTitle} onClose={() => setRemoving(null)}>
          <p>
            {formatDate(removing.start_date)} to {formatDate(removing.end_date)}. {words.removeBody}
          </p>
          <div className="dialog-actions">
            <button type="button" className="btn btn-plain" onClick={() => setRemoving(null)}>
              Keep it
            </button>
            <Button type="button" className="btn btn-danger" busy={busy} onClick={() => void remove()}>
              Remove block
            </Button>
          </div>
        </Dialog>
      )}
    </section>
  )
}
