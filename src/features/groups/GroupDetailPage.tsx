import { useEffect, useState, type CSSProperties } from "react";
import { createPortal } from "react-dom";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Link, useParams } from "react-router-dom";
import { errorMessage } from "../../lib/errors";
import { formatMemberCount, formatMoney } from "../../lib/format";
import { useDocumentTitle } from "../../lib/useDocumentTitle";
import { buildPersonPalettes, fallbackPersonPalette, initials } from "../../ui/people";
import { PageHeader } from "../../ui/layout/PageHeader";
import { SectionCard } from "../../ui/layout/SectionCard";
import { Button } from "../../ui/primitives/Button";
import { ConfirmDialog } from "../../ui/primitives/ConfirmDialog";
import { ErrorState } from "../../ui/primitives/Feedback";
import { Icon } from "../../ui/primitives/Icon";
import { Money } from "../../ui/primitives/Money";
import { PersonAvatar } from "../../ui/primitives/PersonAvatar";
import { useToast } from "../../ui/primitives/toastContext";
import { ActivityItem } from "../activity/ActivityItem";
import { SplitLine } from "../balances/SplitLine";
import { useDashboard } from "../dashboard/useDashboard";
import { deleteExpenses } from "../expenses/api";
import { ExpenseRow } from "../expenses/ExpenseRow";
import { SettlementHistory } from "../settlements/SettlementHistory";
import { SettleSheet, type SimplifiedHint } from "../settlements/SettleSheet";
import type { SettleContext } from "../settlements/types";
import { AddMemberSheet } from "./AddMemberSheet";
import { removeGroupMember } from "./api";
import { groupTypeLabel, groupTypePalette } from "./groupStyle";
import { GroupSettingsSheet } from "./GroupSettingsSheet";
import { InviteLinkSheet } from "./InviteLinkSheet";
import { settleableViewerDebts } from "./settle";
import type { GroupMember } from "./types";
import { useGroup } from "./useGroup";

