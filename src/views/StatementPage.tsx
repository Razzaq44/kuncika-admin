import { useState } from "react";
import { Link, useLocation, useParams } from "react-router-dom";
import { asApiError } from "../api/errors";
import {
  getStatement,
  listStatementEntries,
  markStatementPaid,
  voidStatement,
  type Statement,
} from "../api/queries";
import { useAuth } from "../auth/AuthContext";
import { Alert } from "../components/Alert";
import { Button } from "../components/Button";
import { Dialog } from "../components/Dialog";
import { ErrorDialog } from "../components/ErrorDialog";
import { NoticeDialog } from "../components/NoticeDialog";
import { Pager } from "../components/Pager";
import { StatementStatus } from "../components/StatementStatus";
import { TextField } from "../components/TextField";
import {
  formatDate,
  formatDateTime,
  formatNumber,
  formatRupiah,
} from "../lib/format";
import { useResource } from "../lib/useResource";
import { usePage } from "../lib/usePage";

export function StatementPage() {
  const { id = "" } = useParams();
  const { state, reload } = useResource(
    (signal) => getStatement(id, signal),
    [id],
  );
  if (state.status === "loading")
    return <p role="status">Loading the statement</p>;
  if (state.status === "error") {
    return (
      <div className="stack">
        <Link className="back-link" to="/commission">
          Commission
        </Link>
        <h1>
          {state.error.status === 404
            ? "Statement not found"
            : "The statement could not be loaded"}
        </h1>
        <Alert kind="error">{state.error.message}</Alert>
        {state.error.status !== 404 && (
          <button type="button" className="btn" onClick={reload}>
            Try again
          </button>
        )}
      </div>
    );
  }
  return <Detail key={state.data.data.id} initial={state.data.data} />;
}

