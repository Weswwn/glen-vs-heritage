import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { summarize, seriesResult, playerRecords, validate } from "../js/stats.js";

const load = () => JSON.parse(readFileSync(new URL("../data/rivalry.json", import.meta.url)));

// Fixed data, so adding real games to rivalry.json never breaks these tests.
const sample = () => ({
  players: [
    { id: "a", name: "A", team: "glen" },
    { id: "b", name: "B", team: "heritage" },
  ],
  series: ["one", "two"].map((id) => ({
    id, name: id, bestOf: 3,
    roster: { glen: ["a"], heritage: ["b"] },
    games: [{ winner: "heritage" }, { winner: "glen" }, { winner: "glen" }],
  })),
});

test("rivalry.json is valid", () => assert.deepEqual(validate(load()), []));

test("totals, holder and record by game number", () => {
  const s = summarize(sample());
  assert.deepEqual(s.series, { glen: 2, heritage: 0 });
  assert.deepEqual(s.games, { glen: 4, heritage: 2 });
  assert.deepEqual(s.byGame[0], { glen: 0, heritage: 2 });
  assert.equal(s.holder, "glen");
  assert.equal(s.streak, 2);
});

test("an unfinished series has no winner", () => {
  const series = { bestOf: 3, games: [{ winner: "glen" }, { winner: "heritage" }] };
  assert.equal(seriesResult(series).winner, null);
});

test("a score decides the winner by itself", () => {
  const series = { bestOf: 1, games: [{ score: { glen: 15, heritage: 21 } }] };
  assert.equal(seriesResult(series).winner, "heritage");
});

test("player records follow the roster", () => {
  const data = sample();
  data.series[0].games[1].points = { a: 9 };
  const [a, b] = playerRecords(data);
  assert.deepEqual([a.seriesWon, a.seriesLost, a.points], [2, 0, 9]);
  assert.deepEqual([b.seriesWon, b.seriesLost], [0, 2]);
});

test("validate catches common typing mistakes", () => {
  const data = sample();
  data.series[0].games[0].score = { glen: 21, heritage: 15 };
  data.series[1].roster.glen.push("nobody");
  const problems = validate(data).join("\n");
  assert.match(problems, /does not match the score/);
  assert.match(problems, /"nobody" is not in the players list/);
});
