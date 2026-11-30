import { useEffect, useMemo, useRef, useState, type CSSProperties, type FormEvent } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { splitEqual } from "../../domain/money/splitEqual";
import { errorMessage, normalizeError } from "../../lib/errors";
import { formatMemberCount, todayManilaISO } from "../../lib/format";
import { queryKeys } from "../../lib/queryKeys";
import { useDocumentTitle } from "../../lib/useDocumentTitle";
import { PageHeader } from "../../ui/layout/PageHeader";
import { buildPersonPalettes, initials, type TilePalette } from "../../ui/people";
import { Button } from "../../ui/primitives/Button";
import { Select } from "../../ui/primitives/Controls";
import { EmptyState, ErrorState } from "../../ui/primitives/Feedback";
import { Field, Input } from "../../ui/primitives/Field";
import { describedBy } from "../../ui/primitives/fieldIds";
import { Icon } from "../../ui/primitives/Icon";
import { Money } from "../../ui/primitives/Money";
import { MoneyInput } from "../../ui/primitives/MoneyInput";
import { PersonAvatar } from "../../ui/primitives/PersonAvatar";
import { useToast } from "../../ui/primitives/toastContext";
import { useOnlineStatus } from "../../ui/useOnlineStatus";
import { useDashboard } from "../dashboard/useDashboard";
import { createExpense } from "./api";
import type { CreateExpenseInput } from "./types";
import { groupTypeLabel, groupTypePalette } from "../groups/groupStyle";
import { useGroup } from "../groups/useGroup";

type FormErrors = {
  description?: string;
  cost?: string;
  date?: string;
  payer?: string;
  participants?: string;
  form?: string;
};

function groupTileStyle(palette: TilePalette) {
  return {
    "--tile-bg": palette.bg,
    "--tile-ink": palette.ink,
    "--tile-line": palette.line
  } as CSSProperties;
}

