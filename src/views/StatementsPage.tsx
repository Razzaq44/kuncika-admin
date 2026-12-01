import { useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { getCommissionSummary, getStatementPreview, listStatements, type StatementStatus } from '../api/queries'
import { useAuth } from '../auth/AuthContext'
import { Alert } from '../components/Alert'
import { SelectField } from '../components/Fields'
import { IssueStatementDialog } from '../components/IssueStatementDialog'
import { Pager } from '../components/Pager'
import { StatementStatus as StatementLabel } from '../components/StatementStatus'
import { formatDate, formatNumber, formatRupiah, monthRange, todayInJakarta } from '../lib/format'
import { useResource } from '../lib/useResource'
import { usePage } from '../lib/usePage'

const statuses = ['issued', 'paid', 'void'] as const
const statusWords = { issued: 'Waiting for payment', paid: 'Paid', void: 'Void' }

export function StatementsPage() {
  usePage('Commission')
  const { profile } = useAuth()
  const navigate = useNavigate()
  const canBill = Boolean(profile?.permissions.includes('commission.bill'))
  const canSettle = Boolean(profile?.permissions.includes('settings.manage'))
  const [params, setParams] = useSearchParams()
  const status = statuses.find((item) => item === params.get('status'))
  const page = Math.max(1, Number(params.get('page')) || 1)
  const [issuing, setIssuing] = useState(false)
  const today = todayInJakarta()
  const month = monthRange(today, 0)

  const summary = useResource((signal) => getCommissionSummary(month.from, month.to, signal), [month.from])
  const waiting = useResource((signal) => getStatementPreview(today, signal), [today])
  const list = useResource((signal) => listStatements({ status: status as StatementStatus | undefined, page, per_page: 20 }, signal), [status, page])

  const setParam = (name: string, value: string) => {
    const copy = new URLSearchParams(params)
    copy.delete('page')
    if (value) copy.set(name, value)
    else copy.delete(name)
    setParams(copy)
  }
  const goTo = (next: number) => {
    const copy = new URLSearchParams(params)
    if (next > 1) copy.set('page', String(next))
    else copy.delete('page')
    setParams(copy)
  }

  const totals = summary.state.status === 'ready' ? summary.state.data.data : null
  const unbilled = waiting.state.status === 'ready' ? waiting.state.data.data : null

  return (
    <div className="stack">
      <div className="page-head">
        <h1>Commission</h1>
        {canSettle && (
          <Link className="btn" to="/settings/commission">
            Change the rates
          </Link>
        )}
      </div>

      <section className="panel stack" aria-labelledby="waiting-title">
        <h2 id="waiting-title">Not billed yet</h2>
        {waiting.state.status === 'loading' && <p role="status">Counting what is waiting to be billed</p>}
        {waiting.state.status === 'error' && <Alert kind="error">{waiting.state.error.message}</Alert>}
        {unbilled && unbilled.entries === 0 && <p className="muted">Nothing is waiting. New payments and refunds show up here the day after they happen.</p>}
        {unbilled && unbilled.entries > 0 && (
          <div className="queue-head">
            <p>
              <strong className="money-number">{formatRupiah(Math.abs(unbilled.commission_amount))}</strong>
              <span className="muted">
                {' '}
                {unbilled.commission_amount < 0 ? 'credit for the partner' : 'commission owed'} from {formatNumber(unbilled.entries)} {unbilled.entries === 1 ? 'entry' : 'entries'} since {formatDate(unbilled.period_start ?? today)}
              </span>
            </p>
            {canBill && (
              <button type="button" className="btn btn-primary" onClick={() => setIssuing(true)}>
                Issue statement
              </button>
            )}
          </div>
        )}
      </section>

      <section className="tiles" aria-label="This month">
        <div className="tile tile-main">
          <span className="tile-number">{totals ? formatRupiah(totals.commission_amount) : '...'}</span>
          <span className="tile-label">commission this month</span>
          <span className="sub">{totals ? `${formatNumber(totals.entries)} ledger ${totals.entries === 1 ? 'entry' : 'entries'}` : ''}</span>
        </div>
        <div className="tile">
          <span className="tile-number">{totals ? formatRupiah(totals.base_amount) : '...'}</span>
          <span className="tile-label">paid by customers</span>
        </div>
        <div className="tile">
          <span className="tile-number">{totals ? formatRupiah(totals.mdr_amount) : '...'}</span>
          <span className="tile-label">gateway fees (MDR)</span>
        </div>
      </section>

      <div className="list-head">
        <h2>Statements</h2>
        <SelectField label="Show" value={status ?? ''} onChange={(event) => setParam('status', event.target.value)} options={[{ value: '', label: 'All' }, ...statuses.map((item) => ({ value: item, label: statusWords[item] }))]} />
      </div>
      {list.state.status === 'loading' && (
        <div className="panel skeleton" role="status">
          <span className="visually-hidden">Loading statements</span>
          <div className="skeleton-row" />
        </div>
      )}
      {list.state.status === 'error' && (
        <div className="stack">
          <Alert kind="error">{list.state.error.message}</Alert>
          <button type="button" className="btn" onClick={list.reload}>
            Try again
          </button>
        </div>
      )}
      {list.state.status === 'ready' && list.state.data.data.length === 0 && (
        <div className="panel">
          <p>{status ? 'No statement matches this filter.' : 'No statement has been issued yet.'}</p>
        </div>
      )}
      {list.state.status === 'ready' && list.state.data.data.length > 0 && (
        <>
          <div className="table-wrap" role="region" aria-label="Statements" tabIndex={0}>
            <table className="table">
              <caption className="visually-hidden">Commission statements, newest first</caption>
              <thead>
                <tr>
                  <th scope="col">Statement</th>
                  <th scope="col">Period</th>
                  <th scope="col" className="num">
                    Commission
                  </th>
                  <th scope="col">Due</th>
                  <th scope="col">Status</th>
                </tr>
              </thead>
              <tbody>
                {list.state.data.data.map((statement) => (
                  <tr key={statement.id}>
                    <th scope="row" className="cell-name">
                      <Link to={`/commission/${statement.id}`}>{statement.number}</Link>
                      <span className="sub">
                        {formatNumber(statement.entries)} {statement.entries === 1 ? 'entry' : 'entries'}
                      </span>
                    </th>
                    <td className="nowrap">
                      {formatDate(statement.period_start)}
                      <span className="sub">to {formatDate(statement.period_end)}</span>
                    </td>
                    <td className="num nowrap">
                      {formatRupiah(Math.abs(statement.commission_amount))}
                      {statement.commission_amount < 0 && <span className="sub">credit for the partner</span>}
                    </td>
                    <td className="nowrap">{formatDate(statement.due_date)}</td>
                    <td className="nowrap">
                      <StatementLabel statement={statement} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pager page={list.state.data.meta.page} perPage={list.state.data.meta.per_page} total={list.state.data.meta.total} onPage={goTo} />
        </>
      )}
      {issuing && (
        <IssueStatementDialog
          onClose={() => setIssuing(false)}
          onIssued={(statement) => {
            setIssuing(false)
            navigate(`/commission/${statement.id}`, { state: { notice: `${statement.number} is issued.` } })
          }}
        />
      )}
    </div>
  )
}
