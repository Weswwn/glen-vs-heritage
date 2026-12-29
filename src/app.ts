import { playArenaIntro } from "./arena.ts";
import { browserStore, supabaseStore } from "./comment-store.ts";
import { createComments } from "./comments.ts";
import { supabase } from "./config.ts";
import { el, renderPortrait } from "./dom.ts";
import { drought, elapsed, when } from "./drought.ts";
import { createHoverCard } from "./hovercard.ts";
import type { AttachCard } from "./hovercard.ts";
import { teamIcon } from "./icons.ts";
import { rain, reducedMotion, scoreboardNumber } from "./motion.ts";
import { parseRivalry } from "./parse.ts";
import { fullName, other, playerRecords, seriesResult, summarize } from "./stats.ts";
import type { PlayerRecord, Summary } from "./stats.ts";
import { trivia } from "./trivia.ts";
import { SIDES } from "./types.ts";
import type { PerSide, Rivalry, Series, Side } from "./types.ts";

function byId(id: string): HTMLElement {
  const node = document.getElementById(id);
  if (!node) throw new Error(`index.html has no #${id}`);
  return node;
}

const plural = (n: number, one: string): string => `${n} ${n === 1 ? one : `${one}s`}`;

function renderCourt(data: Rivalry, sum: Summary, records: readonly PlayerRecord[]): void {
  const numbers = { glen: scoreboardNumber(sum.series.glen), heritage: scoreboardNumber(sum.series.heritage) };
  const half = (side: Side) =>
    el("div", `half ${side}`,
      el("div", "",
        el("h2", "", data.teams[side].name),
        el("p", "school", data.teams[side].school)),
      el("div", "",
        el("p", "tally", ...numbers[side].nodes),
        el("p", "unit", `series ${sum.series[side] === 1 ? "win" : "wins"}`)));
  const play = el("button", "play");
  play.type = "button";
  play.title = "Play the lineup intro";
  play.setAttribute("aria-label", "Play the lineup intro");
  play.addEventListener("click", () => { playArenaIntro(data, sum, records); });
  byId("court").replaceChildren(
    el("h1", "", `${data.teams.glen.name} vs ${data.teams.heritage.name}`),
    ...SIDES.map(half),
    play);
  for (const side of SIDES) numbers[side].play();
}

function renderHeadline(data: Rivalry, sum: Summary): HTMLElement {
  const { holder } = sum;
  if (!holder) return el("p", "lede", "No series decided yet.");
  const { name } = data.teams[holder];
  // Two in a row is "back to back", three is "back to back to back", and so on.
  const claim = sum.streak > 1
    ? `has won ${sum.streak} straight series and are the ${Array<string>(sum.streak).fill("back").join(" to ")} champions`
    : "won the last series and are the reigning champions";
  const content = [teamIcon(holder, `icon badge ${holder}`), `${name} ${claim}.`];
  if (reducedMotion()) return el("p", "lede", ...content);
  const button = el("button", "", ...content);
  button.type = "button";
  button.title = "Celebrate";
  button.addEventListener("click", () => { rain(holder); });
  return el("p", "lede", button);
}

function dateLabel(date: string): string {
  const { start, exact } = when(date);
  return exact
    ? start.toLocaleDateString("en-CA", { dateStyle: "long" })
    : `Around ${start.toLocaleDateString("en-CA", { month: "long", year: "numeric" })}`;
}

/** A player's name that shows their card on hover, focus or tap. */
function renderName(player: PlayerRecord, attachCard: AttachCard): HTMLElement {
  const name = el("button", "name", fullName(player));
  name.type = "button";
  attachCard(name, () => renderCard(player));
  return name;
}

function renderInjured(series: Series, records: readonly PlayerRecord[], attachCard: AttachCard): HTMLElement {
  const names = series.injured.flatMap(({ player: id, note }) => {
    const player = records.find((p) => p.id === id);
    if (!player) return [];
    return [el("li", `${player.team}-side`, renderName(player, attachCard), note === null ? null : el("span", "injury-note", note))];
  });
  return el("div", "side",
    el("p", "team injured", el("span", "cross"), "Injured"),
    names.length > 0 ? el("ul", "", ...names) : el("p", "nobody", "Nobody"));
}

function renderLineup(
  side: Side, series: Series, data: Rivalry, records: readonly PlayerRecord[], attachCard: AttachCard,
): HTMLElement {
  const names = series.roster[side].flatMap((id) => {
    const player = records.find((p) => p.id === id);
    return player ? [el("li", "", renderName(player, attachCard))] : [];
  });
  return el("div", `side ${side}-side`,
    el("p", `team ${side}`, teamIcon(side), data.teams[side].name),
    el("ul", "", ...names));
}

function renderSeries(
  series: Series, data: Rivalry, records: readonly PlayerRecord[], attachCard: AttachCard, talk: HTMLElement,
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
  const where = [series.date === null ? null : dateLabel(series.date), series.location].filter((x) => x !== null).join(", ");

  return el("article", "series",
    el("div", "",
      el("h3", "", series.name),
      el("p", "result", winner ? teamIcon(winner, `icon badge ${winner}`) : null, result),
      where ? el("p", "note", where) : null),
    games,
    el("div", "lineup", ...lineups, renderInjured(series, records, attachCard)),
    talk);
}

