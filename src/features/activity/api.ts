import { AppError, normalizeError } from "../../lib/errors";
import { supabase } from "../../lib/supabase";
import type { ActivityPageData } from "./types";

export async function fetchActivity(input: {
  groupId?: string | null;
  before?: string | null;
  beforeId?: number | null;
  limit?: number;
}): Promise<ActivityPageData> {
  const { data, error } = await supabase.rpc("list_activity", {
    p_group_id: input.groupId ?? undefined,
    p_before: input.before ?? undefined,
    p_before_id: input.beforeId ?? undefined,
    p_limit: input.limit ?? 20
  });
  if (error) throw normalizeError(error);

  if (!data || typeof data !== "object" || !("items" in data)) {
    throw new AppError("internal", "Activity came back in a shape we didn't recognise.");
  }

  return data as unknown as ActivityPageData;
}
