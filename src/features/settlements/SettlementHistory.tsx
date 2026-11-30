import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { formatManilaDate } from "../../lib/format";
import { buildPersonPalettes, fallbackPersonPalette } from "../../ui/people";
import { Button } from "../../ui/primitives/Button";
import { ConfirmDialog } from "../../ui/primitives/ConfirmDialog";
import { Money } from "../../ui/primitives/Money";
import { PersonAvatar } from "../../ui/primitives/PersonAvatar";
import { useToast } from "../../ui/primitives/toastContext";
import { deleteSettlement } from "./api";
import { settlementErrorMessage } from "./errors";
import type { Settlement } from "./types";

type SettlementHistoryProps = {
  settlements: Settlement[];
  viewerId: string;
  emptyCopy: string;
};

export function SettlementHistory({ settlements, viewerId, emptyCopy }: SettlementHistoryProps) {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [target, setTarget] = useState<Settlement | null>(null);

  const people = settlements.flatMap((settlement) => [settlement.from_user, settlement.to_user]);
  const palettes = buildPersonPalettes(people, viewerId);

  const mutation = useMutation({
    mutationFn: deleteSettlement,
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["dashboard"] }),
        queryClient.invalidateQueries({ queryKey: ["group"] }),
        queryClient.invalidateQueries({ queryKey: ["friend"] }),
        queryClient.invalidateQueries({ queryKey: ["activity"] }),
        queryClient.invalidateQueries({ queryKey: ["expenses"] })
      ]);
      setTarget(null);
      toast("Payment undone. Balances restored.");
    },
    onError: (error) => toast(settlementErrorMessage(error))
  });

  if (settlements.length === 0) {
    return <p className="history-empty">{emptyCopy}</p>;
  }

  return (
    <>
      <ul className="settlement-list" aria-label="Recorded payments">
        {settlements.map((settlement) => {
          const canUndo =
            settlement.from_user.id === viewerId || settlement.to_user.id === viewerId;
          return (
            <li className="settlement-row" key={settlement.id}>
              <PersonAvatar
                name={settlement.from_user.display_name}
                palette={
                  palettes.get(settlement.from_user.id) ??
                  fallbackPersonPalette(
                    settlement.from_user.id,
                    settlement.from_user.display_name,
                    viewerId
                  )
                }
                size="sm"
              />
              <div className="settlement-row__copy">
                <p className="settlement-row__summary">
                  <strong>{settlement.from_user.display_name}</strong> paid{" "}
                  <strong>{settlement.to_user.display_name}</strong>
                </p>
                <p className="settlement-row__meta">
                  {settlement.group_name ?? "Direct"}
                  <span aria-hidden="true"> · </span>
                  <time dateTime={settlement.created_at}>
                    {formatManilaDate(settlement.created_at, {
                      month: "short",
                      day: "numeric",
                      year: "numeric"
                    })}
                  </time>
                  {settlement.note ? (
                    <>
                      <span aria-hidden="true"> · </span>
                      {settlement.note}
                    </>
                  ) : null}
                </p>
              </div>
              <div className="settlement-row__value">
                <Money minor={settlement.amount_minor} size="sm" />
                {canUndo ? (
                  <Button variant="quiet" size="sm" onClick={() => setTarget(settlement)}>
                    Undo
                  </Button>
                ) : null}
              </div>
            </li>
          );
        })}
      </ul>

      <ConfirmDialog
        open={Boolean(target)}
        onOpenChange={(open) => !open && setTarget(null)}
        title="Undo this payment?"
        description={
          target
            ? `${target.from_user.display_name}'s ₱${(target.amount_minor / 100).toFixed(2)} payment to ${target.to_user.display_name} will be removed from the record.`
            : ""
        }
        confirmLabel="Undo payment"
        onConfirm={() => target && mutation.mutate(target.id)}
        isPending={mutation.isPending}
        tone="danger"
        body="The payment disappears from balances and history. You can record it again if needed."
      />
    </>
  );
}
