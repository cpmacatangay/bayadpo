import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { todayManilaISO, formatManilaDate } from "../../lib/format";
import { errorMessage } from "../../lib/errors";
import { queryKeys } from "../../lib/queryKeys";
import type { DashboardCounterparty, DashboardProfile } from "../dashboard/types";
import { fetchPaymentQrUrl } from "../profile/paymentQrApi";
import { createSettlement } from "./api";
import { settlementErrorMessage } from "./errors";
import type { SettleContext } from "./types";
import { useSettleOptions } from "./useSettleOptions";
import { Button } from "../../ui/primitives/Button";
import { Field, Input } from "../../ui/primitives/Field";
import { Money } from "../../ui/primitives/Money";
import { MoneyInput } from "../../ui/primitives/MoneyInput";
import { Sheet } from "../../ui/primitives/Sheet";
import { Textarea } from "../../ui/primitives/Controls";
import { useToast } from "../../ui/primitives/toastContext";

export type SimplifiedHint = {
  otherId: string;
  otherName: string;
  amountMinor: number;
  viewerPays: boolean;
};

type SettleSheetProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  viewer: DashboardProfile;
  friends: DashboardCounterparty[];
  presetFriendId?: string | null;
  presetContext?: SettleContext | null;
  scopedContexts?: SettleContext[] | null;
  simplifiedHint?: SimplifiedHint | null;
};

function nameFor(context: SettleContext, viewerId: string, friends: DashboardCounterparty[]) {
  const otherId = context.from_user_id === viewerId ? context.to_user_id : context.from_user_id;
  return friends.find((friend) => friend.user_id === otherId)?.display_name ?? "this friend";
}

function contextKeyFor(context: SettleContext) {
  return `${context.kind}:${context.group_id ?? "direct"}:${context.from_user_id}:${context.to_user_id}`;
}