function renderDrought(data: Rivalry): HTMLElement | null {
  const dry = drought(data);
  if (!dry) return null;
  const { name } = data.teams[dry.side];
  const story = dry.lastWin === null
    ? `${name} has never won a series. ${plural(dry.lost, "attempt")} so far.`
    : `${name} last won in ${dry.lastWin}, and has lost ${dry.lost} series since.`;

  const unit = (label: string) => {
    const value = el("b", "", "0");
    return { value, node: el("div", "", value, el("span", "", label)) };
  };
  let clock: HTMLElement;
  const since = dry.since === null ? null : when(dry.since);
  if (since === null) {
    const lost = unit("series lost in a row");
    lost.value.textContent = String(dry.lost);
    clock = el("div", "clock", lost.node);
  } else if (!since.exact) {
    const days = unit("days, give or take");
    days.value.textContent = String(elapsed(since.start, new Date()).days);
    clock = el("div", "clock", days.node);
  } else {
    const units = { days: unit("days"), hours: unit("hours"), minutes: unit("minutes"), seconds: unit("seconds") };
    const tick = () => {
      const now = elapsed(since.start, new Date());
      units.days.value.textContent = String(now.days);
      units.hours.value.textContent = String(now.hours).padStart(2, "0");
      units.minutes.value.textContent = String(now.minutes).padStart(2, "0");
      units.seconds.value.textContent = String(now.seconds).padStart(2, "0");
    };
    tick();
    setInterval(tick, 1000);
    clock = el("div", "clock", ...Object.values(units).map((u) => u.node));
    clock.setAttribute("role", "timer");
  }
  return el("section", "",
    el("div", `drought ${dry.side}`,
      el("div", "", el("h2", "", teamIcon(dry.side), `${name} drought clock`), el("p", "", story)),
      clock));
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

function renderCard(p: PlayerRecord, top: HTMLElement = renderPortrait(p)): HTMLElement {
  return el("div", `card ${p.team}`,
    top,
    el("div", "plate",
      el("h4", "", el("span", "first", p.firstName), " ", el("span", "last", p.lastName)),
      p.nickname === null ? null : el("p", "nickname", `“${p.nickname}”`),
      p.number === null ? null : el("p", "number", `#${p.number}`),
      el("p", "record", `${p.seriesWon}–${p.seriesLost} in series`),
      p.scoredGames > 0 ? el("p", "", `${(p.points / p.scoredGames).toFixed(1)} points a game`) : null,
      ...p.history.map((h) => el("p", "", h.name))));
}

function renderStats(p: PlayerRecord): HTMLElement {
  const played = p.gamesWon + p.gamesLost;
  const stat = (label: string, value: string) => el("div", "", el("dt", "", label), el("dd", "", value));
  const outcome = { won: "Won", lost: "Lost", "in progress": "Playing" } as const;
  return el("div", `stats ${p.team}-side`,
    el("dl", "",
      stat("Games", `${p.gamesWon}–${p.gamesLost}`),
      stat("Games won", played > 0 ? `${Math.round((p.gamesWon / played) * 100)}%` : "N/A"),
      p.scoredGames > 0 ? stat("Points a game", (p.points / p.scoredGames).toFixed(1)) : null,
      ...p.history.map((h) => stat(h.name, `${outcome[h.result]} ${h.won}–${h.lost}`)),
      ...p.injuries.map((name) => stat(name, "Injured"))),
    ...p.awards.map((a) => el("p", "", el("b", "", a.title), a.series)));
}

// Shows the photo, and swaps it for stats when tapped. The button covers the
// card, so the text underneath stays readable to screen readers.
function renderPlayer(p: PlayerRecord): HTMLElement {
  const stats = renderStats(p);
  stats.inert = true;
  const button = el("button", "toggle");
  button.type = "button";
  button.setAttribute("aria-label", `Stats for ${fullName(p)}`);
  button.setAttribute("aria-pressed", "false");
  const slot = el("li", "slot", renderCard(p, el("div", "face", renderPortrait(p), stats)), button);
  button.addEventListener("click", () => {
    const showing = slot.classList.toggle("showing-stats");
    stats.inert = !showing;
    button.setAttribute("aria-pressed", String(showing));
  });
  return slot;
}

function renderAwards(data: Rivalry, records: readonly PlayerRecord[]): HTMLElement | null {
  const seasons = [...data.series].reverse().flatMap((s) => {
    const awards = s.awards.flatMap((a) => {
      const player = records.find((p) => p.id === a.player);
      if (!player) return [];
      return [el("li", "award",
        renderPortrait(player),
        el("div", "",
          el("h4", "", a.title),
          el("p", "award-winner", fullName(player)),
          a.note === null ? null : el("p", "note", a.note)))];
    });
    return awards.length > 0 ? [el("div", "season", el("h3", "", s.name), el("ul", "awards", ...awards))] : [];
  });
  return seasons.length > 0 ? el("section", "", el("h2", "", "Awards"), ...seasons) : null;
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
      players.length > 0 ? el("ul", "cards", ...players.map((p) => renderPlayer(p))) : el("p", "note", "No players added yet."));
  };
  const section = el("section", "", el("h2", "", "The roster"),
    el("p", "note hint", "Tap a player to see their stats."), ...SIDES.map(group));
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
    const renderComments = createComments(data.teams, supabase ? supabaseStore(supabase) : browserStore(localStorage));
    renderCourt(data, sum, records);
    const sections = [
      renderHeadline(data, sum),
      renderDrought(data),
      el("section", "", el("h2", "", "Every series"),
        ...[...data.series].reverse().map((s, i) => renderSeries(s, data, records, attachCard, renderComments(s, i === 0)))),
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
