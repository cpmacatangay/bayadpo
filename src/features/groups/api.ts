import { AppError, normalizeError } from "../../lib/errors";
import { supabase } from "../../lib/supabase";
import type { GroupData } from "./types";

function isGroupData(value: unknown): value is GroupData {
  if (!value || typeof value !== "object") return false;
  const candidate = value as Partial<GroupData>;
  return Boolean(
    candidate.group &&
    typeof candidate.group.id === "string" &&
    typeof candidate.group.name === "string" &&
    Array.isArray(candidate.members)
  );
}

export async function fetchGroup(groupId: string): Promise<GroupData> {
  const { data, error } = await supabase.rpc("get_group", { p_group_id: groupId });
  if (error) throw normalizeError(error);
  if (!isGroupData(data)) {
    throw new AppError("internal", "This group came back in a shape we didn't recognise.");
  }
  return data;
}
