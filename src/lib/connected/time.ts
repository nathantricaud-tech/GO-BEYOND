// Dates are ISO strings in the browser and pg Date objects on the server.
export type Timer = {
  started: string | Date;
  paused: string | Date | null;
  ended?: string | Date | null;
  rest_ms: string | number;
};

export function activeMs(session: Timer, now = Date.now()) {
  const end = session.ended ?? session.paused ?? now;
  const ms = new Date(end).getTime() - new Date(session.started).getTime() - Number(session.rest_ms);
  return Math.max(0, ms);
}

export function clock(ms: number) {
  const total = Math.max(0, Math.floor(ms / 1000));
  return [Math.floor(total / 60), total % 60].map((n) => String(n).padStart(2, "0")).join(":");
}
