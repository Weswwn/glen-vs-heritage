import { createHoverCard } from "./hovercard.ts";
import type { AttachCard } from "./hovercard.ts";
import { teamIcon } from "./icons.ts";
import { scoreboardNumber } from "./motion.ts";
import { parseRivalry } from "./parse.ts";
import { fullName, other, playerRecords, seriesResult, summarize } from "./stats.ts";
import type { PlayerRecord, Summary } from "./stats.ts";
import { trivia } from "./trivia.ts";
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
  const numbers = { glen: scoreboardNumber(sum.series.glen), heritage: scoreboardNumber(sum.series.heritage) };
  const half = (side: Side) =>
    el("div", `half ${side}`,
      el("div", "",
        el("h2", "", data.teams[side].name),
        el("p", "school", data.teams[side].school)),
      el("div", "",
        el("p", "tally", ...numbers[side].nodes),
        el("p", "unit", `series ${sum.series[side] === 1 ? "win" : "wins"}`)));
  byId("court").replaceChildren(
    el("h1", "", `${data.teams.glen.name} vs ${data.teams.heritage.name}`),
    ...SIDES.map(half));
  for (const side of SIDES) numbers[side].play();
}

function renderHeadline(data: Rivalry, sum: Summary): HTMLElement {
  if (!sum.holder) return el("p", "lede", "No series decided yet.");
  const { name } = data.teams[sum.holder];
  // Two in a row is "back to back", three is "back to back to back", and so on.
  const claim = sum.streak > 1
    ? `has won ${sum.streak} straight series and are the ${Array<string>(sum.streak).fill("back").join(" to ")} champions`
    : "won the last series and are the reigning champions";
  return el("p", "lede",
    teamIcon(sum.holder, `icon badge ${sum.holder}`),
    `${name} ${claim}.`);
}

function renderLineup(
  side: Side, series: Series, data: Rivalry, records: readonly PlayerRecord[], attachCard: AttachCard,
): HTMLElement {
  const names = series.roster[side].flatMap((id) => {
    const player = records.find((p) => p.id === id);
    if (!player) return [];
    const name = el("button", "name", fullName(player));
    name.type = "button";
    attachCard(name, () => renderCard(player));
    return [el("li", "", name)];
  });
  return el("div", `side ${side}-side`,
    el("p", `team ${side}`, teamIcon(side), data.teams[side].name),
    el("ul", "", ...names));
}

