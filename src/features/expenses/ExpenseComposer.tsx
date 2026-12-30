import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type FormEvent
} from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { splitEqual } from "../../domain/money/splitEqual";
import { splitExact } from "../../domain/money/splitExact";
import { splitPercent } from "../../domain/money/splitPercent";
import { splitShares } from "../../domain/money/splitShares";
import type { Allocation } from "../../domain/money/types";
import { errorMessage, normalizeError } from "../../lib/errors";
import { formatManilaDate, formatMemberCount, formatMoney, todayManilaISO } from "../../lib/format";
import { queryKeys } from "../../lib/queryKeys";
import { useDocumentTitle } from "../../lib/useDocumentTitle";
import { PageHeader } from "../../ui/layout/PageHeader";
import {
  buildPersonPalettes,
  fallbackPersonPalette,
  initials,
  type TilePalette
} from "../../ui/people";
import { Button } from "../../ui/primitives/Button";
import { Select, Textarea } from "../../ui/primitives/Controls";
import { EmptyState, ErrorState } from "../../ui/primitives/Feedback";
import { Field, Input } from "../../ui/primitives/Field";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "../../ui/primitives/Tabs";
import { describedBy } from "../../ui/primitives/fieldIds";
import { Icon } from "../../ui/primitives/Icon";
import { Money } from "../../ui/primitives/Money";
import { MoneyInput } from "../../ui/primitives/MoneyInput";
import { PersonAvatar } from "../../ui/primitives/PersonAvatar";
import { useToast } from "../../ui/primitives/toastContext";
import { useOnlineStatus } from "../../ui/useOnlineStatus";
import { useDashboard } from "../dashboard/useDashboard";
import { groupTypeLabel, groupTypePalette } from "../groups/groupStyle";
import { useGroup } from "../groups/useGroup";
import type { DashboardFriend, DashboardGroup } from "../dashboard/types";
import { createExpense, updateExpense } from "./api";
import { StaleVersionDialog } from "./StaleVersionDialog";
import type { ExpenseDetailData, SplitMethod } from "./types";
import { useExpense, useExpenseCategories } from "./useExpense";

type Member = {
  user_id: string;
  display_name: string;
  active: boolean;
};

type ComposerErrors = {
  description?: string;
  cost?: string;
  date?: string;
  participants?: string;
  paid?: string;
  split?: string;
  form?: string;
};

type ExpenseComposerProps = {
  expenseId?: string;
};

const methodLabels: Record<SplitMethod, string> = {
  equal: "Equal",
  exact: "Exact amounts",
  percent: "Percentages",
  shares: "Shares"
};

const methodHints: Record<SplitMethod, string> = {
  equal: "Everyone selected owes the same amount.",
  exact: "Type each person's exact share. They must add up to the total.",
  percent: "Give each person a percentage. They must add up to 100%.",
  shares: "Use whole-number weights, like 2 shares for a couple."
};

const LAST_CONTEXT_KEY = "bayadpo:last-context";

function rememberedContext() {
  try {
    return localStorage.getItem(LAST_CONTEXT_KEY);
  } catch {
    return null;
  }
}

function rememberContext(value: string) {
  try {
    localStorage.setItem(LAST_CONTEXT_KEY, value);
  } catch {
    // Private mode can block storage; the in-memory choice still works.
  }
}

function groupTileStyle(palette: TilePalette) {
  return {
    "--tile-bg": palette.bg,
    "--tile-ink": palette.ink,
    "--tile-line": palette.line
  } as CSSProperties;
}

function sum(values: Iterable<number>) {
  let total = 0;
  for (const value of values) total += value;
  return total;
}

