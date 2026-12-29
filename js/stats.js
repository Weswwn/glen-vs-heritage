// Pure functions that turn data/rivalry.json into standings. No DOM in here.

export const SIDES = ["glen", "heritage"];
export const other = (side) => (side === "glen" ? "heritage" : "glen");
const tally = () => ({ glen: 0, heritage: 0 });

export function gameWinner(game) {
  if (game.score) {
    const { glen, heritage } = game.score;
    return glen > heritage ? "glen" : "heritage";
  }
  return game.winner ?? null;
}

export function seriesResult(series) {
  const wins = tally();
  for (const game of series.games) {
    const winner = gameWinner(game);
    if (winner) wins[winner] += 1;
  }
  const needed = Math.floor(series.bestOf / 2) + 1;
  const winner = SIDES.find((side) => wins[side] >= needed) ?? null;
  return { wins, winner };
}

export function summarize(data) {
  const series = tally();
  const games = tally();
  const points = tally();
  const byGame = []; // byGame[0] is the record in every Game 1, and so on
  let scoredGames = 0;
  let holder = null;
  let streak = 0;

  for (const s of data.series) {
    const { winner } = seriesResult(s);
    if (winner) {
      series[winner] += 1;
      streak = winner === holder ? streak + 1 : 1;
      holder = winner;
    }
    s.games.forEach((game, i) => {
      const won = gameWinner(game);
      if (!won) return;
      games[won] += 1;
      byGame[i] ??= tally();
      byGame[i][won] += 1;
      if (game.score) {
        scoredGames += 1;
        for (const side of SIDES) points[side] += game.score[side];
      }
    });
  }

  const leader =
    series.glen === series.heritage ? null : series.glen > series.heritage ? "glen" : "heritage";
  return { series, games, points, scoredGames, byGame, holder, streak, leader };
}

export function playerRecords(data) {
  return data.players.map((player) => {
    const record = { ...player, seriesWon: 0, seriesLost: 0, points: 0, scoredGames: 0 };
    for (const s of data.series) {
      const side = SIDES.find((x) => s.roster[x].includes(player.id));
      if (!side) continue;
      const { winner } = seriesResult(s);
      if (winner) record[winner === side ? "seriesWon" : "seriesLost"] += 1;
      for (const game of s.games) {
        const pts = game.points?.[player.id];
        if (pts === undefined) continue;
        record.points += pts;
        record.scoredGames += 1;
      }
    }
    return record;
  });
}

// Returns a list of plain-language problems. An empty list means the data is good.
export function validate(data) {
  const problems = [];
  const ids = new Set();
  const isCount = (n) => Number.isInteger(n) && n >= 0;

  for (const p of data.players) {
    if (!p.id || !p.name) problems.push(`A player is missing an id or name: ${JSON.stringify(p)}`);
    if (ids.has(p.id)) problems.push(`Player id "${p.id}" is used twice`);
    if (!SIDES.includes(p.team)) problems.push(`${p.name}: team must be "glen" or "heritage"`);
    ids.add(p.id);
  }

  const seriesIds = new Set();
  for (const s of data.series) {
    if (seriesIds.has(s.id)) problems.push(`Series id "${s.id}" is used twice`);
    seriesIds.add(s.id);
    if (!(Number.isInteger(s.bestOf) && s.bestOf % 2 === 1)) {
      problems.push(`${s.name}: bestOf must be an odd number`);
    }
    if (s.games.length > s.bestOf) problems.push(`${s.name}: more games than bestOf allows`);

    const rostered = SIDES.flatMap((side) => s.roster?.[side] ?? []);
    if (!SIDES.every((side) => Array.isArray(s.roster?.[side]))) {
      problems.push(`${s.name}: roster needs a glen list and a heritage list`);
    }
    if (new Set(rostered).size !== rostered.length) {
      problems.push(`${s.name}: a player is on the roster twice`);
    }
    for (const id of rostered) {
      if (!ids.has(id)) problems.push(`${s.name}: "${id}" is not in the players list`);
    }

    s.games.forEach((game, i) => {
      const where = `${s.name}, game ${i + 1}`;
      if (game.winner != null && !SIDES.includes(game.winner)) {
        problems.push(`${where}: winner must be "glen" or "heritage"`);
      }
      if (game.score) {
        const { glen, heritage } = game.score;
        if (!isCount(glen) || !isCount(heritage)) {
          problems.push(`${where}: scores must be whole numbers`);
        } else if (glen === heritage) {
          problems.push(`${where}: the score is tied`);
        } else if (game.winner && game.winner !== gameWinner(game)) {
          problems.push(`${where}: the winner does not match the score`);
        }
      }
      for (const [id, pts] of Object.entries(game.points ?? {})) {
        if (!rostered.includes(id)) problems.push(`${where}: "${id}" has points but is not on the roster`);
        if (!isCount(pts)) problems.push(`${where}: points for "${id}" must be a whole number`);
      }
    });
  }
  return problems;
}
