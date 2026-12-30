import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Link, useNavigate, useParams } from "react-router-dom";
import { errorMessage } from "../../lib/errors";
import { formatManilaDate, formatManilaDateTime, formatMemberCount } from "../../lib/format";
import { useDocumentTitle } from "../../lib/useDocumentTitle";
import { buildPersonPalettes, fallbackPersonPalette } from "../../ui/people";
import { PageHeader } from "../../ui/layout/PageHeader";
import { SectionCard } from "../../ui/layout/SectionCard";
import { Button } from "../../ui/primitives/Button";
import { ConfirmDialog } from "../../ui/primitives/ConfirmDialog";
import { ErrorState } from "../../ui/primitives/Feedback";
import { Icon } from "../../ui/primitives/Icon";
import { Money } from "../../ui/primitives/Money";
import { PersonAvatar } from "../../ui/primitives/PersonAvatar";
import { useToast } from "../../ui/primitives/toastContext";
import { SplitLine } from "../balances/SplitLine";
import { CommentThread } from "../comments/CommentThread";
import { useDashboard } from "../dashboard/useDashboard";
import { deleteExpense } from "./api";
import { useExpense } from "./useExpense";

const methodLabels = {
  equal: "Equal split",
  exact: "Exact amounts",
  percent: "Percentages",
  shares: "Shares"
} as const;