export function GroupDetailPage() {
  const { groupId } = useParams();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { data: dashboard } = useDashboard();
  const { data, isPending, isError, error, refetch } = useGroup(groupId ?? null);
  const [showSimplified, setShowSimplified] = useState(true);
  const [mobileSection, setMobileSection] = useState<"balances" | "expenses" | "activity">(
    "balances"
  );
  const [settleContext, setSettleContext] = useState<SettleContext | null>(null);
  const [settleChoices, setSettleChoices] = useState<SettleContext[] | null>(null);
  const [settleHint, setSettleHint] = useState<SimplifiedHint | null>(null);
  const [settleOpen, setSettleOpen] = useState(false);
  const [addMemberOpen, setAddMemberOpen] = useState(false);
  const [inviteOpen, setInviteOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [removeTarget, setRemoveTarget] = useState<GroupMember | null>(null);
  const [selectingExpenses, setSelectingExpenses] = useState(false);
  const [selectedExpenseIds, setSelectedExpenseIds] = useState<Set<string>>(new Set());
  const [bulkDeleteOpen, setBulkDeleteOpen] = useState(false);
  useDocumentTitle(data ? `${data.group.name} · BayadPo` : "Group · BayadPo");

  const dataGroupId = data?.group.id;
  const dataSimplify = data?.group.simplify_by_default;

  useEffect(() => {
    if (!dataGroupId) return;
    setShowSimplified(dataSimplify ?? true);
  }, [dataGroupId, dataSimplify]);

  useEffect(() => {
    setMobileSection("balances");
    setSelectingExpenses(false);
    setSelectedExpenseIds(new Set());
    setBulkDeleteOpen(false);
  }, [groupId]);

  const removeMutation = useMutation({
    mutationFn: (userId: string) => removeGroupMember(groupId as string, userId),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["dashboard"] }),
        queryClient.invalidateQueries({ queryKey: ["group", groupId] })
      ]);
      setRemoveTarget(null);
      toast("Member removed.");
    },
    onError: (mutationError) => {
      setRemoveTarget(null);
      toast(errorMessage(mutationError));
    }
  });

  const bulkDeleteMutation = useMutation({
    mutationFn: (expenseIds: string[]) => deleteExpenses(expenseIds),
    onSuccess: async (count) => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["dashboard"] }),
        queryClient.invalidateQueries({ queryKey: ["group", groupId] }),
        queryClient.invalidateQueries({ queryKey: ["friend"] }),
        queryClient.invalidateQueries({ queryKey: ["activity"] }),
        queryClient.invalidateQueries({ queryKey: ["expenses"] })
      ]);
      setBulkDeleteOpen(false);
      setSelectingExpenses(false);
      setSelectedExpenseIds(new Set());
      toast(`${count} ${count === 1 ? "expense" : "expenses"} deleted. Balances recalculated.`);
    },
    onError: (mutationError) => toast(errorMessage(mutationError))
  });

  if (isPending || !dashboard) {
    return (
      <>
        <PageHeader title="Group" subtitle="Loading the shared tab…" />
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
        <PageHeader title="Group" subtitle="We couldn't load this group." />
        <section className="card">
          <ErrorState
            title="This group didn't load."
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

  const viewer = { id: dashboard.profile.id, display_name: dashboard.profile.display_name };
  const group = data.group;
  const archived = group.archived_at !== null;
  const isOwner = group.created_by === viewer.id;
  const groupPalette = groupTypePalette[group.group_type];
  const memberMap = new Map(data.members.map((member) => [member.user_id, member]));
  const palettes = buildPersonPalettes(
    [
      viewer,
      ...data.members.map((member) => ({
        id: member.user_id,
        display_name: member.display_name
      })),
      ...data.activity.map((activity) => activity.actor)
    ],
    viewer.id
  );

  const debts = showSimplified ? data.simplified_debts : data.original_debts;
  const settleDebts = data.original_debts;
  const viewerDebts = settleDebts.filter(
    (debt) => debt.from_user_id === viewer.id || debt.to_user_id === viewer.id
  );
  const settleableDebts = settleableViewerDebts(
    viewerDebts,
    viewer.id,
    (userId) => memberMap.get(userId)?.active === true
  );

  function contextFor(debt: {
    from_user_id: string;
    to_user_id: string;
    amount_minor: number;
  }): SettleContext {
    return {
      kind: "group",
      group_id: group.id,
      group_name: group.name,
      from_user_id: debt.from_user_id,
      to_user_id: debt.to_user_id,
      amount_minor: debt.amount_minor
    };
  }

  function personFor(userId: string) {
    const member = memberMap.get(userId);
    const name = member?.display_name ?? "Someone";
    return {
      name,
      label: userId === viewer.id ? "You" : name,
      palette: palettes.get(userId) ?? fallbackPersonPalette(userId, name, viewer.id)
    };
  }

  function openSettle(debt: { from_user_id: string; to_user_id: string; amount_minor: number }) {
    setSettleContext(contextFor(debt));
    setSettleChoices(null);
    setSettleHint(null);
    setSettleOpen(true);
  }

  function openSettleChooser(hint: SimplifiedHint | null = null) {
    setSettleContext(null);
    setSettleHint(hint);
    setSettleChoices(
      settleableDebts.map(contextFor).sort((a, b) => b.amount_minor - a.amount_minor)
    );
    setSettleOpen(true);
  }

  function openSettlePair(
    debt: { from_user_id: string; to_user_id: string; amount_minor: number },
    hint: SimplifiedHint
  ) {
    setSettleContext(contextFor(debt));
    setSettleChoices(null);
    setSettleHint(hint);
    setSettleOpen(true);
  }

  function startExpenseSelection(expenseId?: string) {
    setSelectingExpenses(true);
    setSelectedExpenseIds(expenseId ? new Set([expenseId]) : new Set());
  }

  function cancelExpenseSelection() {
    setSelectingExpenses(false);
    setSelectedExpenseIds(new Set());
    setBulkDeleteOpen(false);
  }

  function toggleExpenseSelection(expenseId: string) {
    setSelectedExpenseIds((current) => {
      const next = new Set(current);
      if (next.has(expenseId)) next.delete(expenseId);
      else next.add(expenseId);
      return next;
    });
  }

  const selectedCount = selectedExpenseIds.size;
  const selectedExpenseLabel = `${selectedCount} ${selectedCount === 1 ? "expense" : "expenses"}`;

  const myOwing = settleableDebts
    .filter((debt) => debt.from_user_id === viewer.id)
    .reduce((sum, debt) => sum + debt.amount_minor, 0);
  const myOwed = settleableDebts
    .filter((debt) => debt.to_user_id === viewer.id)
    .reduce((sum, debt) => sum + debt.amount_minor, 0);
  const myNet = myOwed - myOwing;
  const netHeading = myNet > 0 ? "You're owed" : myNet < 0 ? "You owe" : "All square";
  const primaryMinor = myNet < 0 ? myOwing : myNet > 0 ? myOwed : 0;
  const counter =
    myNet < 0 && myOwed > 0 ? (
      <>
        You're also owed <Money minor={myOwed} size="sm" tone="positive" />
      </>
    ) : myNet > 0 && myOwing > 0 ? (
      <>
        You also owe <Money minor={myOwing} size="sm" />
      </>
    ) : myNet === 0 && (myOwing > 0 || myOwed > 0) ? (
      "The amounts you owe and you're owed even out."
    ) : null;

  return (
    <>
      <PageHeader
        title={group.name}
        subtitle={`${groupTypeLabel[group.group_type]} · ${formatMemberCount(group.member_count)}`}
        actions={
          archived ? undefined : (
            <Button asChild>
              <Link to={`/add?groupId=${group.id}`}>Add expense</Link>
            </Button>
          )
        }
      />

      <Link className="back-link" to="/">
        <Icon name="arrow-left" size={16} />
        Back to Home
      </Link>

      {archived ? (
        <p className="page-note">
          This group is archived. Its history stays readable, and open balances can still be
          settled.
        </p>
      ) : null}

      <div className="group-mobile-tabs" role="group" aria-label="Group sections">
        {(
          [
            ["balances", "Balances"],
            ["expenses", "Expenses"],
            ["activity", "Activity"]
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            className={["group-mobile-tab", mobileSection === key ? "group-mobile-tab--active" : ""]
              .filter(Boolean)
              .join(" ")}
            aria-pressed={mobileSection === key}
            onClick={() => setMobileSection(key)}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="group-detail">
        <div className="group-mobile-panel" data-active={mobileSection === "balances"}>
          <section className="card group-hero" aria-labelledby="group-balance-title">
            <div className="group-hero__identity">
              <span
                className="group-hero__tile tile"
                style={
                  {
                    "--tile-bg": groupPalette.bg,
                    "--tile-ink": groupPalette.ink,
                    "--tile-line": groupPalette.line
                  } as CSSProperties
                }
                aria-hidden="true"
              >
                {initials(group.name)}
              </span>
              <div>
                <p className="group-hero__label" id="group-balance-title">
                  {netHeading}
                </p>
                <Money
                  className="group-hero__amount"
                  minor={primaryMinor}
                  size="lg"
                  tone={myNet > 0 ? "positive" : myNet < 0 ? "default" : "zero"}
                />
                {counter ? <p className="group-hero__counter">{counter}</p> : null}
                <p className="group-hero__meta">
                  {group.member_count} active ·{" "}
                  {showSimplified ? "Suggested plan" : "Original debts"}
                </p>
              </div>
            </div>

            <div className="group-hero__actions">
              {debts.length > 0 ? (
                <div className="view-switch" role="group" aria-label="Debt view">
                  <button
                    type="button"
                    className={
                      showSimplified
                        ? "view-switch__button view-switch__button--active"
                        : "view-switch__button"
                    }
                    aria-pressed={showSimplified}
                    onClick={() => setShowSimplified(true)}
                  >
                    Simplified
                  </button>
                  <button
                    type="button"
                    className={
                      !showSimplified
                        ? "view-switch__button view-switch__button--active"
                        : "view-switch__button"
                    }
                    aria-pressed={!showSimplified}
                    onClick={() => setShowSimplified(false)}
                  >
                    Original
                  </button>
                </div>
              ) : null}
              {settleableDebts.length > 0 ? (
                <Button variant="secondary" onClick={() => openSettleChooser()}>
                  Choose a payment
                </Button>
              ) : null}
              <div className="group-hero__buttons">
                {isOwner ? (
                  <Button variant="quiet" size="sm" onClick={() => setSettingsOpen(true)}>
                    <Icon name="settings" size={16} />
                    Group settings
                  </Button>
                ) : null}
              </div>
            </div>
          </section>

          <SectionCard
            title={showSimplified ? "Who pays whom" : "Original debts"}
            meta={debts.length === 0 ? "All square" : `${debts.length} open`}
            className="group-debts"
          >
            <p className="card__note">
              {debts.length === 0
                ? null
                : showSimplified
                  ? "Suggested plan: fewest transfers. Each row is the net; the Record button on your row names the actual pair balance."
                  : "Original view shows every pairwise balance. Record payments from here."}
            </p>
            {debts.length === 0 ? (
              <p className="history-empty">Every balance in this group is settled.</p>
            ) : (
              <div className="debt-list">
                {debts.map((debt) => {
                  const involved = debt.from_user_id === viewer.id || debt.to_user_id === viewer.id;
                  const otherId =
                    debt.from_user_id === viewer.id ? debt.to_user_id : debt.from_user_id;
                  const canSettle = involved && memberMap.get(otherId)?.active === true;
                  const pairDebt = settleableDebts.find(
                    (candidate) =>
                      (candidate.from_user_id === viewer.id
                        ? candidate.to_user_id
                        : candidate.from_user_id) === otherId
                  );
                  const hint: SimplifiedHint = {
                    otherId,
                    otherName: personFor(otherId).name,
                    amountMinor: debt.amount_minor,
                    viewerPays: debt.from_user_id === viewer.id
                  };
                  return (
                    <div className="debt-row" key={`${debt.from_user_id}:${debt.to_user_id}`}>
                      <SplitLine
                        debtor={personFor(debt.from_user_id)}
                        creditor={personFor(debt.to_user_id)}
                        amountMinor={debt.amount_minor}
                        label={
                          showSimplified
                            ? debt.from_user_id === viewer.id
                              ? "net you pay"
                              : debt.to_user_id === viewer.id
                                ? "net pays you"
                                : "net pays"
                            : debt.from_user_id === viewer.id
                              ? "you pay"
                              : debt.to_user_id === viewer.id
                                ? "pays you"
                                : "pays"
                        }
                      />
                      {canSettle ? (
                        <div className="debt-row__action">
                          {showSimplified ? (
                            pairDebt ? (
                              <Button
                                variant="secondary"
                                size="sm"
                                onClick={() => openSettlePair(pairDebt, hint)}
                              >
                                Record {formatMoney(pairDebt.amount_minor)} pair balance
                              </Button>
                            ) : (
                              <Button
                                variant="secondary"
                                size="sm"
                                onClick={() => openSettleChooser(hint)}
                              >
                                Record this payment
                              </Button>
                            )
                          ) : (
                            <Button variant="secondary" size="sm" onClick={() => openSettle(debt)}>
                              Record this payment
                            </Button>
                          )}
                        </div>
                      ) : null}
                    </div>
                  );
                })}
              </div>
            )}
          </SectionCard>

          <SectionCard
            title="Members"
            meta={`${group.member_count} active`}
            bodyClassName="card__body--flush"
            action={
              archived ? undefined : (
                <div className="card__action-group">
                  <Button variant="quiet" size="sm" onClick={() => setAddMemberOpen(true)}>
                    Add member
                  </Button>
                  <Button variant="quiet" size="sm" onClick={() => setInviteOpen(true)}>
                    Invite
                  </Button>
                </div>
              )
            }
          >
            <ul className="list" aria-label="Group members">
              {data.members.map((member) => {
                const palette =
                  palettes.get(member.user_id) ??
                  fallbackPersonPalette(member.user_id, member.display_name, viewer.id);
                const hasPairDebt = data.original_debts.some(
                  (debt) =>
                    debt.from_user_id === member.user_id || debt.to_user_id === member.user_id
                );
                const canRemove =
                  isOwner && member.active && member.user_id !== viewer.id && !hasPairDebt;
                return (
                  <li
                    className={["list-row", !member.active ? "list-row--muted" : ""]
                      .filter(Boolean)
                      .join(" ")}
                    key={member.user_id}
                  >
                    <PersonAvatar name={member.display_name} palette={palette} size="sm" />
                    <div className="list-row__copy">
                      <span className="list-row__title">
                        {member.display_name}
                        {member.user_id === viewer.id ? " (you)" : ""}
                      </span>
                      <span className="list-row__meta">
                        {member.active
                          ? member.net_minor > 0
                            ? "is owed in this group (net)"
                            : member.net_minor < 0
                              ? "owes in this group (net)"
                              : "settled"
                          : "left the group"}
                      </span>
                    </div>
                    <div className="list-row__value">
                      <Money
                        minor={Math.abs(member.net_minor)}
                        size="sm"
                        tone={
                          member.net_minor > 0
                            ? "positive"
                            : member.net_minor < 0
                              ? "default"
                              : "zero"
                        }
                      />
                      {isOwner && member.active && member.user_id !== viewer.id ? (
                        <Button
                          variant="quiet"
                          size="sm"
                          onClick={() => setRemoveTarget(member)}
                          disabled={!canRemove}
                          title={
                            canRemove
                              ? `Remove ${member.display_name}`
                              : "Settle this member's pairwise balances first"
                          }
                        >
                          Remove
                        </Button>
                      ) : null}
                    </div>
                  </li>
                );
              })}
            </ul>
          </SectionCard>
        </div>

        <div className="group-mobile-panel" data-active={mobileSection === "expenses"}>
          <SectionCard
            title="Expenses"
            meta={
              data.expenses.length === 0
                ? "None yet"
                : selectingExpenses
                  ? `${selectedExpenseIds.size} selected`
                  : `${data.expenses.length} recent`
            }
            action={
              data.expenses.length > 0 && !selectingExpenses && !archived ? (
                <Button variant="quiet" size="sm" onClick={() => startExpenseSelection()}>
                  Select
                </Button>
              ) : null
            }
            bodyClassName="card__body--flush"
          >
            {data.expenses.length === 0 ? (
              <p className="history-empty">No expenses yet. Add the first one.</p>
            ) : (
              <ul
                className={[
                  "list",
                  "expense-list",
                  selectingExpenses ? "expense-list--selecting" : ""
                ]
                  .filter(Boolean)
                  .join(" ")}
                aria-label="Group expenses"
              >
                {data.expenses.map((expense) => (
                  <ExpenseRow
                    key={expense.id}
                    expense={expense}
                    viewerId={viewer.id}
                    selectable={selectingExpenses}
                    selected={selectedExpenseIds.has(expense.id)}
                    onToggle={() => toggleExpenseSelection(expense.id)}
                    onLongPress={() => startExpenseSelection(expense.id)}
                  />
                ))}
              </ul>
            )}
          </SectionCard>
        </div>

        <div className="group-mobile-panel" data-active={mobileSection === "activity"}>
          <SectionCard
            title="Payment history"
            meta={`${data.settlements.length} recorded`}
            bodyClassName="card__body--flush"
          >
            <SettlementHistory
              settlements={data.settlements}
              viewerId={viewer.id}
              emptyCopy="No payments recorded in this group yet."
            />
          </SectionCard>

          <SectionCard
            title="Activity"
            meta={data.activity.length === 0 ? "Nothing yet" : `${data.activity.length} events`}
            bodyClassName="card__body--flush"
          >
            {data.activity.length === 0 ? (
              <p className="history-empty">Nothing has happened in this group yet.</p>
            ) : (
              <ul className="activity-list" aria-label="Group activity">
                {data.activity.map((activity) => (
                  <ActivityItem
                    key={activity.id}
                    activity={activity}
                    wide
                    palette={
                      palettes.get(activity.actor.id) ??
                      fallbackPersonPalette(
                        activity.actor.id,
                        activity.actor.display_name,
                        viewer.id
                      )
                    }
                  />
                ))}
              </ul>
            )}
          </SectionCard>
        </div>
      </div>

      <SettleSheet
        open={settleOpen}
        onOpenChange={(open) => {
          setSettleOpen(open);
          if (!open) {
            setSettleContext(null);
            setSettleChoices(null);
            setSettleHint(null);
          }
        }}
        viewer={dashboard.profile}
        friends={dashboard.settle_counterparties}
        presetContext={settleContext}
        scopedContexts={settleChoices}
        simplifiedHint={settleHint}
      />

      {addMemberOpen ? <AddMemberSheet open onOpenChange={setAddMemberOpen} data={data} /> : null}
      {inviteOpen ? <InviteLinkSheet open onOpenChange={setInviteOpen} data={data} /> : null}
      {settingsOpen ? (
        <GroupSettingsSheet open onOpenChange={setSettingsOpen} data={data} isOwner={isOwner} />
      ) : null}

      <ConfirmDialog
        open={Boolean(removeTarget)}
        onOpenChange={(open) => !open && setRemoveTarget(null)}
        title={`Remove ${removeTarget?.display_name ?? "this member"}?`}
        description="They leave the group and can't see new expenses. Their old shares stay in the record."
        confirmLabel="Remove member"
        onConfirm={() => removeTarget && removeMutation.mutate(removeTarget.user_id)}
        isPending={removeMutation.isPending}
        tone="danger"
      />

      {selectingExpenses
        ? createPortal(
            <div className="bulk-bar" role="region" aria-label="Expense selection actions">
              <span className="bulk-bar__count" aria-live="polite">
                {selectedExpenseLabel} selected
              </span>
              <div className="bulk-bar__actions">
                <Button variant="quiet" size="sm" onClick={cancelExpenseSelection}>
                  Cancel
                </Button>
                <Button
                  variant="danger"
                  size="sm"
                  disabled={selectedCount === 0}
                  onClick={() => setBulkDeleteOpen(true)}
                >
                  Delete {selectedCount}
                </Button>
              </div>
            </div>,
            document.body
          )
        : null}

      <ConfirmDialog
        open={bulkDeleteOpen}
        onOpenChange={setBulkDeleteOpen}
        title={`Delete ${selectedExpenseLabel}?`}
        description="The selected expenses leave the group and every balance is recalculated."
        confirmLabel={`Delete ${selectedExpenseLabel}`}
        onConfirm={() => bulkDeleteMutation.mutate([...selectedExpenseIds])}
        isPending={bulkDeleteMutation.isPending}
        tone="danger"
      />
    </>
  );
}
