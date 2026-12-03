import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ApiError } from '../api/errors'
import { decideMember, getMember, getMemberDocument, type Member, type MemberDocumentKind } from '../api/queries'
import { useAuth } from '../auth/AuthContext'
import { Alert } from '../components/Alert'
import { ActionForm } from '../components/BookingActions'
import { TextAreaField } from '../components/Fields'
import { MemberStatus, memberStatuses } from '../components/MemberStatus'
import { NoticeDialog } from '../components/NoticeDialog'
import { formatDateTime } from '../lib/format'
import { useResource } from '../lib/useResource'
import { usePage } from '../lib/usePage'

type Action = 'survey' | 'verification' | 'approve' | 'reject' | 'revoke'

const actions: Record<Action, { button: string; consequence: string; done: string; field: string; needsReason?: boolean }> = {
  survey: { button: 'Start survey', consequence: 'Press this on the day the team visits. The applicant is emailed that the survey is today.', done: 'Survey started. The applicant was emailed.', field: 'Note for the applicant (optional)' },
  verification: { button: 'Move to verification', consequence: 'The visit is done and the documents are being checked. No email is sent.', done: 'Now in verification.', field: 'Note, shown to the applicant (optional)' },
  approve: { button: 'Approve as member', consequence: 'The applicant becomes a member, is emailed, and no longer leaves a deposit at pickup.', done: 'Approved. The applicant is now a member.', field: 'Note for the applicant (optional)' },
  reject: { button: 'Reject application', consequence: 'The applicant is emailed the reason and may correct the application and send it again.', done: 'Application rejected. The applicant was emailed.', field: 'Reason, shown to the applicant', needsReason: true },
  revoke: { button: 'Revoke membership', consequence: 'The renter leaves a deposit again from the next pickup. No email is sent; the reason shows on their membership page.', done: 'Membership revoked.', field: 'Reason, shown to the applicant', needsReason: true },
}

const nextActions: Record<Member['status'], Action[]> = {
  draft: [],
  submitted: ['reject', 'survey'],
  survey: ['reject', 'verification'],
  verification: ['reject', 'approve'],
  active: ['revoke'],
  rejected: [],
  revoked: [],
}

const nextSteps: Record<Member['status'], string> = {
  draft: 'The applicant has not sent this application yet.',
  submitted: 'Check the details and documents, then start the survey on the day of the visit.',
  survey: 'The team is visiting. Move to verification once the visit is done.',
  verification: 'Check what the survey found, then approve or reject.',
  active: 'This renter is a member. Nothing more to do.',
  rejected: 'Waiting for the applicant to correct the application and send it again.',
  revoked: 'The membership was revoked. The renter may apply again.',
}

const documentLabels: Record<MemberDocumentKind, string> = {
  ktp: 'KTP',
  kk: 'Family card (KK)',
  sim: 'SIM A',
  selfie: 'Selfie holding the KTP',
  job: 'Proof of work',
  residence: 'Proof of residence',
}

export function MemberPage() {
  const { id = '' } = useParams()
  const { state, reload, refresh } = useResource((signal) => getMember(id, signal), [id])
  usePage(state.status === 'ready' ? state.data.data.applicant.full_name : 'Member')

  if (state.status === 'loading') return <p role="status">Loading the application</p>
  if (state.status === 'error') {
    return (
      <div className="stack">
        <Link className="back-link" to="/members">
          Members
        </Link>
        <h1>{state.error.status === 404 ? 'Application not found' : 'The application could not be loaded'}</h1>
        <Alert kind="error">{state.error.message}</Alert>
        {state.error.status !== 404 && (
          <button type="button" className="btn" onClick={reload}>
            Try again
          </button>
        )}
      </div>
    )
  }
  return <Detail member={state.data.data} refresh={refresh} />
}

