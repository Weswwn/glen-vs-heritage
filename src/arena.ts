// The arena intro: a full-screen show that brings out the latest lineups one
// player at a time, with the champions last.
import { el, photoUrl, renderPortrait } from "./dom.ts";
import { teamIcon } from "./icons.ts";
import { fullName, other } from "./stats.ts";
import type { PlayerRecord, Summary } from "./stats.ts";
import { SIDES } from "./types.ts";
import type { Rivalry, Series, Side } from "./types.ts";

interface Slide {
  readonly node: HTMLElement;
  /** How long it stays up, or null to stay until closed. */
  readonly ms: number | null;
}

const TEAM_MS = 1700;
const PLAYER_MS = 2300;

function lineup(series: Series, side: Side, records: readonly PlayerRecord[]): PlayerRecord[] {
  return series.roster[side].flatMap((id) => records.find((p) => p.id === id) ?? []);
}

function teamSlide(data: Rivalry, series: Series, side: Side): Slide {
  return {
    ms: TEAM_MS,
    node: el("div", `slide team-slide ${side}`,
      teamIcon(side, "slide-icon"),
      el("p", "slide-team", data.teams[side].name),
      el("p", "slide-sub", `${series.name} lineup`)),
  };
}

function playerSlide(p: PlayerRecord, side: Side): Slide {
  const backdrop = el("p", "slide-number", String(p.number ?? ""));
  backdrop.setAttribute("aria-hidden", "true");
  return {
    ms: PLAYER_MS,
    node: el("div", `slide player-slide from-${side} ${side}`,
      backdrop,
      el("div", "slide-photo", renderPortrait(p)),
      el("div", "slide-name",
        el("p", "slide-first", p.number === null ? p.firstName : `#${p.number} ${p.firstName}`),
        el("p", "slide-last", p.lastName),
        p.nickname === null ? null : el("p", "slide-nickname", `“${p.nickname}”`))),
  };
}

function finalSlide(data: Rivalry, series: Series, sum: Summary, records: readonly PlayerRecord[], controls: HTMLElement): Slide {
  const half = (side: Side) =>
    el("div", `final-half ${side}`,
      teamIcon(side, "slide-icon"),
      el("p", "slide-team", data.teams[side].name),
      el("p", "slide-sub", `${sum.series[side]} series ${sum.series[side] === 1 ? "win" : "wins"}`),
      el("ul", "", ...lineup(series, side, records).map((p) => el("li", "", fullName(p)))));
  return { ms: null, node: el("div", "slide final-slide", ...SIDES.map(half), controls) };
}

function textButton(label: string, className: string, onClick: () => void): HTMLButtonElement {
  const button = el("button", className, label);
  button.type = "button";
  button.addEventListener("click", (e) => { e.stopPropagation(); onClick(); });
  return button;
}

export function playArenaIntro(data: Rivalry, sum: Summary, records: readonly PlayerRecord[]): void {
  const series = data.series.findLast((s) => SIDES.every((side) => s.roster[side].length > 0));
  if (!series) return;
  for (const { photo } of records) if (photo) new Image().src = photoUrl(photo);

  const stage = el("div", "stage");
  stage.setAttribute("aria-live", "polite");
  const dialog = el("dialog", "arena", stage);
  dialog.setAttribute("aria-label", "Starting lineups");
  const skip = textButton("Skip", "arena-button arena-skip", () => { show(slides.length - 1); });
  dialog.append(skip);

  let timer: number | undefined;
  let at = 0;
  const show = (index: number): void => {
    clearTimeout(timer);
    const slide = slides[index];
    if (!slide) return;
    at = index;
    stage.replaceChildren(slide.node);
    skip.hidden = slide.ms === null;
    if (slide.ms !== null) timer = window.setTimeout(() => { show(index + 1); }, slide.ms);
  };

  const controls = el("div", "arena-controls",
    textButton("Play again", "arena-button", () => { show(0); }),
    textButton("Close", "arena-button", () => { dialog.close(); }));
  const last = sum.holder ?? "glen";
  const slides: readonly Slide[] = [
    ...[other(last), last].flatMap((side) => [
      teamSlide(data, series, side),
      ...lineup(series, side, records).map((p) => playerSlide(p, side)),
    ]),
    finalSlide(data, series, sum, records, controls),
  ];

  stage.addEventListener("click", () => { show(at + 1); });
  dialog.addEventListener("close", () => { clearTimeout(timer); dialog.remove(); });
  document.body.append(dialog);
  dialog.showModal();
  show(0);
}
