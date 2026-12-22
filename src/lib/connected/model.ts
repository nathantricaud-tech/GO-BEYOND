export const robots = ["Volcan", "Titan", "Gaia", "Nova", "Frost", "Phantom"] as const;
export type Robot = (typeof robots)[number];
export const palettes: Record<Robot, string[]> = {
  Volcan: ["#ff9b50", "#ff5836", "#a42c38", "#553049", "#ffe97a"],
  Titan: ["#bac8dc", "#7987ac", "#425781", "#293555", "#ffb65c"],
  Gaia: ["#b5ef7e", "#56c884", "#288e78", "#245766", "#ff96be"],
  Nova: ["#c5adff", "#9a79fa", "#6449cf", "#383373", "#63ffee"],
  Frost: ["#d1ffff", "#72ddff", "#409eef", "#4254a7", "#97fff3"],
  Phantom: ["#c992ff", "#8c58ce", "#543783", "#2a2358", "#ff5eae"],
};
const old: Record<string, Robot> = {
  sismique: "Volcan",
  volcan: "Volcan",
  flamme: "Volcan",
  titan: "Titan",
  aube: "Gaia",
  sylve: "Gaia",
  eclair: "Nova",
  glacial: "Frost",
  ombre: "Phantom",
};
export function legacy(avatar: string | null): Robot {
  return (
    robots.find((r) => r.toLowerCase() === avatar) ??
    (avatar && Object.hasOwn(old, avatar) ? old[avatar] : "Nova")
  );
}
export const catalog = {
  cap: ["head", 0, 0],
  visor: ["face", 0, 0],
  pack: ["back", 0, 0],
  smile: ["eyes", 0, 0],
  mint: ["skin", 0, 0],
  wave: ["move", 0, 0],
  helmet: ["head", 1, 1],
  ruby: ["skin", 2, 1],
  sparks: ["aura", 3, 1],
  shades: ["face", 4, 2],
  jet: ["back", 5, 2],
  halo: ["aura", 6, 2],
  dance: ["move", 7, 3],
  wings: ["back", 8, 3],
  crown: ["head", 9, 3],
  prism: ["skin", 10, 4],
  flower: ["head", 0, 1],
  sun: ["head", 0, 1],
  leaf: ["head", 0, 1],
  snow: ["head", 0, 1],
  comet: ["aura", 0, 3],
} as const;
export type Item = keyof typeof catalog;
export type Slot = (typeof catalog)[Item][0];
export const items = Object.keys(catalog) as Item[];
export type Look = { robot: Robot; stage: number; gear: Partial<Record<Slot, Item>> };
export type Companion = Look & {
  name: string;
  confirmed: boolean;
  motion: "on" | "reduced" | "off";
  rank: number;
  unlocked: Item[];
  visits: string[];
};
export type Session = {
  id: string;
  started: string;
  paused: string | null;
  rest_ms: string;
  plan: string;
  count: number;
};
export type Snapshot = { version: number; state: Companion; session: Session | null };
export type Card = { look: Look; period?: string; lines: string[] };
export type Recap = {
  energy: number | null;
  sessions: number;
  blocks: number;
  elapsed: number;
  favorite: string | null;
};
export const metrics = ["energy", "sessions", "regularity", "favorite"] as const;
export type Metric = (typeof metrics)[number];
export function statLines(stats: Recap, selection: unknown): string[] {
  if (!Array.isArray(selection)) return [];
  const lines: string[] = [];
  for (const key of metrics) {
    if (!selection.includes(key)) continue;
    const val =
      key === "regularity" ? (stats.blocks ? stats.blocks + "/" + stats.elapsed : null) : stats[key];
    if (val !== null) lines.push(key + " " + val);
  }
  return lines;
}
export function season(d = new Date()) {
  return Math.floor(((d.getUTCMonth() + 1) % 12) / 3);
}
export const seasonal: Item[] = ["snow", "flower", "sun", "leaf"];
export function look({ robot, gear, stage }: Look): Look {
  return { robot, gear, stage };
}
export function initial(avatar: string | null): Companion {
  return {
    robot: legacy(avatar),
    stage: 1,
    gear: {},
    name: "",
    confirmed: false,
    motion: "on",
    rank: 0,
    unlocked: [],
    visits: [],
  };
}
export const discoveries: Partial<Record<Item, string>> = {
  visor: "training",
  pack: "crew",
  smile: "recipes",
  mint: "progress",
  wave: "arcade",
};
export function award(s: Companion, rank: number, wrapped = false) {
  s.rank = Math.max(rank, s.rank);
  s.stage = Math.max(
    s.stage,
    s.rank >= 8 ? 4 : s.rank >= 5 ? 3 : s.rank >= 2 || s.visits.length >= 3 ? 2 : 1,
  );
  const obtained = items.filter((i) => {
    if (s.unlocked.includes(i)) return false;
    if (i === "cap") return true;
    if (i === "comet") return wrapped;
    if (seasonal.includes(i)) return i === seasonal[season()] && s.visits.length >= 3;
    const where = discoveries[i];
    return where ? s.visits.includes(where) : catalog[i][1] > 0 && catalog[i][1] <= s.rank;
  });
  s.unlocked.push(...obtained);
  return obtained;
}
export function equip(gear: Look["gear"], item: Item) {
  const next = { ...gear },
    slot = catalog[item][0];
  if (next[slot] === item) delete next[slot];
  else next[slot] = item;
  return next;
}
export function validGear(value: unknown, unlocked: Item[]) {
  return (
    !!value &&
    typeof value === "object" &&
    !Array.isArray(value) &&
    Object.entries(value).every(
      ([slot, item]) => unlocked.includes(item) && catalog[item as Item][0] === slot,
    )
  );
}
