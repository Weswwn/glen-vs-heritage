// Works out facts from the data. Each one only appears while it is true, and
// the wording stays right when two games or players tie.
import { fullName, other, seriesResult } from "./stats.ts";
import { SIDES } from "./types.ts";
import type { PerSide, Rivalry, Series, Side } from "./types.ts";

export interface Fact {
  /** The team the fact flatters, or null for both. */
  readonly side: Side | null;
  readonly text: string;
}

interface Decided {
  readonly series: Series;
  readonly winner: Side;
}

interface ScoredGame {
  readonly winner: Side;
  readonly margin: number;
  readonly score: string;
  readonly where: string;
}

const joinNames = (names: readonly string[]): string =>
  names.length < 2 ? names.join("") : `${names.slice(0, -1).join(", ")} and ${names.at(-1) ?? ""}`;

function scoredGames(data: Rivalry): ScoredGame[] {
  return data.series.flatMap((s) => s.games.flatMap(({ winner, score }, i) => {
    if (!winner || !score) return [];
    const won = score[winner];
    const lost = score[other(winner)];
    return [{ winner, margin: won - lost, score: `${won}–${lost}`, where: `Game ${i + 1} of ${s.name}` }];
  }));
}

function sweepFacts(decided: readonly Decided[], team: PerSide<string>): Fact[] {
  const facts: Fact[] = [];
  const count = decided.length;
  const all = count === 2 ? "both" : `all ${count}`;
  for (const side of SIDES) {
    if (count >= 2 && decided.every(({ series, winner }) => series.games[0]?.winner === side && winner !== side)) {
      facts.push({ side, text: `${team[side]} has won Game 1 in ${all} series and still lost ${all}.` });
    }
    const comebacks = decided.filter(({ series, winner }) =>
      winner === side && series.games[0]?.winner === other(side)).length;
    if (comebacks > 0) {
      facts.push({ side, text: `${team[side]} has come back from a Game 1 loss to win ${comebacks} series.` });
    }
  }
  if (count >= 2 && decided.every(({ series }) => series.games.length === series.bestOf)) {
    const lengths = new Set(decided.map(({ series }) => series.bestOf));
    const distance = lengths.size === 1 ? `all ${[...lengths].join("")} games` : "the full distance";
    facts.push({ side: null, text: `Nobody has been swept. ${count === 2 ? "Both" : `All ${count}`} series went ${distance}.` });
  }
  return facts;
}

function scoreFacts(games: readonly ScoredGame[], team: PerSide<string>): Fact[] {
  const [first, ...rest] = games;
  if (!first || rest.length === 0) return [];
  const closest = rest.reduce((a, b) => (b.margin < a.margin ? b : a), first);
  const biggest = rest.reduce((a, b) => (b.margin > a.margin ? b : a), first);
  const facts: Fact[] = [
    { side: closest.winner, text: `No recorded game has been closer than ${team[closest.winner]}’s ${closest.score} win in ${closest.where}.` },
  ];
  if (biggest.margin > closest.margin) {
    facts.push({ side: biggest.winner, text: `No recorded win has been bigger than ${team[biggest.winner]}’s ${biggest.score} in ${biggest.where}.` });
  }
  return facts;
}

function playerFacts(data: Rivalry): Fact[] {
  const facts: Fact[] = [];
  if (data.series.length >= 2) {
    const regulars = data.players.filter((p) =>
      data.series.every((s) => SIDES.some((side) => s.roster[side].includes(p.id))));
    if (regulars.length > 0) {
      facts.push({ side: null, text: `${joinNames(regulars.map(fullName))} ${regulars.length === 1 ? "has" : "have"} played in every series.` });
    }
  }
  const worn = (side: Side) =>
    new Set(data.players.flatMap((p) => (p.team === side && p.number !== null ? [p.number] : [])));
  const heritage = worn("heritage");
  const shared = [...worn("glen")].filter((n) => heritage.has(n)).sort((a, b) => a - b);
  if (shared.length > 0) {
    facts.push({ side: null, text: `Both teams have a ${joinNames(shared.map((n) => `#${n}`))}.` });
  }
  return facts;
}

export function trivia(data: Rivalry): Fact[] {
  const team: PerSide<string> = { glen: data.teams.glen.name, heritage: data.teams.heritage.name };
  const decided = data.series.flatMap((series) => {
    const { winner } = seriesResult(series);
    return winner ? [{ series, winner }] : [];
  });
  return [...sweepFacts(decided, team), ...scoreFacts(scoredGames(data), team), ...playerFacts(data)];
}
