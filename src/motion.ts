const reducedMotion = (): boolean => matchMedia("(prefers-reduced-motion: reduce)").matches;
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
