import type { DashboardActivity } from "../dashboard/types";

export type ActivityPageData = {
  items: DashboardActivity[];
  next_before: string | null;
  next_before_id: number | null;
};
