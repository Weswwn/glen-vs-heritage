// Original team marks, drawn on a 24 by 24 grid. Not the schools' own logos.
import type { PerSide, Side } from "./types.ts";

const PATHS: PerSide<string> = {
  // Eagle head: feathers, eye, beak and jaw
  glen:
    "M17.4 6.2C15 3.6 11.8 2 8.6 2.4 6.4 2.7 4.6 3.7 3.4 5.2L5 5.5C3.2 7 1.9 9 1.5 11.3L3.4 10.6C2.4 13 2.3 15.4 3 17.8L4.7 16C4.9 18.4 5.9 20.5 7.7 22.2L8.4 19.6C9.8 21.2 11.7 22.2 14 22.4 12.8 20.6 12.3 18.6 12.6 16.6 12.8 15.2 13.4 14.1 14.4 13.2 13.5 12.6 12.9 11.7 12.8 10.6L15.6 10.6C15.4 9.4 15.5 8.5 16 7.6Z" +
    "M9.6 6.3L14.4 8.1C13.4 9.3 11 9 9.6 6.3Z" +
    "M17.3 7.6C20.8 7.3 23.4 9.2 23.4 12.3 23.4 14.2 22.8 15.8 21.6 17.4 21.4 15.3 20.4 13.8 18.6 13.1 17.2 12.6 15.8 12.7 14.5 12.2L17.1 11.6C16.6 10.2 16.7 8.8 17.3 7.6Z" +
    "M15.5 14C17 13.9 18.5 14.3 19.5 15.3 18.4 16.3 16.4 16.5 14.6 16.1 14.7 15.3 15 14.5 15.5 14Z",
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
  path.setAttribute("fill-rule", "evenodd"); // Cuts the eye out of the eagle.
  svg.append(path);
  return svg;
}
