// Turns untyped JSON into a Rivalry. TypeScript cannot check a file loaded at
// runtime, so nothing gets past here unless its shape and values are right.
import { SIDES } from "./types.ts";
import type { Award, Game, Injury, PerSide, Player, Rivalry, Series, Side, Team } from "./types.ts";

export type ParseResult =
  | { readonly ok: true; readonly data: Rivalry }
  | { readonly ok: false; readonly problems: readonly string[] };

type Fields = Readonly<Record<string, unknown>>;

const isObject = (v: unknown): v is Fields =>
  typeof v === "object" && v !== null && !Array.isArray(v);
const isSide = (v: unknown): v is Side => SIDES.some((side) => side === v);
const isCount = (v: unknown): v is number =>
  typeof v === "number" && Number.isInteger(v) && v >= 0;

export function parseRivalry(raw: unknown): ParseResult {
  const problems: string[] = [];

  // Each reader reports a problem and returns a harmless stand-in, so one run
  // lists every mistake. The stand-ins are never returned to the caller.
  const report = <T>(problem: string, standIn: T): T => {
    problems.push(problem);
    return standIn;
  };
  const object = (v: unknown, where: string): Fields =>
    isObject(v) ? v : report(`${where} must be an object`, {});
  const list = (v: unknown, where: string): readonly unknown[] =>
    Array.isArray(v) ? v : report(`${where} must be a list`, []);
  const text = (v: unknown, where: string): string =>
    typeof v === "string" && v.trim() !== "" ? v : report(`${where} must be text`, "");
  const optionalText = (v: unknown, where: string): string | null =>
    v === null || v === undefined ? null : text(v, where);
  const count = (v: unknown, where: string): number =>
    isCount(v) ? v : report(`${where} must be a whole number`, 0);
  const optionalDate = (v: unknown, where: string): string | null => {
    const date = optionalText(v, where);
    if (date === null) return null;
    const day = /^\d{4}-\d{2}$/.test(date) ? `${date}-01` : date;
    const time = new Date(`${day}T00:00:00Z`);
    const real = !Number.isNaN(time.getTime()) && time.toISOString().slice(0, 10) === day;
    return real ? date : report(`${where} must be a real date like 2026-07-18, or a month like 2026-07`, null);
  };
  const optionalCount = (v: unknown, where: string): number | null =>
    v === null || v === undefined ? null : count(v, where);
  const side = (v: unknown, where: string): Side =>
    isSide(v) ? v : report(`${where} must be "glen" or "heritage"`, "glen");
  const perSide = <T>(v: unknown, where: string, read: (v: unknown, where: string) => T): PerSide<T> => {
    const o = object(v, where);
    return {
      glen: read(o["glen"], `${where}, glen`),
      heritage: read(o["heritage"], `${where}, heritage`),
    };
  };

  const team = (v: unknown, where: string): Team => {
    const o = object(v, where);
    return { name: text(o["name"], `${where} name`), school: text(o["school"], `${where} school`) };
  };

  const playerIds = new Set<string>();
  const player = (v: unknown, i: number): Player => {
    const where = `Player ${i + 1}`;
    const o = object(v, where);
    const id = text(o["id"], `${where} id`);
    if (playerIds.has(id)) problems.push(`Player id "${id}" is used twice`);
    playerIds.add(id);
    const photo = optionalText(o["photo"], `${where} photo`);
    if (photo && !/^[a-z0-9-]+\.(jpg|png|webp)$/.test(photo)) {
      problems.push(`${where} photo must be a file name like sam.jpg`);
    }
    return {
      id,
      firstName: text(o["firstName"], `${where} firstName`),
      lastName: text(o["lastName"], `${where} lastName`),
      nickname: optionalText(o["nickname"], `${where} nickname`),
      number: optionalCount(o["number"], `${where} number`),
      team: side(o["team"], `${where} team`),
      photo,
    };
  };

  const game = (v: unknown, where: string, rostered: ReadonlySet<string>): Game => {
    const o = object(v, where);
    const named = o["winner"] == null ? null : side(o["winner"], `${where} winner`);
    const score = o["score"] == null ? null : perSide(o["score"], `${where} score`, count);

    let winner = named;
    if (score) {
      winner = score.glen > score.heritage ? "glen" : "heritage";
      if (score.glen === score.heritage) problems.push(`${where}: the score is tied`);
      else if (named && named !== winner) problems.push(`${where}: the winner does not match the score`);
    }

    const points = new Map<string, number>();
    if (o["points"] != null) {
      for (const [id, pts] of Object.entries(object(o["points"], `${where} points`))) {
        if (!rostered.has(id)) problems.push(`${where}: "${id}" has points but is not on the roster`);
        points.set(id, count(pts, `${where}: points for "${id}"`));
      }
    }
    return { winner, score, points };
  };

  const award = (v: unknown, where: string, rostered: ReadonlySet<string>): Award => {
    const o = object(v, where);
    const id = text(o["player"], `${where} player`);
    if (!rostered.has(id)) problems.push(`${where}: "${id}" is not on the roster`);
    return { title: text(o["title"], `${where} title`), player: id, note: optionalText(o["note"], `${where} note`) };
  };

  const injury = (v: unknown, where: string): Injury => {
    const o = object(v, where);
    const id = text(o["player"], `${where} player`);
    if (!playerIds.has(id)) problems.push(`${where}: "${id}" is not in the players list`);
    return { player: id, note: optionalText(o["note"], `${where} note`) };
  };

  const seriesIds = new Set<string>();
  const oneSeries = (v: unknown, i: number): Series => {
    const o = object(v, `Series ${i + 1}`);
    const id = text(o["id"], `Series ${i + 1} id`);
    const name = text(o["name"], `Series ${i + 1} name`);
    const where = name || `Series ${i + 1}`;
    if (seriesIds.has(id)) problems.push(`Series id "${id}" is used twice`);
    seriesIds.add(id);

    const bestOf = count(o["bestOf"], `${where}: bestOf`);
    if (bestOf % 2 !== 1) problems.push(`${where}: bestOf must be an odd number`);

    const roster = perSide(o["roster"], `${where} roster`, (ids, at) =>
      list(ids, at).map((x) => text(x, `${at}: each player id`)));
    const everyone = [...roster.glen, ...roster.heritage];
    const rostered = new Set(everyone);
    if (rostered.size !== everyone.length) problems.push(`${where}: a player is on the roster twice`);
    for (const x of rostered) {
      if (!playerIds.has(x)) problems.push(`${where}: "${x}" is not in the players list`);
    }

    const games = list(o["games"], `${where} games`).map((g, n) =>
      game(g, `${where}, game ${n + 1}`, rostered));
    if (games.length > bestOf) problems.push(`${where}: more games than bestOf allows`);

    const awards = o["awards"] == null ? [] : list(o["awards"], `${where} awards`).map((a, n) =>
      award(a, `${where}, award ${n + 1}`, rostered));

    const injured = o["injured"] == null ? [] : list(o["injured"], `${where} injured`).map((x, n) =>
      injury(x, `${where}, injury ${n + 1}`));

    return {
      id, name, bestOf, roster, games, awards, injured,
      date: optionalDate(o["date"], `${where} date`),
      location: optionalText(o["location"], `${where} location`),
    };
  };

  const root = object(raw, "rivalry.json");
  const data: Rivalry = {
    teams: perSide(root["teams"], "teams", team),
    players: list(root["players"], "players").map(player),
    series: list(root["series"], "series").map(oneSeries),
  };
  return problems.length === 0 ? { ok: true, data } : { ok: false, problems };
}
