import { parseRivalry } from "./parse.ts";
import { other, playerRecords, seriesResult, summarize } from "./stats.ts";
import type { PlayerRecord, Summary } from "./stats.ts";
import { SIDES } from "./types.ts";
import type { PerSide, Rivalry, Series, Side } from "./types.ts";

type Child = Node | string | null;

// Tiny element builder. Text always goes in as text, never as HTML.
function el<K extends keyof HTMLElementTagNameMap>(
  tag: K, className: string, ...children: readonly Child[]
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (className) node.className = className;
  node.append(...children.filter((c) => c !== null));
  return node;
}

function byId(id: string): HTMLElement {
  const node = document.getElementById(id);
  if (!node) throw new Error(`index.html has no #${id}`);
  return node;
}

const plural = (n: number, one: string): string => `${n} ${n === 1 ? one : `${one}s`}`;

function renderCourt(data: Rivalry, sum: Summary): void {
  const half = (side: Side) =>
    el("div", `half ${side}`,
      el("div", "",
        el("h2", "", data.teams[side].name),
        el("p", "school", data.teams[side].school)),
      el("div", "",
        el("p", "tally", String(sum.series[side])),
        el("p", "unit", `series ${sum.series[side] === 1 ? "win" : "wins"}`)));
  byId("court").replaceChildren(
    el("h1", "", `${data.teams.glen.name} vs ${data.teams.heritage.name}`),
    ...SIDES.map(half));
}

function headline(data: Rivalry, sum: Summary): string {
  if (!sum.holder) return "No series decided yet.";
  const { name } = data.teams[sum.holder];
  const run = sum.streak > 1 ? `has won ${sum.streak} straight series` : "won the last series";
  return `${name} ${run} and holds the bragging rights.`;
}

function renderSeries(series: Series, data: Rivalry): HTMLElement {
  const { wins, winner } = seriesResult(series);
  const { teams } = data;
  const result = winner
    ? `${teams[winner].name} won ${wins[winner]}–${wins[other(winner)]}`
    : `In progress, ${teams.glen.name} ${wins.glen}, ${teams.heritage.name} ${wins.heritage}`;

  const games = el("ol", "games", ...series.games.map(({ winner: won, score }, i) => {
    const label = el("span", "", `Game ${i + 1}`);
    if (!won) return el("li", "game open", label, el("span", "", "Not played"));
    return el("li", `game ${won}`,
      label,
      el("div", "",
        el("b", "", teams[won].name),
        el("span", "", score ? `${score[won]}–${score[other(won)]}` : "No score yet")));
  }));
  games.style.setProperty("--count", String(series.games.length || 1));

  const names = new Map(data.players.map((p) => [p.id, p.name]));
  const lineups = SIDES.filter((side) => series.roster[side].length > 0)
    .map((side) => el("p", "",
      `${teams[side].name}: ${series.roster[side].map((id) => names.get(id) ?? id).join(", ")}`));
  const where = [series.date, series.location].filter((x) => x !== null).join(", ");

  return el("article", "series",
    el("div", "",
      el("h3", "", series.name),
      el("p", "result", result),
      where ? el("p", "note", where) : null),
    games,
    lineups.length > 0 ? el("div", "lineup", ...lineups) : null);
}

function renderNumbers(data: Rivalry, sum: Summary): HTMLElement {
  const row = (label: string, pair: PerSide<number>) => {
    const heading = el("th", "", label);
    heading.scope = "row";
    return el("tr", "", heading,
      ...SIDES.map((side) => el("td", pair[side] < pair[other(side)] ? "behind" : "", String(pair[side]))));
  };
  const rows = [row("Total games won", sum.games)];
  sum.byGame.forEach((pair, i) => {
    if (pair.glen + pair.heritage > 0) rows.push(row(`Game ${i + 1} wins`, pair));
  });
  if (sum.scoredGames > 0) rows.push(row(`Points in ${plural(sum.scoredGames, "scored game")}`, sum.points));

  return el("section", "",
    el("h2", "", "Head to head"),
    el("table", "",
      el("thead", "", el("tr", "", el("th", "", "Record"), ...SIDES.map((s) => el("th", "", data.teams[s].name)))),
      el("tbody", "", ...rows)));
}

const byRecord = (a: PlayerRecord, b: PlayerRecord): number =>
  b.seriesWon - a.seriesWon || a.seriesLost - b.seriesLost || b.points - a.points || a.name.localeCompare(b.name);

function renderPlayers(data: Rivalry): HTMLElement {
  const records = playerRecords(data).sort(byRecord);
  const line = (p: PlayerRecord) => {
    const bits = [`${p.seriesWon}–${p.seriesLost} in series`];
    if (p.scoredGames > 0) bits.push(`${(p.points / p.scoredGames).toFixed(1)} points a game`);
    return el("li", "", el("span", "", p.name), el("span", "", bits.join(", ")));
  };
  const column = (side: Side) => {
    const players = records.filter((p) => p.team === side);
    return el("div", "",
      el("h3", side, data.teams[side].name),
      players.length > 0 ? el("ul", "", ...players.map(line)) : el("p", "note", "No players added yet."));
  };
  return el("section", "", el("h2", "", "Players"), el("div", "rosters", ...SIDES.map(column)));
}

async function load(): Promise<Rivalry> {
  const res = await fetch("data/rivalry.json", { cache: "no-cache" });
  if (!res.ok) throw new Error(`rivalry.json returned ${res.status}`);
  const raw: unknown = await res.json();
  const result = parseRivalry(raw);
  if (!result.ok) throw new Error(`rivalry.json has problems:\n${result.problems.join("\n")}`);
  return result.data;
}

async function start(): Promise<void> {
  const main = byId("main");
  try {
    const data = await load();
    const sum = summarize(data);
    renderCourt(data, sum);
    main.replaceChildren(
      el("p", "lede", headline(data, sum)),
      el("section", "", el("h2", "", "Every series"),
        ...[...data.series].reverse().map((s) => renderSeries(s, data))),
      renderNumbers(data, sum),
      renderPlayers(data));
  } catch (err: unknown) {
    console.error(err);
    main.replaceChildren(el("p", "note", "The record could not be loaded. Check data/rivalry.json for a typing mistake, then reload."));
  }
}

void start();
