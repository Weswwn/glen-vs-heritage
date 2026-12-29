import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import test from "node:test";
import { parseComments, supabaseStore } from "../src/comment-store.ts";
import { drought, elapsed, when } from "../src/drought.ts";
import { parseRivalry } from "../src/parse.ts";
import { playerRecords, seriesResult, summarize } from "../src/stats.ts";
import { trivia } from "../src/trivia.ts";
import type { Rivalry, Side } from "../src/types.ts";

interface RawGame {
  winner?: Side | null;
  score?: Record<Side, unknown>;
  points?: Record<string, number>;
}

// Fixed data, so adding real games to rivalry.json never breaks these tests.
const heritageFirst: readonly RawGame[] = [{ winner: "heritage" }, { winner: "glen" }, { winner: "glen" }];
const series = (id: string, games: readonly RawGame[], glen: readonly string[] = ["a"]) => ({
  id, name: id, bestOf: 3, roster: { glen, heritage: ["b"] }, games,
});
const raw = (...list: readonly unknown[]) => ({
  teams: { glen: { name: "G", school: "GS" }, heritage: { name: "H", school: "HS" } },
  players: [{ id: "a", firstName: "A", lastName: "Z", team: "glen" }, { id: "b", firstName: "B", lastName: "Z", team: "heritage" }],
  series: list,
});

function parsed(input: unknown): Rivalry {
  const result = parseRivalry(input);
  assert.ok(result.ok, result.ok ? "" : result.problems.join("\n"));
  return result.data;
}
function problems(input: unknown): string {
  const result = parseRivalry(input);
  assert.ok(!result.ok, "expected problems");
  return result.problems.join("\n");
}

test("rivalry.json is valid and every photo exists", () => {
  const file: unknown = JSON.parse(readFileSync(new URL("../data/rivalry.json", import.meta.url), "utf8"));
  for (const { photo } of parsed(file).players) {
    if (photo) assert.ok(existsSync(new URL(`../photos/${photo}`, import.meta.url)), `photos/${photo} is missing`);
  }
});

test("totals, holder and record by game number", () => {
  const s = summarize(parsed(raw(series("one", heritageFirst), series("two", heritageFirst))));
  assert.deepEqual(s.series, { glen: 2, heritage: 0 });
  assert.deepEqual(s.games, { glen: 4, heritage: 2 });
  assert.deepEqual(s.byGame[0], { glen: 0, heritage: 2 });
  assert.equal(s.holder, "glen");
  assert.equal(s.streak, 2);
});

test("an unfinished series has no winner", () => {
  const data = parsed(raw(series("one", [{ winner: "glen" }, { winner: "heritage" }, {}])));
  assert.deepEqual(data.series.map((s) => seriesResult(s).winner), [null]);
});

test("a score decides the winner by itself", () => {
  const data = parsed(raw(series("one", [{ score: { glen: 15, heritage: 21 } }])));
  assert.equal(data.series[0]?.games[0]?.winner, "heritage");
});

test("player records follow the roster", () => {
  const games: readonly RawGame[] = [{ winner: "heritage" }, { winner: "glen", points: { a: 9 } }, { winner: "glen" }];
  const records = playerRecords(parsed(raw(series("one", games), series("two", heritageFirst))));
  assert.deepEqual(records.map((r) => [r.seriesWon, r.seriesLost, r.points]), [[2, 0, 9], [0, 2, 0]]);
});

test("common typing mistakes are all reported", () => {
  const found = problems(raw(
    series("one", [{ winner: "heritage", score: { glen: 21, heritage: 15 } }]),
    series("two", heritageFirst, ["a", "nobody"]),
  ));
  assert.match(found, /does not match the score/);
  assert.match(found, /"nobody" is not in the players list/);
});

test("nickname and jersey number are optional, and 0 is a real number", () => {
  const sam = { id: "s", firstName: "S", lastName: "Z", team: "glen" };
  const read = (extra: object) => parsed({ ...raw(), players: [{ ...sam, ...extra }] }).players[0];
  assert.equal(read({})?.nickname, null);
  assert.equal(read({ number: 0 })?.number, 0);
  assert.match(problems({ ...raw(), players: [{ ...sam, number: "8" }] }), /number must be a whole number/);
});

test("wrong types are reported, not thrown", () => {
  assert.match(problems(null), /rivalry.json must be an object/);
  assert.match(problems(raw(series("one", [{ score: { glen: "21", heritage: 15 } }]))), /glen must be a whole number/);
  assert.match(problems({ ...raw(), players: [{ id: "a", firstName: "A", lastName: "Z", team: "gleneagle" }] }), /must be "glen" or "heritage"/);
});

const facts = (input: unknown): string => trivia(parsed(input)).map((f) => f.text).join("\n");

test("trivia is worked out from the results", () => {
  const scored: readonly RawGame[] = [
    { score: { glen: 10, heritage: 11 } }, { score: { glen: 11, heritage: 9 } }, { score: { glen: 11, heritage: 7 } },
  ];
  const found = facts(raw(series("one", heritageFirst), series("two", scored)));
  assert.match(found, /H has won Game 1 in both series and still lost both/);
  assert.match(found, /Nobody has been swept. Both series went all 3 games/);
  assert.match(found, /G has come back from a Game 1 loss to win 2 series/);
  assert.match(found, /closer than H’s 11–10 win in Game 1 of two/);
  assert.match(found, /bigger than G’s 11–7 in Game 3 of two/);
});

