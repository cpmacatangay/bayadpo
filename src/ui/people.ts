import type { CSSProperties } from "react";

export type TilePalette = {
  bg: string;
  ink: string;
  line: string;
  name: string;
};

export const TILE_PALETTES: TilePalette[] = [
  {
    bg: "var(--tile-blue-bg)",
    ink: "var(--tile-blue-ink)",
    line: "var(--tile-blue-line)",
    name: "blue"
  },
  {
    bg: "var(--tile-green-bg)",
    ink: "var(--tile-green-ink)",
    line: "var(--tile-green-line)",
    name: "green"
  },
  {
    bg: "var(--tile-amber-bg)",
    ink: "var(--tile-amber-ink)",
    line: "var(--tile-amber-line)",
    name: "amber"
  },
  {
    bg: "var(--tile-rose-bg)",
    ink: "var(--tile-rose-ink)",
    line: "var(--tile-rose-line)",
    name: "rose"
  },
  {
    bg: "var(--tile-plum-bg)",
    ink: "var(--tile-plum-ink)",
    line: "var(--tile-plum-line)",
    name: "plum"
  }
];

export type PersonRef = {
  id: string;
  display_name: string;
};

export function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 1).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function paletteStyle(palette: TilePalette): CSSProperties {
  return {
    "--tile-bg": palette.bg,
    "--tile-ink": palette.ink,
    "--tile-line": palette.line
  } as CSSProperties;
}

/**
 * The viewer is always the blue identity. Everyone else gets a stable pale hue
 * in display-name order, so a pair shown side by side never shares a hue.
 */
export function buildPersonPalettes(
  people: PersonRef[],
  viewerId?: string
): Map<string, TilePalette> {
  const map = new Map<string, TilePalette>();
  const unique = new Map<string, PersonRef>();
  for (const person of people) unique.set(person.id, person);

  if (viewerId) map.set(viewerId, TILE_PALETTES[0]);

  const others = [...unique.values()]
    .filter((person) => person.id !== viewerId)
    .sort((a, b) => a.display_name.localeCompare(b.display_name, "en"));

  others.forEach((person, index) => {
    map.set(person.id, TILE_PALETTES[(index + 1) % TILE_PALETTES.length]);
  });

  return map;
}

function hash(value: string): number {
  let result = 0;
  for (let index = 0; index < value.length; index += 1) {
    result = (result * 31 + value.charCodeAt(index)) >>> 0;
  }
  return result;
}

export function fallbackPersonPalette(id: string, name: string, viewerId?: string): TilePalette {
  if (viewerId && id === viewerId) return TILE_PALETTES[0];
  return TILE_PALETTES[(hash(`${id}:${name}`) % (TILE_PALETTES.length - 1)) + 1];
}

export function personPalette(
  id: string,
  name: string,
  palettes?: Map<string, TilePalette>,
  viewerId?: string
): TilePalette {
  return palettes?.get(id) ?? fallbackPersonPalette(id, name, viewerId);
}