export function AddExpensePage() {
  useDocumentTitle("Add expense · BayadPo");
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const online = useOnlineStatus();
  const {
    data: dashboard,
    isPending: dashboardPending,
    error: dashboardError,
    refetch: refetchDashboard
  } = useDashboard();

  const [selectedGroupId, setSelectedGroupId] = useState<string | null>(null);
  const [description, setDescription] = useState("");
  const [costMinor, setCostMinor] = useState<number | null>(null);
  const [expenseDate, setExpenseDate] = useState(todayManilaISO());
  const [participantIds, setParticipantIds] = useState<string[]>([]);
  const [payerId, setPayerId] = useState("");
  const [errors, setErrors] = useState<FormErrors>({});
  const initializedGroup = useRef<string | null>(null);
  const descriptionRef = useRef<HTMLInputElement>(null);
  const payerRef = useRef<HTMLSelectElement>(null);
  const participantsRef = useRef<HTMLFieldSetElement>(null);
  const errorRef = useRef<HTMLDivElement>(null);

  const groupQuery = useGroup(selectedGroupId);
  const group = groupQuery.data;
  const viewer = dashboard?.profile;

  useEffect(() => {
    if (selectedGroupId || !dashboard) return;
    const queryId = searchParams.get("groupId");
    const valid = dashboard.groups.find((item) => item.id === queryId);
    setSelectedGroupId(valid?.id ?? dashboard.groups[0]?.id ?? null);
  }, [dashboard, searchParams, selectedGroupId]);

  const activeMembers = useMemo(
    () => group?.members.filter((member) => member.active) ?? [],
    [group]
  );

  useEffect(() => {
    if (!group || !viewer) return;
    if (initializedGroup.current === group.group.id) return;
    initializedGroup.current = group.group.id;
    const activeIds = group.members
      .filter((member) => member.active)
      .map((member) => member.user_id);
    setParticipantIds(activeIds);
    setPayerId(activeIds.includes(viewer.id) ? viewer.id : (activeIds[0] ?? ""));
    setErrors({});
  }, [group, viewer]);

  const palettes = useMemo(() => {
    if (!viewer) return new Map();
    return buildPersonPalettes(
      [
        viewer,
        ...activeMembers.map((member) => ({
          id: member.user_id,
          display_name: member.display_name
        }))
      ],
      viewer.id
    );
  }, [activeMembers, viewer]);

  const selectedMembers = activeMembers.filter((member) => participantIds.includes(member.user_id));
  const payer = selectedMembers.find((member) => member.user_id === payerId);
  const allocations = useMemo(
    () =>
      costMinor !== null && selectedMembers.length >= 2
        ? splitEqual(costMinor, participantIds)
        : [],
    [costMinor, participantIds, selectedMembers.length]
  );
  const allocationMap = useMemo(
    () => new Map(allocations.map((allocation) => [allocation.userId, allocation.amountMinor])),
    [allocations]
  );

  const mutation = useMutation({
    mutationFn: createExpense,
    onSuccess: async () => {
      if (selectedGroupId) {
        const keys = [
          queryKeys.dashboard,
          queryKeys.group(selectedGroupId),
          queryKeys.activity({ groupId: null }),
          queryKeys.activity({ groupId: selectedGroupId }),
          queryKeys.expenses({ groupId: selectedGroupId })
        ];
        await Promise.all(keys.map((key) => queryClient.invalidateQueries({ queryKey: key })));
      }
      toast("Expense added. Balances updated.");
      navigate("/", { replace: true });
    },
    onError: (error) => {
      setErrors({ form: errorMessage(error) });
      requestAnimationFrame(() => errorRef.current?.focus());
    }
  });

  function clearError(key: keyof FormErrors) {
    setErrors((current) => ({ ...current, [key]: undefined, form: undefined }));
  }

  function chooseGroup(groupId: string) {
    setSelectedGroupId(groupId);
    setSearchParams({ groupId }, { replace: true });
    initializedGroup.current = null;
  }

  function toggleParticipant(userId: string, checked: boolean) {
    const next = checked
      ? [...participantIds, userId]
      : participantIds.filter((id) => id !== userId);
    setParticipantIds(next);
    if (!next.includes(payerId)) setPayerId(next[0] ?? "");
    clearError("participants");
  }

  function validate(): FormErrors {
    const next: FormErrors = {};
    if (!description.trim()) next.description = "Give this expense a name.";
    else if (description.trim().length > 120) next.description = "Use 120 characters or fewer.";
    if (costMinor === null || costMinor <= 0) next.cost = "Enter a cost greater than zero.";
    if (!expenseDate) next.date = "Choose a date.";
    if (selectedMembers.length < 2) next.participants = "Choose at least two people.";
    if (!payerId || !selectedMembers.some((member) => member.user_id === payerId)) {
      next.payer = "Choose who paid.";
    }
    return next;
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const nextErrors = validate();
    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      if (nextErrors.description) descriptionRef.current?.focus();
      else if (nextErrors.cost) document.getElementById("expense-cost")?.focus();
      else if (nextErrors.date) document.getElementById("expense-date")?.focus();
      else if (nextErrors.participants) participantsRef.current?.focus();
      else if (nextErrors.payer) payerRef.current?.focus();
      return;
    }

    if (!online) {
      setErrors({ form: "You're offline. Reconnect to add this expense." });
      return;
    }

    if (!selectedGroupId || costMinor === null) return;

    const payload: CreateExpenseInput = {
      group_id: selectedGroupId,
      description: description.trim(),
      details: null,
      expense_date: expenseDate,
      cost_minor: costMinor,
      currency_code: "PHP",
      category_id: null,
      split_method: "equal",
      client_request_id: crypto.randomUUID(),
      participants: selectedMembers.map((member) => ({
        user_id: member.user_id,
        paid_share_minor: member.user_id === payerId ? costMinor : 0
      }))
    };

    mutation.mutate(payload);
  }

  const cancelAction = (
    <Button variant="quiet" asChild>
      <Link to="/">Cancel</Link>
    </Button>
  );

  if (dashboardPending) {
    return (
      <>
        <PageHeader title="Add expense" subtitle="Loading your groups…" actions={cancelAction} />
        <div className="expense-layout" aria-busy="true">
          <span className="visually-hidden" role="status">
            Loading the expense form.
          </span>
          <section className="card expense-form" aria-hidden="true">
            <div className="skeleton skeleton--title" />
            <div className="skeleton skeleton--row" style={{ marginTop: 20 }} />
            <div className="skeleton skeleton--row" style={{ marginTop: 12 }} />
            <div className="skeleton skeleton--row" style={{ marginTop: 12 }} />
          </section>
          <section className="card expense-preview" aria-hidden="true">
            <div className="skeleton skeleton--title" />
            <div className="skeleton skeleton--row" style={{ marginTop: 20 }} />
            <div className="skeleton skeleton--row" style={{ marginTop: 12 }} />
          </section>
        </div>
      </>
    );
  }

  if (!dashboard) {
    return (
      <>
        <PageHeader
          title="Add expense"
          subtitle="We couldn't load your groups."
          actions={cancelAction}
        />
        <section className="card">
          <ErrorState
            title="The form didn't load."
            description={
              dashboardError && normalizeError(dashboardError).code === "offline"
                ? "You're offline. Reconnect, then try again."
                : "The server didn't answer. Your data is safe; try again."
            }
            onRetry={() => void refetchDashboard()}
          />
        </section>
      </>
    );
  }

  if (dashboard.groups.length === 0) {
    return (
      <>
        <PageHeader
          title="Add expense"
          subtitle="Expenses live inside a group."
          actions={cancelAction}
        />
        <section className="card">
          <EmptyState
            title="No groups yet."
            description="Create a group for the people you split with, then add the first expense."
            action={
              <Button asChild>
                <Link to="/">Back to my tab</Link>
              </Button>
            }
          />
        </section>
      </>
    );
  }

  if (groupQuery.isPending || !selectedGroupId) {
    return (
      <>
        <PageHeader title="Add expense" subtitle="Loading the group…" actions={cancelAction} />
        <div className="expense-layout" aria-busy="true">
          <span className="visually-hidden" role="status">
            Loading the group.
          </span>
          <section className="card expense-form" aria-hidden="true">
            <div className="skeleton skeleton--title" />
            <div className="skeleton skeleton--row" style={{ marginTop: 20 }} />
            <div className="skeleton skeleton--row" style={{ marginTop: 12 }} />
            <div className="skeleton skeleton--row" style={{ marginTop: 12 }} />
          </section>
          <section className="card expense-preview" aria-hidden="true">
            <div className="skeleton skeleton--title" />
            <div className="skeleton skeleton--row" style={{ marginTop: 20 }} />
            <div className="skeleton skeleton--row" style={{ marginTop: 12 }} />
          </section>
        </div>
      </>
    );
  }

  if (groupQuery.isError || !group) {
    return (
      <>
        <PageHeader
          title="Add expense"
          subtitle="We couldn't load that group."
          actions={cancelAction}
        />
        <section className="card">
          <ErrorState
            title="The group didn't load."
            description="Try again. If it keeps failing, go back to your tab and reopen the group."
            onRetry={() => void groupQuery.refetch()}
          />
        </section>
      </>
    );
  }

  const groupPalette = groupTypePalette[group.group.group_type];
  const viewerName = viewer?.display_name ?? "You";
  const selectedCount = selectedMembers.length;
  const hasSplit = costMinor !== null && costMinor > 0 && selectedCount >= 2;

  const previewContent = (
    <>
      <p className="expense-preview__paid">
        Paid by <strong>{payer?.display_name ?? "Choose who paid"}</strong>
      </p>

      {selectedCount >= 2 ? (
        <ul className="preview-list" aria-label="Each person's share">
          {selectedMembers.map((member) => {
            const palette = palettes.get(member.user_id);
            return (
              <li className="preview-row" key={member.user_id}>
                {palette ? (
                  <PersonAvatar name={member.display_name} palette={palette} size="sm" />
                ) : null}
                <span className="preview-row__name">
                  {member.display_name}
                  {member.user_id === viewer?.id ? " (you)" : ""}
                </span>
                {hasSplit ? (
                  <Money minor={allocationMap.get(member.user_id) ?? 0} size="sm" />
                ) : (
                  <span className="preview-row__dash" aria-label="No share yet">
                    —
                  </span>
                )}
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="expense-preview__empty">Choose at least two people to see each share.</p>
      )}

      <div className="expense-preview__total">
        <span>Total</span>
        <Money minor={costMinor ?? 0} size="md" tone={costMinor ? "default" : "zero"} />
      </div>
      <p className="expense-preview__note">
        Equal split. The server confirms the amounts and assigns any final centavo.
      </p>
      <p className="expense-preview__viewer">Signed in as {viewerName}.</p>
    </>
  );

  return (
    <>
      <PageHeader
        title="Add expense"
        subtitle="Record what you paid. BayadPo does the split."
        actions={cancelAction}
      />

      <div className="expense-layout">
        <form
          className="card expense-form"
          aria-label="Add an expense"
          onSubmit={handleSubmit}
          noValidate
        >
          {errors.form ? (
            <div className="form-error" role="alert" tabIndex={-1} ref={errorRef}>
              <Icon name="alert" size={17} />
              <span>{errors.form}</span>
            </div>
          ) : null}

          <div className="expense-context">
            <span
              className="expense-context__tile tile"
              style={groupTileStyle(groupPalette)}
              aria-hidden="true"
            >
              {initials(group.group.name)}
            </span>
            <div className="expense-context__copy">
              <p className="expense-context__name">{group.group.name}</p>
              <p className="expense-context__meta">
                {groupTypeLabel[group.group.group_type]} ·{" "}
                {formatMemberCount(group.group.member_count)}
              </p>
            </div>
            {dashboard.groups.length > 1 ? (
              <div className="expense-context__select">
                <Field label="Group" htmlFor="expense-group">
                  <Select
                    id="expense-group"
                    value={selectedGroupId}
                    onChange={(event) => chooseGroup(event.target.value)}
                  >
                    {dashboard.groups.map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.name}
                      </option>
                    ))}
                  </Select>
                </Field>
              </div>
            ) : null}
          </div>

          <div className="expense-form__section">
            <h2 className="expense-form__title">Expense</h2>
            <div className="expense-form__fields">
              <Field
                label="Description"
                htmlFor="expense-description"
                hint="Up to 120 characters."
                error={errors.description}
              >
                <Input
                  ref={descriptionRef}
                  id="expense-description"
                  name="description"
                  placeholder="Dinner at 50s"
                  maxLength={120}
                  value={description}
                  onChange={(event) => {
                    setDescription(event.target.value);
                    clearError("description");
                  }}
                  aria-invalid={errors.description ? true : undefined}
                  aria-describedby={describedBy("expense-description", {
                    hint: true,
                    error: Boolean(errors.description)
                  })}
                />
              </Field>

              <div className="expense-form__row">
                <Field label="Cost" htmlFor="expense-cost" error={errors.cost}>
                  <MoneyInput
                    id="expense-cost"
                    name="cost"
                    valueMinor={costMinor}
                    onValueChange={(value) => {
                      setCostMinor(value);
                      clearError("cost");
                    }}
                    placeholder="0.00"
                    aria-invalid={errors.cost ? true : undefined}
                    aria-describedby={describedBy("expense-cost", {
                      error: Boolean(errors.cost)
                    })}
                  />
                </Field>
                <Field label="Date" htmlFor="expense-date" error={errors.date}>
                  <Input
                    id="expense-date"
                    name="date"
                    type="date"
                    value={expenseDate}
                    onChange={(event) => {
                      setExpenseDate(event.target.value);
                      clearError("date");
                    }}
                    aria-invalid={errors.date ? true : undefined}
                    aria-describedby={describedBy("expense-date", {
                      error: Boolean(errors.date)
                    })}
                  />
                </Field>
              </div>
            </div>
          </div>

          <div className="expense-form__section">
            <h2 className="expense-form__title">Paid by</h2>
            <Field
              label="Who paid?"
              htmlFor="expense-payer"
              hint="The payer is always included in the split."
              error={errors.payer}
            >
              <Select
                ref={payerRef}
                id="expense-payer"
                name="payer"
                value={payerId}
                onChange={(event) => {
                  setPayerId(event.target.value);
                  clearError("payer");
                }}
                disabled={selectedCount === 0}
                aria-invalid={errors.payer ? true : undefined}
                aria-describedby={describedBy("expense-payer", {
                  hint: true,
                  error: Boolean(errors.payer)
                })}
              >
                {selectedCount === 0 ? <option value="">Choose people first</option> : null}
                {selectedMembers.map((member) => (
                  <option key={member.user_id} value={member.user_id}>
                    {member.display_name}
                    {member.user_id === viewer?.id ? " (you)" : ""}
                  </option>
                ))}
              </Select>
            </Field>
          </div>

          <fieldset
            className="expense-form__section expense-participants"
            ref={participantsRef}
            tabIndex={-1}
            aria-describedby="expense-participants-hint"
          >
            <legend className="expense-form__title">Split between</legend>
            <p className="expense-form__hint" id="expense-participants-hint">
              Everyone selected shares equally. Choose at least two people.
            </p>
            <div className="participant-list">
              {activeMembers.map((member) => {
                const checked = participantIds.includes(member.user_id);
                const palette = palettes.get(member.user_id);
                return (
                  <label className="participant-row" key={member.user_id}>
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={(event) => toggleParticipant(member.user_id, event.target.checked)}
                    />
                    {palette ? (
                      <PersonAvatar name={member.display_name} palette={palette} size="sm" />
                    ) : null}
                    <span className="participant-row__name">
                      {member.display_name}
                      {member.user_id === viewer?.id ? (
                        <span className="participant-row__you"> (you)</span>
                      ) : null}
                    </span>
                  </label>
                );
              })}
            </div>
            {errors.participants ? (
              <p className="field__error" role="alert">
                {errors.participants}
              </p>
            ) : null}
          </fieldset>

          <div className="expense-preview-inline">
            <div className="expense-preview-inline__head">
              <h3 className="expense-preview-inline__title">Split preview</h3>
              <span className="card__meta">Equal</span>
            </div>
            {previewContent}
          </div>

          <div className="expense-form__actions">
            <Button
              type="submit"
              isLoading={mutation.isPending}
              loadingLabel="Adding expense…"
              disabled={!online}
            >
              Add expense
            </Button>
            <Button variant="secondary" asChild>
              <Link to="/">Cancel</Link>
            </Button>
          </div>
          {!online ? (
            <p className="expense-form__offline">You're offline. Reconnect to add this expense.</p>
          ) : null}
        </form>

        <aside
          className="card expense-preview expense-preview--aside"
          aria-labelledby="expense-preview-title"
        >
          <div className="card__header">
            <div className="card__heading">
              <h2 className="card__title" id="expense-preview-title">
                Split preview
              </h2>
              <span className="card__meta">Equal</span>
            </div>
          </div>
          <div className="card__body">{previewContent}</div>
        </aside>
      </div>
    </>
  );
}