export function SettleSheet({
  open,
  onOpenChange,
  viewer,
  friends,
  presetFriendId = null,
  presetContext = null,
  scopedContexts = null,
  simplifiedHint = null
}: SettleSheetProps) {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [friendId, setFriendId] = useState<string | null>(presetFriendId);
  const [contextKey, setContextKey] = useState<string | null>(
    presetContext ? contextKeyFor(presetContext) : null
  );
  const [amountMinor, setAmountMinor] = useState<number | null>(null);
  const [settlementDate, setSettlementDate] = useState(todayManilaISO());
  const [note, setNote] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const autoSelected = useRef(false);

  const openFriends = useMemo(
    () =>
      friends
        .filter((friend) => friend.net_minor !== 0)
        .sort(
          (a, b) =>
            Math.abs(b.net_minor) - Math.abs(a.net_minor) ||
            a.display_name.localeCompare(b.display_name, "en")
        ),
    [friends]
  );

  useEffect(() => {
    if (!open) {
      autoSelected.current = false;
      return;
    }
    setFriendId(presetFriendId ?? null);
    setAmountMinor(presetContext?.amount_minor ?? null);
    setSettlementDate(todayManilaISO());
    setNote("");
    setFormError(null);
    setContextKey(presetContext ? contextKeyFor(presetContext) : null);
    autoSelected.current = Boolean(presetContext);
  }, [open, presetContext, presetFriendId]);

  const optionsQuery = useSettleOptions(friendId);
  const contexts = useMemo(
    () => (presetContext ? [presetContext] : (scopedContexts ?? optionsQuery.data?.contexts ?? [])),
    [optionsQuery.data, presetContext, scopedContexts]
  );

  useEffect(() => {
    if (!open || presetContext || autoSelected.current || contexts.length === 0) return;
    const hinted = simplifiedHint
      ? contexts.find(
          (context) =>
            (context.from_user_id === viewer.id ? context.to_user_id : context.from_user_id) ===
            simplifiedHint.otherId
        )
      : null;
    const first = hinted ?? contexts[0];
    autoSelected.current = true;
    setContextKey(contextKeyFor(first));
    setAmountMinor(first.amount_minor);
  }, [contexts, open, presetContext, simplifiedHint, viewer.id]);

  const selectedContext = contexts.find((context) => contextKeyFor(context) === contextKey) ?? null;
  const otherId = selectedContext
    ? selectedContext.from_user_id === viewer.id
      ? selectedContext.to_user_id
      : selectedContext.from_user_id
    : null;
  const viewerPays = selectedContext?.from_user_id === viewer.id;
  const otherName = selectedContext ? nameFor(selectedContext, viewer.id, friends) : "them";
  const paymentQr = useQuery({
    queryKey: ["payment-qr", otherId],
    queryFn: () => fetchPaymentQrUrl(otherId as string),
    enabled: Boolean(otherId && viewerPays),
    staleTime: 30_000,
    retry: false
  });

  const mutation = useMutation({
    mutationFn: createSettlement,
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: queryKeys.dashboard }),
        queryClient.invalidateQueries({ queryKey: ["group"] }),
        queryClient.invalidateQueries({ queryKey: ["friend"] }),
        queryClient.invalidateQueries({ queryKey: ["activity"] }),
        queryClient.invalidateQueries({ queryKey: ["expenses"] })
      ]);
      toast("Payment recorded. Balances updated.");
      onOpenChange(false);
    },
    onError: (error) => setFormError(settlementErrorMessage(error))
  });

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);

    if (!selectedContext) {
      setFormError("Choose a balance to settle.");
      return;
    }
    if (amountMinor === null || amountMinor <= 0) {
      setFormError("Enter an amount greater than zero.");
      return;
    }
    if (amountMinor > selectedContext.amount_minor) {
      setFormError("The payment is more than the outstanding balance.");
      return;
    }
    if (note.trim().length > 300) {
      setFormError("Keep the note to 300 characters or fewer.");
      return;
    }

    mutation.mutate({
      fromUserId: selectedContext.from_user_id,
      toUserId: selectedContext.to_user_id,
      amountMinor,
      groupId: selectedContext.kind === "group" ? selectedContext.group_id : null,
      settlementDate,
      note: note.trim() || null
    });
  }

  const title = presetContext ? "Record this payment" : "Record a payment";
  const description = presetContext
    ? "This clears part of one balance. BayadPo records it, never moves money."
    : scopedContexts
      ? "Choose the actual pairwise balance this payment clears."
      : "Record the payment you already made outside BayadPo.";

  return (
    <Sheet
      open={open}
      onOpenChange={onOpenChange}
      title={title}
      description={description}
      footer={
        <>
          <Button variant="secondary" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            type="submit"
            form="settle-form"
            isLoading={mutation.isPending}
            loadingLabel="Recording…"
            disabled={!selectedContext}
          >
            Record payment
          </Button>
        </>
      }
    >
      <form id="settle-form" className="settle-form" onSubmit={handleSubmit}>
        {formError ? (
          <p className="form-error" role="alert">
            {formError}
          </p>
        ) : null}

        {simplifiedHint ? (
          <>
            <p className="settle-form__notice" role="note">
              <strong>
                Simplified view suggests{" "}
                {simplifiedHint.viewerPays
                  ? `you pay ${simplifiedHint.otherName}`
                  : `${simplifiedHint.otherName} pays you`}{" "}
                <Money minor={simplifiedHint.amountMinor} size="sm" />.
              </strong>{" "}
              It is a net figure, not one payment. The actual pair balance is prefilled below.
            </p>
          </>
        ) : null}

        {!presetContext && !scopedContexts && !presetFriendId ? (
          <fieldset className="settle-form__group">
            <legend className="field__label">Who are you settling with?</legend>
            {openFriends.length === 0 ? (
              <p className="settle-form__empty">You're all square. Nothing to settle.</p>
            ) : (
              <div className="settle-friends">
                {openFriends.map((friend) => (
                  <label
                    className={[
                      "settle-friend",
                      friendId === friend.user_id ? "settle-friend--selected" : ""
                    ].join(" ")}
                    key={friend.user_id}
                  >
                    <input
                      type="radio"
                      name="settle-friend"
                      value={friend.user_id}
                      checked={friendId === friend.user_id}
                      onChange={() => {
                        setFriendId(friend.user_id);
                        autoSelected.current = false;
                        setContextKey(null);
                        setAmountMinor(null);
                        setFormError(null);
                      }}
                    />
                    <span className="settle-friend__name">{friend.display_name}</span>
                    <span className="settle-friend__copy">
                      {friend.net_minor > 0 ? "owes you" : "you owe"}
                    </span>
                    <Money minor={Math.abs(friend.net_minor)} size="sm" />
                  </label>
                ))}
              </div>
            )}
          </fieldset>
        ) : null}

        {!presetContext && (friendId || scopedContexts) ? (
          <fieldset className="settle-form__group">
            <legend className="field__label">
              {simplifiedHint
                ? simplifiedHint.viewerPays
                  ? "Which payment did you make?"
                  : "Which payment did you receive?"
                : "Which balance?"}
            </legend>
            {!scopedContexts && optionsQuery.isPending ? (
              <p className="settle-form__empty">Loading balances…</p>
            ) : !scopedContexts && optionsQuery.isError ? (
              <p className="form-error" role="alert">
                {errorMessage(optionsQuery.error)}
              </p>
            ) : contexts.length === 0 ? (
              <p className="settle-form__empty">
                {scopedContexts
                  ? "There's no pairwise balance for you to settle in this group."
                  : "There's no settleable balance with this friend right now."}
              </p>
            ) : (
              <div className="settle-contexts">
                {contexts.map((context) => {
                  const key = contextKeyFor(context);
                  const otherName = nameFor(context, viewer.id, friends);
                  return (
                    <label
                      className={[
                        "settle-context",
                        contextKey === key ? "settle-context--selected" : ""
                      ].join(" ")}
                      key={key}
                    >
                      <input
                        type="radio"
                        name="settle-context"
                        value={key}
                        checked={contextKey === key}
                        onChange={() => {
                          setContextKey(key);
                          setAmountMinor(context.amount_minor);
                          setFormError(null);
                        }}
                      />
                      <span className="settle-context__copy">
                        <span className="settle-context__name">{otherName}</span>
                        <span className="settle-context__meta">
                          {context.from_user_id === viewer.id ? "You pay" : "Pays you"} ·{" "}
                          {context.kind === "group" ? context.group_name : "Direct"}
                        </span>
                      </span>
                      <Money minor={context.amount_minor} size="sm" />
                    </label>
                  );
                })}
              </div>
            )}
          </fieldset>
        ) : null}

        {selectedContext ? (
          <>
            {presetContext && !simplifiedHint ? (
              <div className="settle-form__summary">
                <span className="settle-form__summary-label">
                  {selectedContext.from_user_id === viewer.id ? "You pay" : "Pays you"}
                </span>
                <strong>
                  {nameFor(selectedContext, viewer.id, friends) === "this friend"
                    ? "your friend"
                    : nameFor(selectedContext, viewer.id, friends)}
                </strong>
                <span className="settle-form__summary-meta">
                  {selectedContext.kind === "direct"
                    ? "Direct balance"
                    : selectedContext.group_name}
                </span>
              </div>
            ) : null}

            {viewerPays && paymentQr.data ? (
              <div className="settle-qr">
                <p className="settle-qr__label">Scan to pay {otherName}</p>
                <img
                  className="settle-qr__image"
                  src={paymentQr.data}
                  alt={`Payment QR for ${otherName}`}
                  loading="lazy"
                  decoding="async"
                />
                <p className="settle-qr__hint">Pay in your banking app, then record it here.</p>
              </div>
            ) : null}

            <div className="settle-form__row">
              <Field label="Amount" htmlFor="settle-amount">
                <MoneyInput
                  id="settle-amount"
                  name="amount"
                  valueMinor={amountMinor}
                  onValueChange={(value) => {
                    setAmountMinor(value);
                    setFormError(null);
                  }}
                  placeholder="0.00"
                />
              </Field>
              <Field
                label={
                  settlementDate
                    ? `Date · ${formatManilaDate(settlementDate, {
                        month: "short",
                        day: "numeric",
                        year: "numeric"
                      })}`
                    : "Date"
                }
                htmlFor="settle-date"
              >
                <Input
                  id="settle-date"
                  name="date"
                  type="date"
                  value={settlementDate}
                  onChange={(event) => setSettlementDate(event.target.value)}
                />
              </Field>
            </div>

            <Field label="Note (optional)" htmlFor="settle-note">
              <Textarea
                id="settle-note"
                name="note"
                rows={2}
                maxLength={300}
                placeholder="Cash, GCash, bank transfer…"
                value={note}
                onChange={(event) => setNote(event.target.value)}
              />
            </Field>
            <p className="settle-form__hint">
              Outstanding: <Money minor={selectedContext.amount_minor} size="sm" />
            </p>
          </>
        ) : null}
      </form>
    </Sheet>
  );
}