export function ExpenseDetailPage() {
  const { expenseId } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { data: dashboard } = useDashboard();
  const { data, isPending, isError, error, refetch } = useExpense(expenseId ?? null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  useDocumentTitle(data ? `${data.expense.description} · BayadPo` : "Expense · BayadPo");

  const mutation = useMutation({
    mutationFn: () => deleteExpense(expenseId as string, data?.expense.version ?? 0),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["dashboard"] }),
        queryClient.invalidateQueries({ queryKey: ["group"] }),
        queryClient.invalidateQueries({ queryKey: ["friend"] }),
        queryClient.invalidateQueries({ queryKey: ["activity"] }),
        queryClient.invalidateQueries({ queryKey: ["expenses"] })
      ]);
      toast("Expense deleted. Balances recalculated.");
      const groupId = data?.expense.group_id;
      navigate(groupId ? `/groups/${groupId}` : "/", { replace: true });
    },
    onError: (mutationError) => toast(errorMessage(mutationError))
  });

  if (isPending || !dashboard) {
    return (
      <>
        <PageHeader title="Expense" subtitle="Loading the shared record…" />
        <section className="card" aria-busy="true">
          <div className="card__body">
            <div className="skeleton skeleton--title" />
            <div className="skeleton skeleton--row" style={{ marginTop: 20 }} />
            <div className="skeleton skeleton--row" style={{ marginTop: 10 }} />
          </div>
        </section>
      </>
    );
  }

  if (isError || !data) {
    return (
      <>
        <PageHeader title="Expense" subtitle="We couldn't load this expense." />
        <section className="card">
          <ErrorState
            title="The expense didn't load."
            description={error ? errorMessage(error) : "Try again."}
            onRetry={() => void refetch()}
            secondary={
              <Button variant="secondary" asChild>
                <Link to="/">Back to Home</Link>
              </Button>
            }
          />
        </section>
      </>
    );
  }

  const expense = data.expense;
  const viewerId = dashboard.profile.id;
  const otherParticipant = data.participants.find((person) => person.user_id !== viewerId);
  const backTo = expense.group_id
    ? `/groups/${expense.group_id}`
    : otherParticipant
      ? `/friends/${otherParticipant.user_id}`
      : "/";

  const group = expense.group_id
    ? dashboard.groups.find((item) => item.id === expense.group_id)
    : undefined;

  const people = [
    { id: dashboard.profile.id, display_name: dashboard.profile.display_name },
    ...data.participants.map((person) => ({
      id: person.user_id,
      display_name: person.display_name
    })),
    ...data.history.map((entry) => entry.actor)
  ];
  const palettes = buildPersonPalettes(people, viewerId);
  const viewerPaid = data.participants.find((person) => person.user_id === viewerId);
  // dashboard.groups lists active groups only, so a missing group means archived.
  const groupArchived = expense.group_id !== null && !group;
  const canEdit =
    !groupArchived &&
    (expense.group_id !== null ||
      expense.created_by.id === viewerId ||
      (viewerPaid?.paid_share_minor ?? 0) > 0);

  const payerNames = data.participants
    .filter((person) => person.paid_share_minor > 0)
    .map((person) => person.display_name);

  return (
    <>
      <PageHeader
        title={expense.description}
        subtitle={`${expense.group_id ? (group?.name ?? "Shared group") : "Direct expense"} · ${formatManilaDate(
          expense.expense_date,
          { month: "short", day: "numeric", year: "numeric" }
        )}`}
        actions={
          canEdit ? (
            <Button variant="secondary" asChild>
              <Link to={`/expenses/${expense.id}/edit`}>Edit expense</Link>
            </Button>
          ) : null
        }
      />

      <Link className="back-link" to={backTo}>
        <Icon name="arrow-left" size={16} />
        {expense.group_id ? "Back to the group" : "Back"}
      </Link>

      <div className="expense-detail">
        <section className="card expense-detail__summary" aria-labelledby="expense-total-title">
          <div className="expense-detail__head">
            <div>
              <p className="expense-detail__label" id="expense-total-title">
                Total
              </p>
              <Money minor={expense.cost_minor} size="lg" />
            </div>
            <span className="expense-detail__pill">{methodLabels[expense.split_method]}</span>
          </div>
          <p className="expense-detail__paid">
            Paid by <strong>{payerNames.length > 0 ? payerNames.join(", ") : "nobody"}</strong>
            {expense.category ? (
              <>
                <span aria-hidden="true"> · </span>
                {expense.category.name}
              </>
            ) : null}
          </p>
          {expense.details ? <p className="expense-detail__notes">{expense.details}</p> : null}
          <p className="expense-detail__meta">
            Added by {expense.created_by.display_name} on{" "}
            {formatManilaDate(expense.created_at, {
              month: "short",
              day: "numeric",
              year: "numeric"
            })}
            {expense.updated_by.id !== expense.created_by.id
              ? ` · last edited by ${expense.updated_by.display_name}`
              : ""}
          </p>
        </section>

        <SectionCard title="Who owes what" meta={methodLabels[expense.split_method]}>
          <div className="detail-table" role="table" aria-label="Participant shares">
            <div className="detail-table__head" role="row">
              <span role="columnheader">Person</span>
              <span role="columnheader">Paid</span>
              <span role="columnheader">Share</span>
              <span role="columnheader">Net</span>
            </div>
            {data.participants.map((person) => {
              const net = person.paid_share_minor - person.owed_share_minor;
              return (
                <div className="detail-table__row" role="row" key={person.user_id}>
                  <span className="detail-table__person" role="cell">
                    <PersonAvatar
                      name={person.display_name}
                      palette={
                        palettes.get(person.user_id) ??
                        fallbackPersonPalette(person.user_id, person.display_name, viewerId)
                      }
                      size="sm"
                    />
                    {person.display_name}
                    {person.user_id === viewerId ? " (you)" : ""}
                  </span>
                  <span role="cell" data-label="Paid">
                    <Money minor={person.paid_share_minor} size="sm" tone="zero" />
                  </span>
                  <span role="cell" data-label="Share">
                    <Money minor={person.owed_share_minor} size="sm" />
                  </span>
                  <span role="cell" data-label="Net">
                    <span className="detail-table__net">
                      {net > 0 ? "gets back " : net < 0 ? "owes " : "settled "}
                      <Money
                        minor={Math.abs(net)}
                        size="sm"
                        tone={net > 0 ? "positive" : "default"}
                      />
                    </span>
                  </span>
                </div>
              );
            })}
          </div>
        </SectionCard>

        <SectionCard
          title="Who pays whom"
          meta={
            data.repayments.length === 0
              ? "All square"
              : `${data.repayments.length} transfer${data.repayments.length === 1 ? "" : "s"}`
          }
        >
          {data.repayments.length === 0 ? (
            <p className="history-empty">This expense is already balanced.</p>
          ) : (
            <div className="detail-repayments">
              {data.repayments.map((repayment) => {
                const debtor = data.participants.find(
                  (person) => person.user_id === repayment.from_user_id
                );
                const creditor = data.participants.find(
                  (person) => person.user_id === repayment.to_user_id
                );
                if (!debtor || !creditor) return null;
                return (
                  <SplitLine
                    key={`${repayment.from_user_id}:${repayment.to_user_id}`}
                    debtor={{
                      name: debtor.display_name,
                      label: debtor.user_id === viewerId ? "You" : debtor.display_name,
                      palette:
                        palettes.get(debtor.user_id) ??
                        fallbackPersonPalette(debtor.user_id, debtor.display_name, viewerId)
                    }}
                    creditor={{
                      name: creditor.display_name,
                      label: creditor.user_id === viewerId ? "You" : creditor.display_name,
                      palette:
                        palettes.get(creditor.user_id) ??
                        fallbackPersonPalette(creditor.user_id, creditor.display_name, viewerId)
                    }}
                    amountMinor={repayment.amount_minor}
                    label="pays"
                  />
                );
              })}
            </div>
          )}
        </SectionCard>

        <SectionCard
          title="History"
          meta={`${data.history.length} event${data.history.length === 1 ? "" : "s"}`}
        >
          {data.history.length === 0 ? (
            <p className="history-empty">No history yet.</p>
          ) : (
            <ul className="detail-history" aria-label="Expense history">
              {data.history.map((entry) => {
                const startsWithActor = entry.summary.startsWith(`${entry.actor.display_name} `);
                const summary = startsWithActor
                  ? entry.summary
                  : `${entry.actor.display_name} ${
                      entry.summary.charAt(0).toLowerCase() + entry.summary.slice(1)
                    }`;
                return (
                  <li className="detail-history__row" key={entry.id}>
                    <span className="detail-history__summary">{summary}</span>
                    <time className="detail-history__time" dateTime={entry.created_at}>
                      {formatManilaDateTime(entry.created_at)}
                    </time>
                  </li>
                );
              })}
            </ul>
          )}
        </SectionCard>

        <SectionCard
          title="Comments"
          meta={
            data.comments.length === 0
              ? "None yet"
              : `${data.comments.length} ${data.comments.length === 1 ? "comment" : "comments"}`
          }
        >
          <CommentThread expenseId={expense.id} comments={data.comments} viewerId={viewerId} />
        </SectionCard>

        {canEdit ? (
          <section className="card expense-detail__danger">
            <div>
              <h2 className="settings__title">Delete this expense</h2>
              <p className="settings__description">
                The expense disappears from balances and stays in the activity history.
              </p>
            </div>
            <Button variant="danger" onClick={() => setConfirmDelete(true)}>
              Delete expense
            </Button>
          </section>
        ) : null}
      </div>

      <ConfirmDialog
        open={confirmDelete}
        onOpenChange={setConfirmDelete}
        title="Delete this expense?"
        description={`“${expense.description}” and the shares for ${formatMemberCount(data.participants.length)} will be removed from the balances.`}
        confirmLabel="Delete expense"
        onConfirm={() => mutation.mutate()}
        isPending={mutation.isPending}
        tone="danger"
      />
    </>
  );
}