function parseShare(value: string | undefined) {
  if (value === undefined) return 1;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

export function ExpenseComposer({ expenseId }: ExpenseComposerProps) {
  const isEdit = Boolean(expenseId);
  useDocumentTitle(isEdit ? "Edit expense · BayadPo" : "Add expense · BayadPo");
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
  const { data: categories = [] } = useExpenseCategories();
  const expenseQuery = useExpense(expenseId ?? null);

  const [contextValue, setContextValue] = useState("");
  const [description, setDescription] = useState("");
  const [costMinor, setCostMinor] = useState<number | null>(null);
  const [expenseDate, setExpenseDate] = useState(todayManilaISO());
  const [categoryId, setCategoryId] = useState("");
  const [details, setDetails] = useState("");
  const [method, setMethod] = useState<SplitMethod>("equal");
  const [participantIds, setParticipantIds] = useState<string[]>([]);
  const [paidAmounts, setPaidAmounts] = useState<Record<string, number | null>>({});
  const [exactAmounts, setExactAmounts] = useState<Record<string, number | null>>({});
  const [percentText, setPercentText] = useState<Record<string, string>>({});
  const [sharesText, setSharesText] = useState<Record<string, string>>({});
  const [errors, setErrors] = useState<ComposerErrors>({});
  const [staleOpen, setStaleOpen] = useState(false);

  const initializedContext = useRef<string | null>(null);
  const hydratedExpense = useRef(false);
  const loadedVersion = useRef<number | null>(null);
  const requestId = useRef("");
  const descriptionRef = useRef<HTMLInputElement>(null);
  const participantsRef = useRef<HTMLFieldSetElement>(null);
  const payersRef = useRef<HTMLFieldSetElement>(null);
  const splitRef = useRef<HTMLDivElement>(null);
  const errorRef = useRef<HTMLDivElement>(null);

  const isGroupContext = contextValue.startsWith("group:");
  const selectedGroupId = isGroupContext ? contextValue.slice("group:".length) : null;
  const groupQuery = useGroup(selectedGroupId);
  const group = groupQuery.data;
  const viewer = dashboard?.profile;

  const friend = contextValue.startsWith("friend:")
    ? dashboard?.friends.find((item) => item.user_id === contextValue.slice("friend:".length))
    : undefined;

  useEffect(() => {
    if (isEdit) return;
    if (contextValue || !dashboard) return;

    const requestedGroup = searchParams.get("groupId");
    const requestedFriend = searchParams.get("friendId");

    if (requestedGroup && dashboard.groups.some((item) => item.id === requestedGroup)) {
      setContextValue(`group:${requestedGroup}`);
      return;
    }
    if (requestedFriend && dashboard.friends.some((item) => item.user_id === requestedFriend)) {
      setContextValue(`friend:${requestedFriend}`);
      return;
    }
    const remembered = rememberedContext();
    if (
      remembered?.startsWith("group:") &&
      dashboard.groups.some((item) => `group:${item.id}` === remembered)
    ) {
      setContextValue(remembered);
      return;
    }
    if (
      remembered?.startsWith("friend:") &&
      dashboard.friends.some((item) => `friend:${item.user_id}` === remembered)
    ) {
      setContextValue(remembered);
      return;
    }
    if (dashboard.groups[0]) {
      setContextValue(`group:${dashboard.groups[0].id}`);
    } else if (dashboard.friends[0]) {
      setContextValue(`friend:${dashboard.friends[0].user_id}`);
    }
  }, [contextValue, dashboard, isEdit, searchParams]);

  useEffect(() => {
    if (contextValue) rememberContext(contextValue);
  }, [contextValue]);

  const hydrateExpense = useCallback(
    (detail: ExpenseDetailData) => {
      if (!viewer) return;
      const expense = detail.expense;
      const participants = detail.participants;
      loadedVersion.current = expense.version;

      setContextValue(
        expense.group_id
          ? `group:${expense.group_id}`
          : `friend:${participants.find((person) => person.user_id !== viewer.id)?.user_id ?? ""}`
      );
      setDescription(expense.description);
      setCostMinor(expense.cost_minor);
      setExpenseDate(expense.expense_date);
      setCategoryId(expense.category ? String(expense.category.id) : "");
      setDetails(expense.details ?? "");
      setMethod(expense.split_method);
      setParticipantIds(participants.map((person) => person.user_id));
      setPaidAmounts(
        Object.fromEntries(participants.map((person) => [person.user_id, person.paid_share_minor]))
      );

      if (expense.split_method === "exact") {
        setExactAmounts(
          Object.fromEntries(
            participants.map((person) => [person.user_id, person.owed_share_minor])
          )
        );
      }
      if (expense.split_method === "percent") {
        setPercentText(
          Object.fromEntries(
            participants.map((person) => [
              person.user_id,
              person.split_value === null ? "" : (person.split_value / 100).toFixed(2)
            ])
          )
        );
      }
      if (expense.split_method === "shares") {
        setSharesText(
          Object.fromEntries(
            participants.map((person) => [
              person.user_id,
              person.split_value === null ? "1" : String(person.split_value)
            ])
          )
        );
      }
    },
    [viewer]
  );

  useEffect(() => {
    if (!isEdit || !expenseQuery.data || !viewer || hydratedExpense.current) return;
    hydratedExpense.current = true;
    hydrateExpense(expenseQuery.data);
  }, [expenseQuery.data, hydrateExpense, isEdit, viewer]);

  const contextMembers = useMemo<Member[]>(() => {
    if (isGroupContext) {
      if (!group) {
        if (isEdit && expenseQuery.data) {
          return expenseQuery.data.participants.map((person) => ({
            user_id: person.user_id,
            display_name: person.display_name,
            active: true
          }));
        }
        return [];
      }

      const members = group.members.map((member) => ({
        user_id: member.user_id,
        display_name: member.display_name,
        active: member.active
      }));

      if (isEdit && expenseQuery.data) {
        for (const person of expenseQuery.data.participants) {
          if (!members.some((member) => member.user_id === person.user_id)) {
            members.push({
              user_id: person.user_id,
              display_name: person.display_name,
              active: false
            });
          }
        }
      }

      return isEdit ? members : members.filter((member) => member.active);
    }

    if (friend && viewer) {
      const members: Member[] = [
        { user_id: viewer.id, display_name: viewer.display_name, active: true },
        { user_id: friend.user_id, display_name: friend.display_name, active: true }
      ];
      if (isEdit && expenseQuery.data) {
        for (const person of expenseQuery.data.participants) {
          if (!members.some((member) => member.user_id === person.user_id)) {
            members.push({
              user_id: person.user_id,
              display_name: person.display_name,
              active: true
            });
          }
        }
      }
      return members;
    }

    if (isEdit && expenseQuery.data) {
      return expenseQuery.data.participants.map((person) => ({
        user_id: person.user_id,
        display_name: person.display_name,
        active: true
      }));
    }

    return [];
  }, [expenseQuery.data, friend, group, isEdit, isGroupContext, viewer]);

  useEffect(() => {
    if (isEdit || !viewer || !contextValue || contextMembers.length === 0) return;
    if (initializedContext.current === contextValue) return;
    initializedContext.current = contextValue;
    setParticipantIds(contextMembers.map((member) => member.user_id));
    setPaidAmounts({});
    setExactAmounts({});
    setPercentText({});
    setSharesText({});
    setErrors({});
  }, [contextMembers, contextValue, isEdit, viewer]);

  const memberMap = useMemo(
    () => new Map(contextMembers.map((member) => [member.user_id, member])),
    [contextMembers]
  );

  const selectedMembers = participantIds
    .map((id) => memberMap.get(id))
    .filter((member): member is Member => Boolean(member));

  const palettes = useMemo(() => {
    if (!viewer) return new Map<string, TilePalette>();
    return buildPersonPalettes(
      [
        viewer,
        ...contextMembers.map((member) => ({
          id: member.user_id,
          display_name: member.display_name
        }))
      ],
      viewer.id
    );
  }, [contextMembers, viewer]);

  const equalAllocations = useMemo(
    () =>
      costMinor !== null && costMinor > 0 && participantIds.length >= 2
        ? splitEqual(costMinor, participantIds)
        : [],
    [costMinor, participantIds]
  );
  const equalMap = useMemo(
    () => new Map(equalAllocations.map((row) => [row.userId, row.amountMinor])),
    [equalAllocations]
  );

  const exactValues = useMemo(() => {
    const map = new Map<string, number>();
    for (const id of participantIds) {
      const explicit = exactAmounts[id];
      map.set(id, explicit === undefined ? (equalMap.get(id) ?? 0) : (explicit ?? 0));
    }
    return map;
  }, [equalMap, exactAmounts, participantIds]);
  const exactTotal = sum(exactValues.values());

  const percentValues = useMemo(() => {
    const map = new Map<string, number>();
    const count = participantIds.length;
    const base = count > 0 ? Math.floor(10000 / count) : 0;
    const remainder = count > 0 ? 10000 % count : 0;
    participantIds.forEach((id, index) => {
      const text = percentText[id];
      const basisPoints =
        text === undefined || text.trim() === ""
          ? base + (index < remainder ? 1 : 0)
          : Math.max(0, Math.min(10000, Math.round(Number(text) * 100)));
      map.set(id, Number.isFinite(basisPoints) ? basisPoints : 0);
    });
    return map;
  }, [participantIds, percentText]);
  const percentTotal = sum(percentValues.values());

  const shareValues = useMemo(() => {
    const map = new Map<string, number>();
    for (const id of participantIds) map.set(id, parseShare(sharesText[id]));
    return map;
  }, [participantIds, sharesText]);

  const { allocations, splitError } = useMemo(() => {
    let rows: Allocation[] = [];
    let error: string | null = null;

    if (costMinor !== null && costMinor > 0) {
      if (participantIds.length < 2) {
        error = "Choose at least two people to split with.";
      } else if (method === "equal") {
        rows = equalAllocations;
      } else if (method === "exact") {
        if (exactTotal !== costMinor) {
          const difference = costMinor - exactTotal;
          error =
            difference > 0
              ? `${formatMoney(difference)} is still unassigned.`
              : `Exact amounts are ${formatMoney(-difference)} over the total.`;
        } else {
          rows = splitExact(
            costMinor,
            participantIds.map((id) => ({ userId: id, amountMinor: exactValues.get(id) ?? 0 }))
          );
        }
      } else if (method === "percent") {
        if (percentTotal !== 10000) {
          error =
            percentTotal > 10000
              ? "Percentages are over 100%. Trim a little."
              : `${(Math.max(0, 10000 - percentTotal) / 100).toFixed(2)}% is still unassigned.`;
        } else {
          rows = splitPercent(
            costMinor,
            participantIds.map((id) => ({
              userId: id,
              basisPoints: percentValues.get(id) ?? 0
            }))
          );
        }
      } else if (
        [...shareValues.values()].some((value) => !Number.isInteger(value) || value <= 0)
      ) {
        error = "Every share must be a whole number, 1 or more.";
      } else {
        rows = splitShares(
          costMinor,
          participantIds.map((id) => ({ userId: id, weight: shareValues.get(id) ?? 1 }))
        );
      }
    }

    return { allocations: rows, splitError: error };
  }, [
    costMinor,
    equalAllocations,
    exactTotal,
    exactValues,
    method,
    participantIds,
    percentTotal,
    percentValues,
    shareValues
  ]);

  const allocationMap = useMemo(
    () => new Map(allocations.map((row) => [row.userId, row.amountMinor])),
    [allocations]
  );

  function paidFor(userId: string) {
    const explicit = paidAmounts[userId];
    if (explicit !== undefined) return explicit ?? 0;
    return userId === viewer?.id ? (costMinor ?? 0) : 0;
  }

  const paidTotal = selectedMembers.reduce((total, member) => total + paidFor(member.user_id), 0);
  const paidDifference = (costMinor ?? 0) - paidTotal;
  const paidValid = costMinor !== null && costMinor > 0 && paidDifference === 0;

  const mutation = useMutation({
    mutationFn: async (input: Parameters<typeof createExpense>[0]) => {
      if (isEdit && expenseId && expenseQuery.data) {
        // Send the version loaded into the form, not the polled one, so a
        // concurrent edit reaches the server's stale-version check.
        const version = loadedVersion.current ?? expenseQuery.data.expense.version;
        return updateExpense(expenseId, version, input);
      }
      return createExpense(input);
    },
    onSuccess: async () => {
      requestId.current = "";
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: queryKeys.dashboard }),
        queryClient.invalidateQueries({ queryKey: ["group"] }),
        queryClient.invalidateQueries({ queryKey: ["friend"] }),
        queryClient.invalidateQueries({ queryKey: ["activity"] }),
        queryClient.invalidateQueries({ queryKey: ["expenses"] }),
        queryClient.invalidateQueries({ queryKey: ["expense"] })
      ]);
      toast(
        isEdit ? "Expense updated. Balances recalculated." : "Expense added. Balances updated."
      );
      navigate(isEdit && expenseId ? `/expenses/${expenseId}` : "/", { replace: true });
    },
    onError: (error) => {
      if (isEdit && normalizeError(error).code === "stale_version") {
        setStaleOpen(true);
        return;
      }
      setErrors({ form: errorMessage(error) });
      requestAnimationFrame(() => errorRef.current?.focus());
    }
  });

  function clearError(key: keyof ComposerErrors) {
    setErrors((current) => ({ ...current, [key]: undefined, form: undefined }));
  }

  function chooseContext(next: string) {
    setContextValue(next);
    initializedContext.current = null;
    requestId.current = "";
    setParticipantIds([]);
    setPaidAmounts({});
    setExactAmounts({});
    setPercentText({});
    setSharesText({});
    setErrors({});
    if (next.startsWith("group:")) {
      setSearchParams({ groupId: next.slice("group:".length) }, { replace: true });
    } else if (next.startsWith("friend:")) {
      setSearchParams({ friendId: next.slice("friend:".length) }, { replace: true });
    }
  }

  function toggleParticipant(userId: string, checked: boolean) {
    const next = checked
      ? [...participantIds, userId]
      : participantIds.filter((id) => id !== userId);
    setParticipantIds(next);
    clearError("participants");
    clearError("paid");
    clearError("split");
  }

  function resetSplit() {
    if (method === "exact") setExactAmounts({});
    if (method === "percent") setPercentText({});
    if (method === "shares") setSharesText({});
    clearError("split");
  }

  function validate(): ComposerErrors {
    const next: ComposerErrors = {};
    if (!description.trim()) next.description = "Give this expense a name.";
    else if (description.trim().length > 120) next.description = "Use 120 characters or fewer.";
    if (costMinor === null || costMinor <= 0) next.cost = "Enter a cost greater than zero.";
    if (!expenseDate) next.date = "Choose a date.";
    if (selectedMembers.length < 2) next.participants = "Choose at least two people.";
    if (selectedMembers.length >= 2 && costMinor !== null && costMinor > 0 && !paidValid) {
      next.paid =
        paidDifference > 0
          ? `${formatMoney(paidDifference)} is still unassigned to a payer.`
          : `Paid amounts are ${formatMoney(-paidDifference)} over the total.`;
    }
    if (selectedMembers.length >= 2 && costMinor !== null && costMinor > 0 && splitError) {
      next.split = splitError;
    }
    if (details.trim().length > 1000) next.form = "Keep notes to 1,000 characters or fewer.";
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
      else if (nextErrors.paid) payersRef.current?.focus();
      else if (nextErrors.split) splitRef.current?.focus();
      return;
    }

    if (!online) {
      setErrors({ form: "You're offline. Reconnect to save this expense." });
      return;
    }

    if (costMinor === null) return;

    requestId.current ||= crypto.randomUUID();

    mutation.mutate({
      group_id: isGroupContext ? selectedGroupId : null,
      description: description.trim(),
      details: details.trim() || null,
      expense_date: expenseDate,
      cost_minor: costMinor,
      currency_code: "PHP",
      category_id: categoryId ? Number(categoryId) : null,
      split_method: method,
      client_request_id: requestId.current,
      participants: selectedMembers.map((member) => {
        const base = {
          user_id: member.user_id,
          paid_share_minor: paidFor(member.user_id)
        };
        if (method === "exact") {
          return { ...base, owed_share_minor: exactValues.get(member.user_id) ?? 0 };
        }
        if (method === "percent" || method === "shares") {
          return {
            ...base,
            split_value:
              method === "percent"
                ? (percentValues.get(member.user_id) ?? 0)
                : (shareValues.get(member.user_id) ?? 1)
          };
        }
        return base;
      })
    });
  }

  const cancelTo = isEdit && expenseId ? `/expenses/${expenseId}` : "/";
  const cancelAction = (
    <Button variant="quiet" asChild>
      <Link to={cancelTo}>Cancel</Link>
    </Button>
  );

  async function reloadLatest() {
    hydratedExpense.current = false;
    setStaleOpen(false);
    setErrors({});
    const result = await expenseQuery.refetch();
    if (result.isError) {
      setErrors({ form: errorMessage(result.error) });
      return;
    }
    if (result.data) {
      hydratedExpense.current = true;
      hydrateExpense(result.data);
    }
  }

  function loadingPage(label: string) {
    return (
      <>
        <PageHeader
          title={isEdit ? "Edit expense" : "Add expense"}
          subtitle={label}
          actions={cancelAction}
        />
        <div className="expense-layout" aria-busy="true">
          <span className="visually-hidden" role="status">
            {label}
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

  if (dashboardPending) return loadingPage("Loading your groups…");

  if (!dashboard) {
    return (
      <>
        <PageHeader
          title={isEdit ? "Edit expense" : "Add expense"}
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

  if (isEdit && expenseQuery.isPending) return loadingPage("Loading the expense…");
  if (isEdit && expenseQuery.isError) {
    return (
      <>
        <PageHeader
          title="Edit expense"
          subtitle="We couldn't load that expense."
          actions={cancelAction}
        />
        <section className="card">
          <ErrorState
            title="The expense didn't load."
            description={errorMessage(expenseQuery.error)}
            onRetry={() => void expenseQuery.refetch()}
          />
        </section>
      </>
    );
  }

  if (!isEdit && dashboard.groups.length === 0 && dashboard.friends.length === 0) {
    return (
      <>
        <PageHeader
          title="Add expense"
          subtitle="Expenses live in a group or with a friend."
          actions={cancelAction}
        />
        <section className="card">
          <EmptyState
            title="No groups or friends yet."
            description="Create a group or add a friend, then add the first expense."
            action={
              <Button asChild>
                <Link to="/friends">Open friends</Link>
              </Button>
            }
          />
        </section>
      </>
    );
  }

  if (!contextValue) return loadingPage("Choosing where this expense belongs…");

  if (isGroupContext && groupQuery.isPending) return loadingPage("Loading the group…");

  if (isGroupContext && groupQuery.isError) {
    return (
      <>
        <PageHeader
          title={isEdit ? "Edit expense" : "Add expense"}
          subtitle="We couldn't load that group."
          actions={cancelAction}
        />
        <section className="card">
          <ErrorState
            title="The group didn't load."
            description="Try again. If it keeps failing, go back to Home and reopen the group."
            onRetry={() => void groupQuery.refetch()}
          />
        </section>
      </>
    );
  }

  const groupPalette = group ? groupTypePalette[group.group.group_type] : null;
  const contextPalette = groupPalette
    ? groupPalette
    : friend
      ? (palettes.get(friend.user_id) ??
        fallbackPersonPalette(friend.user_id, friend.display_name, viewer?.id))
      : null;
  const contextName = group?.group.name ?? friend?.display_name ?? "Choose where to split";
  const contextMeta = group
    ? `${groupTypeLabel[group.group.group_type]} · ${formatMemberCount(group.group.member_count)}`
    : friend
      ? "Direct expense · just the two of you"
      : "No context selected";

  const previewContent = (
    <>
      <p className="expense-preview__paid">
        {selectedMembers.filter((member) => paidFor(member.user_id) > 0).length === 0 ? (
          "No payer assigned yet"
        ) : (
          <>
            Paid by{" "}
            <strong>
              {selectedMembers
                .filter((member) => paidFor(member.user_id) > 0)
                .map((member) => member.display_name)
                .join(", ")}
            </strong>
          </>
        )}
      </p>

      {selectedMembers.length >= 2 ? (
        <ul className="preview-list" aria-label="Each person's paid and owed amounts">
          {selectedMembers.map((member) => {
            const palette =
              palettes.get(member.user_id) ??
              fallbackPersonPalette(member.user_id, member.display_name, viewer?.id);
            const paid = paidFor(member.user_id);
            return (
              <li className="preview-row preview-row--stacked" key={member.user_id}>
                <PersonAvatar name={member.display_name} palette={palette} size="sm" />
                <div className="preview-row__copy">
                  <span className="preview-row__name">
                    {member.display_name}
                    {member.user_id === viewer?.id ? " (you)" : ""}
                  </span>
                  <span className="preview-row__sub">
                    {paid > 0 ? `paid ${formatMoney(paid)} · ` : ""}
                    share
                  </span>
                </div>
                {allocationMap.size > 0 ? (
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
      {splitError ? <p className="expense-preview__warning">{splitError}</p> : null}
      {!paidValid && costMinor !== null && costMinor > 0 ? (
        <p className="expense-preview__warning">
          {paidDifference > 0
            ? `${formatMoney(paidDifference)} is still unassigned to a payer.`
            : `Paid amounts are ${formatMoney(-paidDifference)} over the total.`}
        </p>
      ) : null}
      <p className="expense-preview__note">
        The server confirms every share and assigns any final centavo.
      </p>
      <p className="expense-preview__viewer">Signed in as {viewer?.display_name ?? "You"}.</p>
    </>
  );

  return (
    <>
      <PageHeader
        title={isEdit ? "Edit expense" : "Add expense"}
        subtitle={
          isEdit
            ? "Correct the details. Every share is recalculated."
            : "Record what you paid. BayadPo does the split."
        }
      />

      <Link className="back-link" to={cancelTo}>
        <Icon name="arrow-left" size={16} />
        Back
      </Link>

      <div className="expense-layout">
        <form
          className="card expense-form"
          aria-label={isEdit ? "Edit an expense" : "Add an expense"}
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
              style={contextPalette ? groupTileStyle(contextPalette) : undefined}
              aria-hidden="true"
            >
              {initials(contextName)}
            </span>
            <div className="expense-context__copy">
              <p className="expense-context__name">{contextName}</p>
              <p className="expense-context__meta">{contextMeta}</p>
            </div>
            {!isEdit && (dashboard.groups.length > 0 || dashboard.friends.length > 0) ? (
              <div className="expense-context__select">
                <Field label="Split with" htmlFor="expense-context">
                  <Select
                    id="expense-context"
                    value={contextValue}
                    onChange={(event) => chooseContext(event.target.value)}
                  >
                    {dashboard.groups.length > 0 ? (
                      <optgroup label="Groups">
                        {dashboard.groups.map((item: DashboardGroup) => (
                          <option key={item.id} value={`group:${item.id}`}>
                            {item.name}
                          </option>
                        ))}
                      </optgroup>
                    ) : null}
                    {dashboard.friends.length > 0 ? (
                      <optgroup label="Direct with a friend">
                        {dashboard.friends.map((item: DashboardFriend) => (
                          <option key={item.user_id} value={`friend:${item.user_id}`}>
                            {item.display_name}
                          </option>
                        ))}
                      </optgroup>
                    ) : null}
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
                  required
                  placeholder="Dinner at 50s"
                  maxLength={120}
                  value={description}
                  onChange={(event) => {
                    setDescription(event.target.value);
                    clearError("description");
                  }}
                  aria-invalid={Boolean(errors.description)}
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
                    required
                    valueMinor={costMinor}
                    onValueChange={(value) => {
                      setCostMinor(value);
                      setExactAmounts({});
                      clearError("cost");
                      clearError("paid");
                      clearError("split");
                    }}
                    placeholder="0.00"
                    aria-invalid={Boolean(errors.cost)}
                    aria-describedby={describedBy("expense-cost", {
                      error: Boolean(errors.cost)
                    })}
                  />
                </Field>
                <Field
                  label={
                    expenseDate
                      ? `Date · ${formatManilaDate(expenseDate, {
                          month: "short",
                          day: "numeric",
                          year: "numeric"
                        })}`
                      : "Date"
                  }
                  htmlFor="expense-date"
                  error={errors.date}
                >
                  <Input
                    id="expense-date"
                    name="date"
                    type="date"
                    required
                    value={expenseDate}
                    onChange={(event) => {
                      setExpenseDate(event.target.value);
                      clearError("date");
                    }}
                    aria-invalid={Boolean(errors.date)}
                    aria-describedby={describedBy("expense-date", {
                      error: Boolean(errors.date)
                    })}
                  />
                </Field>
              </div>

              <div className="expense-form__row">
                <Field label="Category" htmlFor="expense-category">
                  <Select
                    id="expense-category"
                    name="category"
                    value={categoryId}
                    onChange={(event) => setCategoryId(event.target.value)}
                  >
                    <option value="">No category</option>
                    {categories.map((category) => (
                      <option key={category.id} value={category.id}>
                        {category.name}
                      </option>
                    ))}
                  </Select>
                </Field>
              </div>
              <Field
                label="Notes (optional)"
                htmlFor="expense-details"
                hint="Up to 1,000 characters."
              >
                <Textarea
                  id="expense-details"
                  name="details"
                  rows={2}
                  maxLength={1000}
                  placeholder="What was it for?"
                  value={details}
                  onChange={(event) => setDetails(event.target.value)}
                />
              </Field>
            </div>
          </div>

          <fieldset
            className="expense-form__section expense-participants"
            ref={participantsRef}
            tabIndex={-1}
          >
            <legend className="expense-form__title">Split between</legend>
            <p className="expense-form__hint">
              {isGroupContext
                ? "Choose at least two people. Only active members can be added."
                : "Choose the two of you."}
            </p>
            <div className="participant-list">
              {contextMembers.map((member) => {
                const checked = participantIds.includes(member.user_id);
                const palette = palettes.get(member.user_id);
                const disabled = !member.active && !checked;
                return (
                  <label className="participant-row" key={member.user_id}>
                    <input
                      type="checkbox"
                      checked={checked}
                      disabled={disabled}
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
                      {!member.active ? (
                        <span className="participant-row__you"> · left the group</span>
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

          <fieldset className="expense-form__section expense-payers" ref={payersRef} tabIndex={-1}>
            <legend className="expense-form__title">Paid by</legend>
            <p className="expense-form__hint">
              {isGroupContext
                ? "Enter what each person put in. The paid amounts must add up to the total."
                : "Enter what each of you paid. The two amounts must add up to the total."}
            </p>
            {selectedMembers.length === 0 ? (
              <p className="expense-form__hint">Choose participants first.</p>
            ) : (
              <div className="payer-list">
                {selectedMembers.map((member) => {
                  const palette =
                    palettes.get(member.user_id) ??
                    fallbackPersonPalette(member.user_id, member.display_name, viewer?.id);
                  return (
                    <div className="payer-row" key={member.user_id}>
                      <PersonAvatar name={member.display_name} palette={palette} size="sm" />
                      <span className="payer-row__name">
                        {member.display_name}
                        {member.user_id === viewer?.id ? " (you)" : ""}
                      </span>
                      <span className="payer-row__input">
                        <MoneyInput
                          aria-label={`Amount ${member.display_name} paid`}
                          valueMinor={paidFor(member.user_id)}
                          onValueChange={(value) => {
                            setPaidAmounts((current) => ({
                              ...current,
                              [member.user_id]: value
                            }));
                            clearError("paid");
                          }}
                          placeholder="0.00"
                        />
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
            {errors.paid ? (
              <p className="field__error" role="alert">
                {errors.paid}
              </p>
            ) : costMinor !== null && costMinor > 0 && !paidValid ? (
              <p className="expense-form__hint expense-form__hint--warning">
                {paidDifference > 0
                  ? `${formatMoney(paidDifference)} still to assign.`
                  : `${formatMoney(-paidDifference)} over the total.`}
              </p>
            ) : null}
          </fieldset>

          <div className="expense-form__section expense-split" ref={splitRef} tabIndex={-1}>
            <div className="expense-split__head">
              <h2 className="expense-form__title">How to split</h2>
              <Button variant="quiet" size="sm" onClick={resetSplit}>
                Reset {method === "equal" ? "split" : methodLabels[method].toLowerCase()}
              </Button>
            </div>
            <Tabs
              value={method}
              onValueChange={(value) => {
                setMethod(value as SplitMethod);
                clearError("split");
              }}
            >
              <TabsList className="split-methods" aria-label="Split method">
                {(Object.keys(methodLabels) as SplitMethod[]).map((key) => (
                  <TabsTrigger
                    key={key}
                    value={key}
                    className={["split-method", method === key ? "split-method--active" : ""]
                      .filter(Boolean)
                      .join(" ")}
                  >
                    {methodLabels[key]}
                  </TabsTrigger>
                ))}
              </TabsList>
              <p className="expense-form__hint">{methodHints[method]}</p>

              {(Object.keys(methodLabels) as SplitMethod[]).map((key) => (
                <TabsContent
                  key={key}
                  value={key}
                  className="split-editor"
                  forceMount
                  hidden={key !== method}
                  tabIndex={-1}
                >
                  {key === method && method !== "equal" && selectedMembers.length > 0
                    ? selectedMembers.map((member) => (
                        <div className="split-editor__row" key={member.user_id}>
                          <span className="split-editor__name">
                            {member.display_name}
                            {member.user_id === viewer?.id ? " (you)" : ""}
                          </span>
                          {method === "exact" ? (
                            <span className="split-editor__input">
                              <MoneyInput
                                aria-label={`Exact share for ${member.display_name}`}
                                valueMinor={
                                  exactAmounts[member.user_id] === undefined
                                    ? (equalMap.get(member.user_id) ?? null)
                                    : exactAmounts[member.user_id]
                                }
                                onValueChange={(value) => {
                                  setExactAmounts((current) => ({
                                    ...current,
                                    [member.user_id]: value
                                  }));
                                  clearError("split");
                                }}
                                placeholder="0.00"
                              />
                            </span>
                          ) : method === "percent" ? (
                            <span className="split-editor__input split-editor__input--suffix">
                              <Input
                                aria-label={`Percentage for ${member.display_name}`}
                                inputMode="decimal"
                                value={
                                  percentText[member.user_id] ??
                                  ((percentValues.get(member.user_id) ?? 0) / 100).toFixed(2)
                                }
                                onChange={(event) => {
                                  setPercentText((current) => ({
                                    ...current,
                                    [member.user_id]: event.target.value
                                  }));
                                  clearError("split");
                                }}
                              />
                              <span className="split-editor__suffix" aria-hidden="true">
                                %
                              </span>
                            </span>
                          ) : (
                            <span className="split-editor__input split-editor__input--suffix">
                              <Input
                                aria-label={`Shares for ${member.display_name}`}
                                inputMode="numeric"
                                value={sharesText[member.user_id] ?? "1"}
                                onChange={(event) => {
                                  setSharesText((current) => ({
                                    ...current,
                                    [member.user_id]: event.target.value
                                  }));
                                  clearError("split");
                                }}
                              />
                              <span className="split-editor__suffix" aria-hidden="true">
                                sh
                              </span>
                            </span>
                          )}
                          <Money
                            minor={allocationMap.get(member.user_id) ?? 0}
                            size="sm"
                            tone={allocationMap.size > 0 ? "default" : "zero"}
                          />
                        </div>
                      ))
                    : null}
                </TabsContent>
              ))}
            </Tabs>

            {errors.split ? (
              <p className="field__error" role="alert">
                {errors.split}
              </p>
            ) : splitError ? (
              <p className="expense-form__hint expense-form__hint--warning">{splitError}</p>
            ) : method === "exact" ? (
              <p className="expense-form__hint">
                Assigned <Money minor={exactTotal} size="sm" /> of{" "}
                <Money minor={costMinor ?? 0} size="sm" />.
              </p>
            ) : method === "percent" ? (
              <p className="expense-form__hint">
                {percentTotal === 10000
                  ? "100% assigned."
                  : `${(percentTotal / 100).toFixed(2)}% assigned.`}
              </p>
            ) : method === "shares" ? (
              <p className="expense-form__hint">
                {sum(shareValues.values())} total{" "}
                {sum(shareValues.values()) === 1 ? "share" : "shares"}.
              </p>
            ) : null}
          </div>

          <div className="expense-preview-inline">
            <div className="expense-preview-inline__head">
              <h3 className="expense-preview-inline__title">Split preview</h3>
              <span className="card__meta">{methodLabels[method]}</span>
            </div>
            {previewContent}
          </div>

          <div className="expense-form__actions">
            <Button variant="secondary" asChild>
              <Link to={cancelTo}>Cancel</Link>
            </Button>
            <Button
              type="submit"
              isLoading={mutation.isPending}
              loadingLabel={isEdit ? "Saving…" : "Adding expense…"}
              disabled={!online}
            >
              {isEdit ? "Save changes" : "Add expense"}
            </Button>
          </div>
          {!online ? (
            <p className="expense-form__offline">You're offline. Reconnect to save this expense.</p>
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
              <span className="card__meta">{methodLabels[method]}</span>
            </div>
          </div>
          <div className="card__body">{previewContent}</div>
        </aside>
      </div>

      <StaleVersionDialog
        open={staleOpen}
        onOpenChange={setStaleOpen}
        onReload={() => void reloadLatest()}
        isReloading={expenseQuery.isFetching}
      />
    </>
  );
}
