import { useState } from "react";
import { asApiError } from "../api/errors";
import {
  getStatementPreview,
  issueStatement,
  type Statement,
} from "../api/queries";
import { formatDate, formatRupiah, todayInJakarta } from "../lib/format";
import { useResource } from "../lib/useResource";
import { Alert } from "./Alert";
import { Button } from "./Button";
import { Dialog } from "./Dialog";
import { TextField } from "./TextField";

type Props = { onClose: () => void; onIssued: (statement: Statement) => void };

export function IssueStatementDialog({ onClose, onIssued }: Props) {
  const today = todayInJakarta();
  const [periodEnd, setPeriodEnd] = useState(today);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const valid = periodEnd !== "" && periodEnd <= today;
  const { state } = useResource(
    (signal) =>
      valid
        ? getStatementPreview(periodEnd, signal)
        : Promise.reject(new Error("date")),
    [periodEnd],
  );
  const preview = state.status === "ready" ? state.data.data : null;

  const issue = async () => {
    setBusy(true);
    setProblem(null);
    try {
      const result = await issueStatement(periodEnd);
      onIssued(result.data);
    } catch (error) {
      setProblem(asApiError(error).message);
      setBusy(false);
    }
  };

  return (
    <Dialog title="Issue a statement" onClose={onClose}>
      <TextField
        label="Bill up to (not included)"
        type="date"
        max={today}
        value={periodEnd}
        onChange={(event) => setPeriodEnd(event.target.value)}
        hint="Everything recorded before this day and not billed yet goes into one statement."
        error={valid ? undefined : "Pick a day that is not in the future."}
      />
      {problem && <Alert kind="error">{problem}</Alert>}
      {valid && state.status === "loading" && (
        <p role="status">Counting what would be billed</p>
      )}
      {valid && state.status === "error" && (
        <Alert kind="error">{state.error.message}</Alert>
      )}
      {preview && preview.entries === 0 && (
        <p role="status">
          Nothing is waiting to be billed before {formatDate(periodEnd)}.
        </p>
      )}
      {preview && preview.entries > 0 && (
        <dl
          className="facts facts-money"
          aria-label="What this statement bills"
        >
          <dt>Period</dt>
          <dd>
            {formatDate(preview.period_start ?? periodEnd)} to{" "}
            {formatDate(preview.period_end)}
          </dd>
          <dt>Entries</dt>
          <dd>{preview.entries}</dd>
          <dt>Payments</dt>
          <dd>{formatRupiah(preview.base_amount)}</dd>
          <dt>Gateway fees (MDR)</dt>
          <dd>{formatRupiah(preview.mdr_amount)}</dd>
          <dt>
            {preview.commission_amount < 0
              ? "Credit for the partner"
              : "Commission owed"}
          </dt>
          <dd>
            <strong>{formatRupiah(Math.abs(preview.commission_amount))}</strong>
          </dd>
        </dl>
      )}
      <div className="dialog-actions">
        <button type="button" className="btn btn-plain" onClick={onClose}>
          Cancel
        </button>
        <Button
          type="button"
          className="btn btn-primary"
          busy={busy}
          disabled={!preview || preview.entries === 0}
          onClick={() => void issue()}
        >
          {preview && preview.entries > 0
            ? `Issue ${formatRupiah(Math.abs(preview.commission_amount))}`
            : "Issue statement"}
        </Button>
      </div>
    </Dialog>
  );
}