function Detail({ member, refresh }: { member: Member; refresh: () => void }) {
  const { profile } = useAuth()
  const canReview = Boolean(profile?.permissions.includes('member.review'))
  const [action, setAction] = useState<Action | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const kinds = (Object.keys(documentLabels) as MemberDocumentKind[]).filter((kind) => kind !== 'residence' || member.residence_required || member.documents.residence)

  return (
    <div className="stack">
      <Link className="back-link" to="/members">
        Members
      </Link>
      <div className="page-head">
        <h1>{member.applicant.full_name}</h1>
        <MemberStatus status={member.status} />
      </div>
      <NoticeDialog message={notice} onClose={() => setNotice(null)} />

      <section className="panel stack" aria-labelledby="next">
        <h2 id="next">Next step</h2>
        <p>{nextSteps[member.status]}</p>
        {member.reason && <p>Reason: {member.reason}</p>}
        {canReview && (
          <div className="actions">
            {nextActions[member.status].map((name) => (
              <button key={name} type="button" className={actions[name].needsReason ? 'btn btn-danger' : 'btn btn-primary'} onClick={() => setAction(name)}>
                {actions[name].button}
              </button>
            ))}
          </div>
        )}
      </section>

      <div className="columns">
        <section className="panel stack" aria-labelledby="applicant">
          <h2 id="applicant">Applicant</h2>
          <dl className="facts">
            <dt>Email</dt>
            <dd>{member.applicant.email}</dd>
            <dt>Phone</dt>
            <dd>{member.phone}</dd>
            <dt>NIK</dt>
            <dd className="mono">{member.nik}</dd>
            <dt>KK number</dt>
            <dd className="mono">{member.kk_number}</dd>
            <dt>KTP address</dt>
            <dd>{member.ktp_address}</dd>
            <dt>Lives at</dt>
            <dd>{member.domicile_address}</dd>
          </dl>
        </section>

        <section className="panel stack" aria-labelledby="history">
          <h2 id="history">History</h2>
          <ol className="lines">
            {member.events.map((event, index) => (
              <li key={index}>
                <strong>{memberStatuses[event.status].label}</strong>
                <span className="muted">{formatDateTime(event.created_at)}</span>
                {event.note && <span>{event.note}</span>}
              </li>
            ))}
          </ol>
        </section>
      </div>

      <section className="panel stack" aria-labelledby="documents">
        <h2 id="documents">Documents</h2>
        <div className="member-docs">
          {kinds.map((kind) => (
            <DocumentPhoto key={`${kind}-${member.submitted_at}`} memberId={member.id} kind={kind} present={member.documents[kind]} />
          ))}
        </div>
      </section>

      {action && (
        <DecisionDialog
          member={member}
          action={action}
          onClose={() => setAction(null)}
          onDone={() => {
            setNotice(actions[action].done)
            setAction(null)
            window.dispatchEvent(new Event('rentcar:members-changed'))
            refresh()
          }}
        />
      )}
    </div>
  )
}

function DecisionDialog({ member, action, onClose, onDone }: { member: Member; action: Action; onClose: () => void; onDone: () => void }) {
  const [note, setNote] = useState('')
  const { button, consequence, field, needsReason } = actions[action]
  return (
    <ActionForm
      title={`${button}: ${member.applicant.full_name}`}
      submitLabel={button}
      danger={needsReason}
      closeLabel="Not yet"
      onClose={onClose}
      onSubmit={async () => {
        if (needsReason && !note.trim()) throw new ApiError(0, 'invalid', 'Write the reason first.')
        await decideMember(member.id, { action, note: note.trim() || undefined })
        onDone()
      }}
    >
      <p>{consequence}</p>
      <TextAreaField label={field} value={note} maxLength={500} onChange={(event) => setNote(event.target.value)} />
    </ActionForm>
  )
}

function DocumentPhoto({ memberId, kind, present }: { memberId: string; kind: MemberDocumentKind; present: boolean }) {
  const label = documentLabels[kind]
  const [url, setUrl] = useState<string | null>(null)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    if (!present) return
    const controller = new AbortController()
    let remote: string | null = null
    getMemberDocument(memberId, kind, controller.signal)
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
  }, [memberId, kind, present])

  return (
    <div className="field doc-field">
      <span className="doc-label">{label}</span>
      <div className="doc-box">
        {url && <img src={url} alt={label} />}
        {!url && <p className="muted">{!present ? 'Not uploaded' : failed ? 'The photo could not be loaded.' : 'Loading the photo'}</p>}
      </div>
      {url && (
        <a className="btn doc-pick" href={url} target="_blank" rel="noreferrer" aria-label={`Open ${label} full size`}>
          Open full size
        </a>
      )}
    </div>
  )
}
