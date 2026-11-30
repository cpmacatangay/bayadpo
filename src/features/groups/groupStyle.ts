import { TILE_PALETTES, type TilePalette } from "../../ui/people";
import type { GroupSummary } from "./types";

export const groupTypeLabel: Record<GroupSummary["group_type"], string> = {
  home: "Home",
  trip: "Trip",
  couple: "Couple",
  other: "Group"
};

export const groupTypePalette: Record<GroupSummary["group_type"], TilePalette> = {
  home: TILE_PALETTES[2],
  trip: TILE_PALETTES[1],
  couple: TILE_PALETTES[3],
  other: TILE_PALETTES[4]
};
