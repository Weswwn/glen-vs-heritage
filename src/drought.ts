// How long the team without the title has gone since last winning a series.
import { other, seriesResult } from "./stats.ts";
import type { Rivalry, Side } from "./types.ts";

export interface Drought {
  readonly side: Side;
  /** Their last series win, or null if they have never won one. */
  readonly lastWin: string | null;
  /** Series lost since then. */
  readonly lost: number;
  /** When the clock starts, as written in the data, or null if that series has no date. */
  readonly since: string | null;
}

export interface Elapsed {
  readonly days: number;
  readonly hours: number;
  readonly minutes: number;
  readonly seconds: number;
}

export function drought(data: Rivalry): Drought | null {
  const decided = data.series.flatMap((series) => {
    const { winner } = seriesResult(series);
    return winner ? [{ series, winner }] : [];
  });
  const latest = decided.at(-1);
  if (!latest) return null;
  const side = other(latest.winner);
  const lastWin = decided.findLast((d) => d.winner === side);
  // A team that has never won has been waiting since the very first series.
  const start = lastWin ?? decided[0];
  return {
    side,
    lastWin: lastWin?.series.name ?? null,
    lost: decided.length - (lastWin ? decided.indexOf(lastWin) + 1 : 0),
    since: start?.series.date ?? null,
  };
}

export interface When {
  /** Midnight in the visitor's time zone. A rough month counts from its middle. */
  readonly start: Date;
  readonly exact: boolean;
}

export function when(date: string): When {
  const exact = date.length > "YYYY-MM".length;
  return { start: new Date(`${exact ? date : `${date}-15`}T00:00:00`), exact };
}

export function elapsed(from: Date, to: Date): Elapsed {
  const total = Math.max(0, Math.floor((to.getTime() - from.getTime()) / 1000));
  return {
    days: Math.floor(total / 86400),
    hours: Math.floor(total / 3600) % 24,
    minutes: Math.floor(total / 60) % 60,
    seconds: total % 60,
  };
}
