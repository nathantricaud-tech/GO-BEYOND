import type { Recap } from "./model";

export type MonthlyRecap = { period: string; receipt: number; recap: Recap; annual?: Recap };
export type MonthlyResult = MonthlyRecap | { retry: true } | null;

// Use the device's calendar for the launch day, the server's clock for the instant.
// Workout dates and the recap itself retain the app's existing UTC boundaries.
export function previousMonth(now: Date, zone?: unknown) {
  let year = now.getUTCFullYear(),
    month = now.getUTCMonth() + 1;
  if (typeof zone === "string" && zone && zone.length <= 80) {
    try {
      const parts = new Intl.DateTimeFormat("en", {
        timeZone: zone,
        year: "numeric",
        month: "numeric",
      }).formatToParts(now);
      year = Number(parts.find((p) => p.type === "year")!.value);
      month = Number(parts.find((p) => p.type === "month")!.value);
    } catch {
      /* Older clients may report an unknown zone. Use UTC. */
    }
  }
  return new Date(Date.UTC(year, month - 2, 1)).toISOString().slice(0, 7);
}

export function monthName(period: string, lang: string) {
  return new Intl.DateTimeFormat(lang, { month: "long", year: "numeric", timeZone: "UTC" }).format(
    new Date(period + "-01T00:00:00Z"),
  );
}

export function localAlertKey(profileId: number) {
  return "gb-wrapped-local-" + profileId;
}
