import { AppError, normalizeError } from "../../lib/errors";
import { supabase } from "../../lib/supabase";
import type { DashboardData } from "./types";

function isDashboardData(value: unknown): value is DashboardData {
  if (!value || typeof value !== "object") return false;
  const candidate = value as Partial<DashboardData>;

  return Boolean(
    candidate.profile &&
    typeof candidate.profile.id === "string" &&
    candidate.profile.display_name &&
    candidate.totals &&
    typeof candidate.totals.net_minor === "number" &&
    Array.isArray(candidate.groups) &&
    Array.isArray(candidate.friends) &&
    Array.isArray(candidate.settle_counterparties) &&
    Array.isArray(candidate.recent_activity)
  );
}

export async function fetchDashboard(): Promise<DashboardData> {
  const { data, error } = await supabase.rpc("get_dashboard");
  if (error) throw normalizeError(error);

  if (!isDashboardData(data)) {
    throw new AppError("internal", "Your tab came back in a shape we didn't recognise.");
  }

  return data;
}
