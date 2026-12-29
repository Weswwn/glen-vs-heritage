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

/** How one series went for one player's side. */
export interface PlayerSeries {
  readonly name: string;
  readonly won: number;
  readonly lost: number;
  readonly result: "won" | "lost" | "in progress";
}

export interface PlayerRecord extends Player {
  /** Oldest first. */
  readonly history: readonly PlayerSeries[];
  readonly awards: readonly { readonly title: string; readonly series: string }[];
  /** Names of the series they were injured for. */
  readonly injuries: readonly string[];
  readonly seriesWon: number;
  readonly seriesLost: number;
  readonly gamesWon: number;
  readonly gamesLost: number;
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

const sum = (numbers: readonly number[]): number => numbers.reduce((a, b) => a + b, 0);

export function playerRecords(data: Rivalry): PlayerRecord[] {
  return data.players.map((player) => {
    const history = data.series.flatMap((s): PlayerSeries[] => {
      const side = SIDES.find((x) => s.roster[x].includes(player.id));
      if (!side) return [];
      const { wins, winner } = seriesResult(s);
      const result = winner === null ? "in progress" : winner === side ? "won" : "lost";
      return [{ name: s.name, won: wins[side], lost: wins[other(side)], result }];
    });
    const points = data.series.flatMap((s) => s.games.flatMap((g) => g.points.get(player.id) ?? []));
    const awards = data.series.flatMap((s) =>
      s.awards.filter((a) => a.player === player.id).map((a) => ({ title: a.title, series: s.name })));
    const injuries = data.series.filter((s) => s.injured.some((x) => x.player === player.id)).map((s) => s.name);
    return {
      ...player, history, awards, injuries,
      seriesWon: history.filter((h) => h.result === "won").length,
      seriesLost: history.filter((h) => h.result === "lost").length,
      gamesWon: sum(history.map((h) => h.won)),
      gamesLost: sum(history.map((h) => h.lost)),
      points: sum(points),
      scoredGames: points.length,
    };
  });
}
