// Original team marks, drawn on a 24 by 24 grid. Not the schools' own logos.
import type { PerSide, Side } from "./types.ts";

const PATHS: PerSide<string> = {
  // Three talon slashes
  glen:
    "M4.5 2.5C10 8 10 15.5 3 21.5 5.8 15.5 6.3 9 4.5 2.5Z" +
    "M11.5 1.5C17.5 7.5 17.5 16 10 22.5 13 16 13.5 8.5 11.5 1.5Z" +
    "M18.5 2.5C24 8 24 15.5 17 21.5 19.8 15.5 20.3 9 18.5 2.5Z",
  // Bear paw: four toes and a pad
  heritage:
    "M2 10.5a2.2 2.9 0 1 0 4.4 0a2.2 2.9 0 1 0-4.4 0Z" +
    "M6.8 5.6a2.3 3.1 0 1 0 4.6 0a2.3 3.1 0 1 0-4.6 0Z" +
    "M12.6 5.6a2.3 3.1 0 1 0 4.6 0a2.3 3.1 0 1 0-4.6 0Z" +
    "M17.6 10.5a2.2 2.9 0 1 0 4.4 0a2.2 2.9 0 1 0-4.4 0Z" +
    "M12 10.8c3.8 0 7.2 3.7 7.2 7.2 0 2.3-1.7 3.6-3.7 3.6-1.4 0-2.2-.7-3.5-.7s-2.1.7-3.5.7c-2 0-3.7-1.3-3.7-3.6 0-3.5 3.4-7.2 7.2-7.2Z",
};

const SVG = "http://www.w3.org/2000/svg";

/** A team's icon. Decorative, so always put it beside the team's name. */
export function teamIcon(side: Side, className = "icon"): SVGSVGElement {
  const svg = document.createElementNS(SVG, "svg");
  svg.setAttribute("class", className);
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("aria-hidden", "true");
  const path = document.createElementNS(SVG, "path");
  path.setAttribute("d", PATHS[side]);
  svg.append(path);
  return svg;
}