function renderSeries(
  series: Series, data: Rivalry, records: readonly PlayerRecord[], attachCard: AttachCard,
): HTMLElement {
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
        el("b", "", teamIcon(won), teams[won].name),
        el("span", "", score ? `${score[won]}–${score[other(won)]}` : "N/A")));
  }));
  games.style.setProperty("--count", String(series.games.length || 1));

  const lineups = SIDES.filter((side) => series.roster[side].length > 0)
    .map((side) => renderLineup(side, series, data, records, attachCard));
  const where = [series.date, series.location].filter((x) => x !== null).join(", ");

  return el("article", "series",
    el("div", "",
      el("h3", "", series.name),
      el("p", "result", winner ? teamIcon(winner, `icon badge ${winner}`) : null, result),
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
  b.seriesWon - a.seriesWon || a.seriesLost - b.seriesLost || b.points - a.points || fullName(a).localeCompare(fullName(b));

function renderPortrait(p: PlayerRecord): HTMLElement {
  if (!p.photo) {
    const initials = el("div", "portrait initials", `${p.firstName.charAt(0)}${p.lastName.charAt(0)}`);
    initials.setAttribute("aria-hidden", "true");
    return initials;
  }
  const img = el("img", "portrait");
  img.loading = "lazy";
  img.width = 280;
  img.height = 320;
  img.alt = ""; // The name is right below it.
  img.src = `photos/${p.photo}`;
  return img;
}

function renderCard(p: PlayerRecord): HTMLElement {
  return el("div", `card ${p.team}`,
    renderPortrait(p),
    el("div", "plate",
      el("h4", "", el("span", "first", p.firstName), " ", el("span", "last", p.lastName)),
      p.nickname === null ? null : el("p", "nickname", `“${p.nickname}”`),
      p.number === null ? null : el("p", "number", `#${p.number}`),
      el("p", "record", `${p.seriesWon}–${p.seriesLost} in series`),
      p.scoredGames > 0 ? el("p", "", `${(p.points / p.scoredGames).toFixed(1)} points a game`) : null,
      ...p.history.map((h) => el("p", "", h.name))));
}

function renderCardBack(p: PlayerRecord): HTMLElement {
  const played = p.gamesWon + p.gamesLost;
  const stat = (label: string, value: string) => el("div", "", el("dt", "", label), el("dd", "", value));
  return el("div", `card back ${p.team}`,
    el("p", "back-name", fullName(p)),
    el("dl", "",
      stat("Series", `${p.seriesWon}–${p.seriesLost}`),
      stat("Games", `${p.gamesWon}–${p.gamesLost}`),
      stat("Games won", played > 0 ? `${Math.round((p.gamesWon / played) * 100)}%` : "N/A"),
      p.scoredGames > 0 ? stat("Points a game", (p.points / p.scoredGames).toFixed(1)) : null),
    el("ul", "", ...p.history.map((h) =>
      el("li", "", h.name, el("b", "", h.result === "in progress" ? "In progress" : `${h.result === "won" ? "Won" : "Lost"} ${h.won}–${h.lost}`)))),
    p.awards.length > 0
      ? el("div", "honours", ...p.awards.map((a) => el("p", "", el("b", "", a.title), a.series)))
      : null);
}

// The button covers the card, so the text underneath stays readable to screen readers.
function renderFlipCard(p: PlayerRecord): HTMLElement {
  const front = renderCard(p);
  const back = renderCardBack(p);
  back.inert = true;
  const button = el("button", "flip");
  button.type = "button";
  button.setAttribute("aria-label", `Flip ${fullName(p)}’s card`);
  button.setAttribute("aria-pressed", "false");
  const slot = el("li", "slot", el("div", "flipper", front, back), button);
  button.addEventListener("click", () => {
    const flipped = slot.classList.toggle("flipped");
    front.inert = flipped;
    back.inert = !flipped;
    button.setAttribute("aria-pressed", String(flipped));
  });
  return slot;
}

function renderAwards(data: Rivalry, records: readonly PlayerRecord[]): HTMLElement | null {
  const awards = [...data.series].reverse().flatMap((s) => s.awards.flatMap((a) => {
    const player = records.find((p) => p.id === a.player);
    if (!player) return [];
    return [el("li", "award",
      renderPortrait(player),
      el("div", "",
        el("p", "award-series", s.name),
        el("h3", "", a.title),
        el("p", "award-winner", fullName(player)),
        a.note === null ? null : el("p", "note", a.note)))];
  }));
  if (awards.length === 0) return null;
  return el("section", "", el("h2", "", "Awards"), el("ul", "awards", ...awards));
}

function renderTrivia(data: Rivalry): HTMLElement | null {
  const facts = trivia(data);
  if (facts.length === 0) return null;
  return el("section", "",
    el("h2", "", "Rivalry trivia"),
    el("ul", "facts", ...facts.map(({ side, text }) => {
      const mark = side ? teamIcon(side, `icon badge ${side}`) : el("span", "badge both");
      return el("li", "", mark, el("p", "", text));
    })));
}

function renderRoster(data: Rivalry, records: readonly PlayerRecord[]): HTMLElement {
  const group = (side: Side) => {
    const players = records.filter((p) => p.team === side);
    return el("div", "squad",
      el("h3", "", data.teams[side].name),
      players.length > 0 ? el("ul", "cards", ...players.map((p) => renderFlipCard(p))) : el("p", "note", "No players added yet."));
  };
  const section = el("section", "", el("h2", "", "The roster"),
    el("p", "note hint", "Tap a card to flip it."), ...SIDES.map(group));
  section.id = "roster";
  return section;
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
    const records = playerRecords(data).sort(byRecord);
    const attachCard = createHoverCard();
    renderCourt(data, sum);
    const sections = [
      renderHeadline(data, sum),
      el("section", "", el("h2", "", "Every series"),
        ...[...data.series].reverse().map((s) => renderSeries(s, data, records, attachCard))),
      renderAwards(data, records),
      renderNumbers(data, sum),
      renderTrivia(data),
      renderRoster(data, records),
    ];
    main.replaceChildren(...sections.filter((s) => s !== null));
  } catch (err: unknown) {
    console.error(err);
    main.replaceChildren(el("p", "note", "The record could not be loaded. Check data/rivalry.json for a typing mistake, then reload."));
  }
}

void start();
