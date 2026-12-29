import { teamIcon } from "./icons.ts";
import type { Side } from "./types.ts";

export const reducedMotion = (): boolean => matchMedia("(prefers-reduced-motion: reduce)").matches;
const FLIPS = 6;

async function flipDigit(node: HTMLElement, digit: number): Promise<void> {
  try {
    for (let left = FLIPS; left >= 0; left -= 1) {
      node.textContent = String((digit + 10 - left) % 10);
      await node.animate(
        [{ transform: "perspective(5em) rotateX(-90deg)" }, { transform: "perspective(5em) rotateX(0)" }],
        { duration: left === 0 ? 320 : 95, easing: "ease-out" },
      ).finished;
    }
  } finally {
    node.textContent = String(digit);
  }
}

/** A number that flips into place like an arena scoreboard. Reads as plain text. */
export function scoreboardNumber(value: number): { readonly nodes: readonly HTMLElement[]; readonly play: () => void } {
  const spoken = document.createElement("span");
  spoken.className = "sr-only";
  spoken.textContent = String(value);

  const digits = [...String(value)].map((d) => {
    const node = document.createElement("span");
    node.className = "digit";
    node.setAttribute("aria-hidden", "true");
    node.textContent = d;
    return { node, digit: Number(d) };
  });
  return {
    nodes: [spoken, ...digits.map(({ node }) => node)],
    play: () => {
      if (reducedMotion()) return;
      for (const { node, digit } of digits) void flipDigit(node, digit);
    },
  };
}

const between = (low: number, high: number): number => low + Math.random() * (high - low);
const PIECES = 44;
const MAX_STORMS = 3;

/** Rains a team's icon down the screen, then cleans up after itself. */
export function rain(side: Side): void {
  if (reducedMotion() || document.querySelectorAll(".storm").length >= MAX_STORMS) return;
  const storm = document.createElement("div");
  storm.className = `storm ${side}-storm`;
  storm.setAttribute("aria-hidden", "true");
  document.body.append(storm);

  const falls = Array.from({ length: PIECES }, () => {
    const piece = teamIcon(side, "piece");
    const size = between(18, 46);
    piece.style.left = `${between(0, 100)}%`;
    piece.style.width = `${size}px`;
    piece.style.height = `${size}px`;
    storm.append(piece);
    const turn = between(-540, 540);
    const drift = between(-80, 80);
    return piece.animate(
      [{ transform: "translate(-50%, -60px)" }, { transform: `translate(calc(-50% + ${drift}px), 110vh) rotate(${turn}deg)` }],
      { duration: between(1800, 3400), delay: between(0, 900), easing: "cubic-bezier(.3, .1, .8, 1)", fill: "both" },
    ).finished;
  });
  void Promise.allSettled(falls).then(() => { storm.remove(); });
}
