import { useEffect, useState, type FormEvent } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { listMembers } from '../api/queries'
import { ActiveFilters } from '../components/ActiveFilters'
import { Alert } from '../components/Alert'
import { SelectField } from '../components/Fields'
import { listedStatuses, MemberStatus, memberStatuses } from '../components/MemberStatus'
import { Pager } from '../components/Pager'
import { TextField } from '../components/TextField'
import { formatDateTime } from '../lib/format'
import { useResource } from '../lib/useResource'
import { usePage } from '../lib/usePage'

const pageSizes = [20, 50, 100]

export function MembersPage() {
  usePage('Members')
  const [params, setParams] = useSearchParams()
  const q = params.get('q') ?? ''
  const requested = params.get('status') ?? ''
  const status = listedStatuses.find((value) => value === requested) as Exclude<(typeof listedStatuses)[number], 'draft'> | undefined
  const page = Math.max(1, Number(params.get('page')) || 1)
  const perPage = pageSizes.includes(Number(params.get('per_page'))) ? Number(params.get('per_page')) : pageSizes[0]
  const [draftQ, setDraftQ] = useState(q)
  const key = params.toString()
  useEffect(() => {
    setDraftQ(params.get('q') ?? '')
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])
  const { state, reload } = useResource((signal) => listMembers({ page, per_page: perPage, q: q || undefined, status }, signal), [key])

  const change = (name: string, value: string) => {
    const next = new URLSearchParams(params)
    if (value) next.set(name, value)
    else next.delete(name)
    if (name !== 'page') next.delete('page')
    setParams(next)
  }
  useEffect(() => {
    if (draftQ.trim() === q) return
    const timer = setTimeout(() => change('q', draftQ.trim()), 400)
    return () => clearTimeout(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draftQ])
  const submit = (event: FormEvent) => {
    event.preventDefault()
    change('q', draftQ.trim())
  }

  return (
    <div className="stack">
      <h1>Members</h1>
      <form className="filters" role="search" aria-label="Filter the members" onSubmit={submit} noValidate>
        <TextField label="Search by name or email" type="search" value={draftQ} onChange={(event) => setDraftQ(event.target.value)} />
        <SelectField label="Status" value={status ?? ''} onChange={(event) => change('status', event.target.value)} options={[{ value: '', label: 'All statuses' }, ...listedStatuses.map((value) => ({ value, label: memberStatuses[value].label }))]} />
      </form>
      <ActiveFilters
        items={[
          ...(q ? [{ label: `Search: ${q}`, onRemove: () => change('q', '') }] : []),
          ...(status ? [{ label: `Status: ${memberStatuses[status].label}`, onRemove: () => change('status', '') }] : []),
        ]}
        onClear={() => setParams(new URLSearchParams())}
      />
      {state.status === 'loading' && (
        <div className="panel skeleton" role="status">
          <span className="visually-hidden">Loading members</span>
          {Array.from({ length: 4 }, (_, index) => (
            <div key={index} className="skeleton-row" />
          ))}
        </div>
      )}
      {state.status === 'error' && (
        <div className="stack">
          <Alert kind="error">{state.error.message}</Alert>
          <button type="button" className="btn" onClick={reload}>
            Try again
          </button>
        </div>
      )}
      {state.status === 'ready' && state.data.data.length === 0 && (
        <div className="panel">
          <p>{q || status ? 'No application matches these filters.' : 'Nobody has applied yet.'}</p>
        </div>
      )}
      {state.status === 'ready' && state.data.data.length > 0 && (
        <>
          <div className="list-head">
            <p className="muted" aria-live="polite">
              {state.data.meta.total} {state.data.meta.total === 1 ? 'application' : 'applications'}
            </p>
            <SelectField label="Per page" value={String(perPage)} onChange={(event) => change('per_page', event.target.value === String(pageSizes[0]) ? '' : event.target.value)} options={pageSizes.map((size) => ({ value: String(size), label: String(size) }))} />
          </div>
          <div className="table-wrap" role="region" aria-label="Members" tabIndex={0}>
            <table className="table">
              <caption className="visually-hidden">Applications, the most recently sent first</caption>
              <thead>
                <tr>
                  <th scope="col">Applicant</th>
                  <th scope="col">Phone</th>
                  <th scope="col">Status</th>
                  <th scope="col">Sent</th>
                </tr>
              </thead>
              <tbody>
                {state.data.data.map((member) => (
                  <tr key={member.id}>
                    <th scope="row" className="cell-name">
                      <Link to={`/members/${member.id}`}>{member.applicant.full_name}</Link>
                      <span className="sub">{member.applicant.email}</span>
                    </th>
                    <td className="nowrap">{member.phone}</td>
                    <td className="nowrap">
                      <MemberStatus status={member.status} />
                    </td>
                    <td className="nowrap">{member.submitted_at ? formatDateTime(member.submitted_at) : ''}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pager page={state.data.meta.page} perPage={state.data.meta.per_page} total={state.data.meta.total} onPage={(next) => change('page', next > 1 ? String(next) : '')} />
        </>
      )}
    </div>
  )
}
