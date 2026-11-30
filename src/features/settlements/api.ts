import { AppError, normalizeError } from "../../lib/errors";
import { supabase } from "../../lib/supabase";
import type { CreateSettlementInput, SettleOptions } from "./types";

export async function fetchSettleOptions(friendId: string): Promise<SettleOptions> {
  const { data, error } = await supabase.rpc("get_settle_options", {
    p_friend_id: friendId
  });
  if (error) throw normalizeError(error);

  if (!data || typeof data !== "object" || !("contexts" in data)) {
    throw new AppError("internal", "Settle options came back in a shape we didn't recognise.");
  }

  return data as unknown as SettleOptions;
}

export async function createSettlement(input: CreateSettlementInput): Promise<unknown> {
  const { data, error } = await supabase.rpc("create_settlement", {
    p_from_user_id: input.fromUserId,
    p_to_user_id: input.toUserId,
    p_amount_minor: input.amountMinor,
    p_group_id: input.groupId ?? undefined,
    p_settlement_date: input.settlementDate,
    p_note: input.note ?? undefined
  });
  if (error) throw normalizeError(error);
  return data;
}

export async function deleteSettlement(settlementId: string): Promise<unknown> {
  const { data, error } = await supabase.rpc("delete_settlement", {
    p_settlement_id: settlementId
  });
  if (error) throw normalizeError(error);
  return data;
}
