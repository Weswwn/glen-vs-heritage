import { SIDES, other, gameWinner, seriesResult, summarize, playerRecords } from "./stats.js";

// Tiny element builder. Text always goes in as text, never as HTML.
function el(tag, className, ...children) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  node.append(...children.filter((c) => c !== null && c !== undefined && c !== false));
  return node;
}
const plural = (n, one, many = one + "s") => `${n} ${n === 1 ? one : many}`;

function renderCourt(data, sum) {
  const half = (side) =>
    el("div", `half ${side}`,
      el("div", "",
        el("h2", "", data.teams[side].name),
        el("p", "school", data.teams[side].school)),
      el("div", "",
        el("p", "tally", String(sum.series[side])),
        el("p", "unit", `series ${sum.series[side] === 1 ? "win" : "wins"}`)));
  document.getElementById("court").replaceChildren(
    el("h1", "", `${data.teams.glen.name} vs ${data.teams.heritage.name}`),
    ...SIDES.map(half));
}

function headline(data, sum) {
  if (!sum.holder) return "No series decided yet.";
  const name = data.teams[sum.holder].name;
  const run = sum.streak > 1 ? `has won ${sum.streak} straight series` : "won the last series";
  return `${name} ${run} and holds the bragging rights.`;
}

function renderSeries(series, data) {
  const { wins, winner } = seriesResult(series);
  const names = data.teams;
  const score = (side) => `${wins[side]}–${wins[other(side)]}`;
  const result = winner
    ? `${names[winner].name} won ${score(winner)}`
    : `In progress, ${names.glen.name} ${wins.glen}, ${names.heritage.name} ${wins.heritage}`;

  const games = el("ol", "games", ...series.games.map((game, i) => {
    const won = gameWinner(game);
    if (!won) return el("li", "game open", el("span", "", `Game ${i + 1}`), el("span", "", "Not played"));
    return el("li", `game ${won}`,
      el("span", "", `Game ${i + 1}`),
      el("div", "",
        el("b", "", names[won].name),
        el("span", "", game.score
          ? `${game.score[won]}–${game.score[other(won)]}`
          : "No score yet")));
  }));
  games.style.setProperty("--count", series.games.length || 1);

  const playerName = (id) => data.players.find((p) => p.id === id)?.name ?? id;
  const lineups = SIDES.filter((side) => series.roster[side].length)
    .map((side) => el("p", "", `${names[side].name}: ${series.roster[side].map(playerName).join(", ")}`));
  const where = [series.date, series.location].filter(Boolean).join(", ");

  return el("article", "series",
    el("div", "", el("h3", "", series.name), el("p", "result", result), where && el("p", "note", where)),
    games,
    lineups.length > 0 && el("div", "lineup", ...lineups));
}

function renderNumbers(data, sum) {
  const row = (label, pair) =>
    el("tr", "",
      Object.assign(el("th", "", label), { scope: "row" }),
      ...SIDES.map((side) => el("td", pair[side] < pair[other(side)] ? "behind" : "", String(pair[side]))));
  const rows = [row("Total games won", sum.games)];
  sum.byGame.forEach((pair, i) => pair && rows.push(row(`Game ${i + 1} wins`, pair)));
  if (sum.scoredGames) rows.push(row(`Points in ${plural(sum.scoredGames, "scored game")}`, sum.points));

  return el("section", "",
    el("h2", "", "Head to head"),
    el("table", "",
      el("thead", "", el("tr", "", el("th", "", "Record"), ...SIDES.map((s) => el("th", "", data.teams[s].name)))),
      el("tbody", "", ...rows)));
}

function renderPlayers(data) {
  const records = playerRecords(data);
  const line = (p) => {
    const bits = [`${p.seriesWon}–${p.seriesLost} in series`];
    if (p.scoredGames) bits.push(`${(p.points / p.scoredGames).toFixed(1)} points a game`);
    return el("li", "", el("span", "", p.name), el("span", "", bits.join(", ")));
  };
  const column = (side) => {
    const list = records.filter((p) => p.team === side)
      .sort((a, b) => b.seriesWon - a.seriesWon || a.seriesLost - b.seriesLost || b.points - a.points || a.name.localeCompare(b.name));
    return el("div", "",
      el("h3", side, data.teams[side].name),
      list.length ? el("ul", "", ...list.map(line)) : el("p", "note", "No players added yet."));
  };
  return el("section", "", el("h2", "", "Players"), el("div", "rosters", ...SIDES.map(column)));
}

async function start() {
  const main = document.getElementById("main");
  try {
    const res = await fetch("data/rivalry.json", { cache: "no-cache" });
    if (!res.ok) throw new Error(`rivalry.json returned ${res.status}`);
    const data = await res.json();
    const sum = summarize(data);
    renderCourt(data, sum);
    main.replaceChildren(
      el("p", "lede", headline(data, sum)),
      el("section", "", el("h2", "", "Every series"),
        ...[...data.series].reverse().map((s) => renderSeries(s, data))),
      renderNumbers(data, sum),
      renderPlayers(data));
  } catch (err) {
    console.error(err);
    main.replaceChildren(el("p", "note", "The record could not be loaded. Check data/rivalry.json for a typing mistake, then reload."));
  }
}

start();