test("trivia drops facts that stop being true", () => {
  const glenSweep: readonly RawGame[] = [{ winner: "glen" }, { winner: "glen" }];
  const found = facts(raw(series("one", heritageFirst), series("two", glenSweep)));
  assert.doesNotMatch(found, /Game 1 in both|Nobody has been swept/);
  assert.equal(facts(raw()), "");
});

test("awards must go to someone who played", () => {
  const withAward = (player: string) => raw({ ...series("one", heritageFirst), awards: [{ title: "LVP", player }] });
  assert.deepEqual(playerRecords(parsed(withAward("b")))[1]?.awards, [{ title: "LVP", series: "one" }]);
  assert.match(problems(withAward("zed")), /"zed" is not on the roster/);
});

test("the drought starts at the first series, or at the last one won", () => {
  const glenFirst: readonly RawGame[] = [{ winner: "glen" }, { winner: "glen" }];
  const sweep: readonly RawGame[] = [{ winner: "heritage" }, { winner: "heritage" }];
  const one = { ...series("one", glenFirst), date: "2026-01-01" };
  const two = { ...series("two", glenFirst), date: "2026-06-01" };
  const upset = { ...series("three", sweep), date: "2026-09-01" };
  assert.deepEqual(drought(parsed(raw(one, two))), { side: "heritage", lastWin: null, lost: 2, since: "2026-01-01" });
  assert.deepEqual(drought(parsed(raw(one, two, upset))), { side: "glen", lastWin: "two", lost: 1, since: "2026-06-01" });
  assert.equal(drought(parsed(raw())), null);
});

test("elapsed time splits into clock units", () => {
  const from = new Date("2026-01-01T00:00:00Z");
  assert.deepEqual(elapsed(from, new Date("2026-01-03T04:05:06Z")), { days: 2, hours: 4, minutes: 5, seconds: 6 });
  assert.equal(elapsed(from, new Date("2025-01-01T00:00:00Z")).days, 0);
});

test("a rough month counts from its middle", () => {
  assert.equal(parsed(raw({ ...series("one", heritageFirst), date: "2026-07" })).series[0]?.date, "2026-07");
  assert.match(problems(raw({ ...series("one", heritageFirst), date: "2026-13" })), /must be a real date/);
  assert.deepEqual(when("2026-07"), { start: new Date(2026, 6, 15), exact: false });
  assert.deepEqual(when("2026-07-18"), { start: new Date(2026, 6, 18), exact: true });
});

test("dates must be real days", () => {
  assert.match(problems(raw({ ...series("one", heritageFirst), date: "2026-02-31" })), /must be a real date/);
  assert.match(problems(raw({ ...series("one", heritageFirst), date: "July 18" })), /must be a real date/);
});

test("injuries show on the player without counting as a series played", () => {
  const input = raw({ ...series("one", heritageFirst, []), injured: [{ player: "a" }] });
  const [a] = playerRecords(parsed(input));
  assert.deepEqual(a?.injuries, ["one"]);
  assert.deepEqual([a.seriesWon, a.seriesLost, a.history.length], [0, 0, 0]);
  assert.match(problems(raw({ ...series("one", heritageFirst), injured: [{ player: "zed" }] })), /"zed" is not in the players list/);
});

test("comments from the database are checked, and bad rows are dropped", () => {
  const good = { side: "glen", body: "Scoreboard.", created_at: "2026-12-29T08:00:00Z" };
  assert.deepEqual(
    parseComments([good, { ...good, side: "referee" }, { ...good, body: 5 }, { ...good, created_at: "soon" }, null]),
    [{ side: "glen", text: "Scoreboard.", at: Date.parse(good.created_at) }]);
  assert.deepEqual(parseComments({ message: "nope" }), []);
});

test("the Supabase store sends the right requests", async (t) => {
  const calls: { url: string; init: RequestInit | undefined }[] = [];
  const replies: unknown[] = [
    [{ side: "heritage", body: "second", created_at: "2026-12-29T09:00:00Z" }, { side: "glen", body: "first", created_at: "2026-12-29T08:00:00Z" }],
    "wrong_password", "surprise"];
  t.mock.method(globalThis, "fetch", (url: string, init?: RequestInit) => {
    calls.push({ url, init });
    return Promise.resolve(Response.json(replies.shift()));
  });
  const store = supabaseStore({ url: "https://example.test", publishableKey: "sb_publishable_example" });
  assert.deepEqual((await store.list("2026-winter")).map((c) => c.text), ["first", "second"]);
  assert.equal(await store.add("2026-winter", { side: "glen", text: "hi" }, "pw"), "wrong_password");
  await assert.rejects(store.add("2026-winter", { side: "glen", text: "hi" }, "pw"));
  assert.match(calls[0]?.url ?? "", /comments\?select=side%2Cbody%2Ccreated_at&series=eq\.2026-winter&order=id\.desc/);
  assert.equal(calls[1]?.url, "https://example.test/rest/v1/rpc/post_comment");
  assert.equal(calls[1].init?.body, JSON.stringify({ password: "pw", series: "2026-winter", side: "glen", body: "hi" }));
  assert.equal(new Headers(calls[1].init.headers).get("apikey"), "sb_publishable_example");
  assert.equal(new Headers(calls[1].init.headers).has("authorization"), false);
});