function Detail({ initial }: { initial: Statement }) {
  usePage(initial.number);
  const { profile } = useAuth();
  const canBill = Boolean(profile?.permissions.includes("commission.bill"));
  const canOpenBookings = Boolean(
    profile?.permissions.includes("booking.read"),
  );
  const location = useLocation();
  const [statement, setStatement] = useState(initial);
  const [dialog, setDialog] = useState<"paid" | "void" | null>(null);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(
    (location.state as { notice?: string } | null)?.notice ?? null,
  );
  const [page, setPage] = useState(1);
  const entries = useResource(
    (signal) => listStatementEntries(statement.id, page, signal),
    [statement.id, page, statement.status],
  );

  const settle = async () => {
    setBusy(true);
    setProblem(null);
    try {
      const result =
        dialog === "paid"
          ? await markStatementPaid(statement.id, text.trim())
          : await voidStatement(statement.id, text.trim());
      setStatement(result.data);
      setNotice(
        dialog === "paid"
          ? `${statement.number} is marked as paid.`
          : `${statement.number} is voided. Its entries go into the next statement.`,
      );
      setDialog(null);
      setText("");
    } catch (error) {
      setProblem(asApiError(error).message);
      setDialog(null);
    } finally {
      setBusy(false);
    }
  };

  const credit = statement.commission_amount < 0;
  return (
    <div className="stack">
      <Link className="back-link" to="/commission">
        Commission
      </Link>
      <div className="page-head">
        <h1>{statement.number}</h1>
        <StatementStatus statement={statement} />
      </div>
      <NoticeDialog message={notice} onClose={() => setNotice(null)} />
      <ErrorDialog message={problem} onClose={() => setProblem(null)} />
      <section className="panel stack" aria-labelledby="owed-title">
        <h2 id="owed-title">
          {credit ? "Credit for the partner" : "Commission owed"}
        </h2>
        <p className="money-number">
          {formatRupiah(Math.abs(statement.commission_amount))}
        </p>
        <dl className="facts facts-money">
          <dt>Period</dt>
          <dd>
            {formatDate(statement.period_start)} to{" "}
            {formatDate(statement.period_end)}
          </dd>
          <dt>Issued</dt>
          <dd>{formatDateTime(statement.issued_at)}</dd>
          <dt>Due</dt>
          <dd>{formatDate(statement.due_date)}</dd>
          <dt>Paid by customers</dt>
          <dd>{formatRupiah(statement.base_amount)}</dd>
          <dt>Gateway fees (MDR)</dt>
          <dd>{formatRupiah(statement.mdr_amount)}</dd>
          <dt>The partner keeps</dt>
          <dd>{formatRupiah(statement.operator_amount)}</dd>
          {statement.status === "paid" && (
            <>
              <dt>Paid</dt>
              <dd>
                {statement.paid_at ? formatDateTime(statement.paid_at) : ""}
                {statement.payment_reference
                  ? `, ${statement.payment_reference}`
                  : ""}
              </dd>
            </>
          )}
          {statement.status === "void" && (
            <>
              <dt>Voided</dt>
              <dd>
                {statement.voided_at ? formatDateTime(statement.voided_at) : ""}
                {statement.void_reason ? `, ${statement.void_reason}` : ""}
              </dd>
            </>
          )}
        </dl>
        {canBill && statement.status === "issued" && (
          <div className="save-bar">
            <button
              type="button"
              className="btn btn-danger"
              onClick={() => setDialog("void")}
            >
              Void statement
            </button>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => setDialog("paid")}
            >
              Mark as paid
            </button>
          </div>
        )}
      </section>

      <h2>Lines</h2>
      {entries.state.status === "loading" && (
        <p role="status">Loading the lines</p>
      )}
      {entries.state.status === "error" && (
        <Alert kind="error">{entries.state.error.message}</Alert>
      )}
      {entries.state.status === "ready" && (
        <>
          <div
            className="table-wrap"
            role="region"
            aria-label="Lines of the statement"
            tabIndex={0}
          >
            <table className="table">
              <caption className="visually-hidden">
                The ledger lines this statement bills, oldest first
              </caption>
              <thead>
                <tr>
                  <th scope="col">Booking</th>
                  <th scope="col">Date</th>
                  <th scope="col" className="num">
                    Payment
                  </th>
                  <th scope="col" className="num">
                    MDR
                  </th>
                  <th scope="col" className="num">
                    Commission
                  </th>
                </tr>
              </thead>
              <tbody>
                {entries.state.data.data.map((entry) => (
                  <tr key={entry.id}>
                    <th scope="row" className="cell-name">
                      {canOpenBookings ? (
                        <Link to={`/bookings/${entry.booking_id}`}>
                          {entry.booking_code}
                        </Link>
                      ) : (
                        <span className="mono">{entry.booking_code}</span>
                      )}
                      <span className="sub">
                        {entry.kind === "accrual"
                          ? `${entry.rate_bps / 100}% of the payment after MDR`
                          : "Refund, taken back"}
                      </span>
                    </th>
                    <td className="nowrap">
                      {formatDate(entry.created_at.slice(0, 10))}
                    </td>
                    <td className="num nowrap">
                      {formatRupiah(entry.base_amount)}
                    </td>
                    <td className="num nowrap">
                      {entry.mdr_amount > 0 ? (
                        formatRupiah(entry.mdr_amount)
                      ) : (
                        <span className="muted">None</span>
                      )}
                    </td>
                    <td className="num nowrap">
                      {formatRupiah(entry.commission_amount)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="muted">
            {formatNumber(entries.state.data.meta.total)}{" "}
            {entries.state.data.meta.total === 1 ? "line" : "lines"}
          </p>
          <Pager
            page={entries.state.data.meta.page}
            perPage={entries.state.data.meta.per_page}
            total={entries.state.data.meta.total}
            onPage={setPage}
          />
        </>
      )}

      {dialog && (
        <Dialog
          title={
            dialog === "paid"
              ? `Mark ${statement.number} as paid?`
              : `Void ${statement.number}?`
          }
          onClose={() => setDialog(null)}
        >
          <p>
            {dialog === "paid"
              ? `${formatRupiah(Math.abs(statement.commission_amount))} has been settled. A paid statement cannot change again.`
              : "Use this for a statement issued by mistake. Its lines go back to unbilled and the next statement bills them; this one stays on record as void."}
          </p>
          <TextField
            label={
              dialog === "paid"
                ? "Transfer reference (optional)"
                : "Reason (optional)"
            }
            maxLength={dialog === "paid" ? 100 : 200}
            value={text}
            onChange={(event) => setText(event.target.value)}
          />
          <div className="dialog-actions">
            <button
              type="button"
              className="btn btn-plain"
              onClick={() => setDialog(null)}
            >
              Cancel
            </button>
            <Button
              type="button"
              className={
                dialog === "paid" ? "btn btn-primary" : "btn btn-danger"
              }
              busy={busy}
              onClick={() => void settle()}
            >
              {dialog === "paid" ? "Mark as paid" : "Void statement"}
            </Button>
          </div>
        </Dialog>
      )}
    </div>
  );
}
