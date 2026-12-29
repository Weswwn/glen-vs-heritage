// One floating card shared by every player name. Opens on mouse hover, keyboard
// focus or tap, and closes on leaving, Escape, scrolling or tapping elsewhere.
const GAP = 8;
const ID = "hover-card";

export type AttachCard = (trigger: HTMLButtonElement, render: () => HTMLElement) => void;

export function createHoverCard(): AttachCard {
  const pop = document.createElement("div");
  pop.id = ID;
  pop.className = "hover-card";
  pop.popover = "manual";
  pop.setAttribute("role", "tooltip");
  document.body.append(pop);
  let current: HTMLButtonElement | null = null;

  const hide = (): void => {
    if (!current) return;
    current.removeAttribute("aria-describedby");
    current = null;
    pop.hidePopover();
  };

  const show = (trigger: HTMLButtonElement, content: HTMLElement): void => {
    if (current === trigger) return;
    hide();
    current = trigger;
    trigger.setAttribute("aria-describedby", ID);
    pop.replaceChildren(content);
    pop.showPopover();

    // Prefer below the name, flip above if it would run off the screen.
    const at = trigger.getBoundingClientRect();
    const { offsetWidth: w, offsetHeight: h } = pop;
    const { clientWidth, clientHeight } = document.documentElement;
    const below = at.bottom + GAP;
    const top = below + h <= clientHeight ? below : at.top - GAP - h;
    const left = at.left + at.width / 2 - w / 2;
    pop.style.top = `${Math.max(GAP, top)}px`;
    pop.style.left = `${Math.max(GAP, Math.min(left, clientWidth - w - GAP))}px`;
  };

  document.addEventListener("keydown", (e) => { if (e.key === "Escape") hide(); });
  document.addEventListener("scroll", hide, { passive: true });
  document.addEventListener("pointerdown", (e) => {
    if (current && !(e.target instanceof Node && current.contains(e.target))) hide();
  });

  return (trigger, render) => {
    trigger.addEventListener("pointerenter", (e) => { if (e.pointerType === "mouse") show(trigger, render()); });
    trigger.addEventListener("pointerleave", (e) => { if (e.pointerType === "mouse") hide(); });
    trigger.addEventListener("focus", () => { if (trigger.matches(":focus-visible")) show(trigger, render()); });
    trigger.addEventListener("blur", hide);
    trigger.addEventListener("click", () => { show(trigger, render()); });
  };
}
