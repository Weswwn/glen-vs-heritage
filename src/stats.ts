// Pure functions that turn a Rivalry into standings. No DOM in here.
import { SIDES } from "./types.ts";
import type { PerSide, Player, Rivalry, Series, Side } from "./types.ts";

type Tally = Record<Side, number>;

export interface SeriesResult {
  readonly wins: PerSide<number>;
  readonly winner: Side | null;
}

export interface Summary {
  readonly series: PerSide<number>;
  readonly games: PerSide<number>;
  readonly points: PerSide<number>;
  readonly scoredGames: number;
  /** byGame[0] is the record in every Game 1, and so on. */
  readonly byGame: readonly PerSide<number>[];
  readonly holder: Side | null;
  readonly streak: number;
}

export interface PlayerRecord extends Player {
  /** Names of the series they played in, oldest first. */
  readonly played: readonly string[];
  readonly seriesWon: number;
  readonly seriesLost: number;
  readonly points: number;
  readonly scoredGames: number;
}

export const fullName = (p: Player): string => `${p.firstName} ${p.lastName}`;
export const other = (side: Side): Side => (side === "glen" ? "heritage" : "glen");
const tally = (): Tally => ({ glen: 0, heritage: 0 });

export function seriesResult(series: Series): SeriesResult {
  const wins = tally();
  for (const { winner } of series.games) {
    if (winner) wins[winner] += 1;
  }
  const needed = Math.floor(series.bestOf / 2) + 1;
  return { wins, winner: SIDES.find((side) => wins[side] >= needed) ?? null };
}

export function summarize(data: Rivalry): Summary {
  const series = tally();
  const games = tally();
  const points = tally();
  const byGame: Tally[] = [];
  let scoredGames = 0;
  let holder: Side | null = null;
  let streak = 0;

  for (const s of data.series) {
    const { winner } = seriesResult(s);
    if (winner) {
      series[winner] += 1;
      streak = winner === holder ? streak + 1 : 1;
      holder = winner;
    }
    s.games.forEach((game, i) => {
      const record = (byGame[i] ??= tally());
      if (!game.winner) return;
      games[game.winner] += 1;
      record[game.winner] += 1;
      if (game.score) {
        scoredGames += 1;
        for (const side of SIDES) points[side] += game.score[side];
      }
    });
  }
  return { series, games, points, scoredGames, byGame, holder, streak };
}

export function playerRecords(data: Rivalry): PlayerRecord[] {
  return data.players.map((player) => {
    const played: string[] = [];
    let seriesWon = 0;
    let seriesLost = 0;
    let points = 0;
    let scoredGames = 0;
    for (const s of data.series) {
      const side = SIDES.find((x) => s.roster[x].includes(player.id));
      if (!side) continue;
      played.push(s.name);
      const { winner } = seriesResult(s);
      if (winner === side) seriesWon += 1;
      else if (winner) seriesLost += 1;
      for (const game of s.games) {
        const pts = game.points.get(player.id);
        if (pts === undefined) continue;
        points += pts;
        scoredGames += 1;
      }
    }
    return { ...player, played, seriesWon, seriesLost, points, scoredGames };
  });
}
