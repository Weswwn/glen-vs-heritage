import type { Player } from "./types.ts";

export type Child = Node | string | null;

// Tiny element builder. Text always goes in as text, never as HTML.
export function el<K extends keyof HTMLElementTagNameMap>(
  tag: K, className: string, ...children: readonly Child[]
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (className) node.className = className;
  node.append(...children.filter((c) => c !== null));
  return node;
}

export const photoUrl = (photo: string): string => `photos/${photo}`;

export function renderPortrait(p: Player): HTMLElement {
  if (!p.photo) {
    const initials = el("div", "portrait initials", `${p.firstName.charAt(0)}${p.lastName.charAt(0)}`);
    initials.setAttribute("aria-hidden", "true");
    return initials;
  }
  const img = el("img", "portrait");
  img.loading = "lazy";
  img.width = 280;
  img.height = 320;
  img.alt = ""; // The name is always right beside it.
  img.src = photoUrl(p.photo);
  return img;
}
