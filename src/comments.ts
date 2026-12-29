// PREVIEW of the comments section. Comments are saved in this browser only.
// To share them, write another CommentStore backed by an online database.
import { el, renderPortrait } from "./dom.ts";
import { fullName } from "./stats.ts";
import type { PlayerRecord } from "./stats.ts";
import { SIDES } from "./types.ts";
import type { Series } from "./types.ts";

/** Who this browser posts as. The real version would check a PIN first. */
interface Identity {
  /** Player id, or null for a guest. */
  readonly player: string | null;
  readonly name: string;
}

interface Comment {
  /** Player id, or null for a guest. */
  readonly player: string | null;
  readonly name: string;
  readonly text: string;
  /** Milliseconds since 1970. */
  readonly at: number;
}

interface CommentStore {
  readonly list: () => Promise<readonly Comment[]>;
  readonly add: (comment: Comment) => Promise<void>;
}

const MAX_TEXT = 280;
const MAX_NAME = 30;
const GUEST = "guest";
const KEY = "glen-vs-heritage-preview";

function isIdentity(v: unknown): v is Identity {
  return typeof v === "object" && v !== null
    && "player" in v && (v.player === null || typeof v.player === "string")
    && "name" in v && typeof v.name === "string";
}

function readSaved(key: string): unknown {
  try {
    return JSON.parse(localStorage.getItem(key) ?? "null");
  } catch {
    return null;
  }
}

function isComment(v: unknown): v is Comment {
  return typeof v === "object" && v !== null
    && "player" in v && (v.player === null || typeof v.player === "string")
    && "name" in v && typeof v.name === "string"
    && "text" in v && typeof v.text === "string"
    && "at" in v && typeof v.at === "number";
}

function browserStore(series: Series, examples: readonly Comment[]): CommentStore {
  const key = `${KEY}-comments-${series.id}`;
  const read = (): readonly Comment[] => {
    const saved = readSaved(key);
    return Array.isArray(saved) ? saved.filter(isComment) : examples;
  };
  return {
    list: () => Promise.resolve(read()),
    add: (comment) => {
      localStorage.setItem(key, JSON.stringify([...read(), comment]));
      return Promise.resolve();
    },
  };
}

function renderComment(comment: Comment, records: readonly PlayerRecord[]): HTMLElement {
  const player = records.find((p) => p.id === comment.player);
  const time = el("time", "", new Date(comment.at).toLocaleString("en-CA", { dateStyle: "medium", timeStyle: "short" }));
  time.dateTime = new Date(comment.at).toISOString();
  return el("li", `comment ${player ? `${player.team}-side` : "guest-side"}`,
    player ? renderPortrait(player) : el("div", "portrait initials", comment.name.charAt(0).toUpperCase()),
    el("div", "bubble",
      el("p", "comment-by", el("b", "", player ? fullName(player) : comment.name), " ", time),
      el("p", "comment-text", comment.text)));
}

function labelled(label: string, control: HTMLElement): HTMLLabelElement {
  return el("label", "", el("span", "", label), control);
}

export type RenderComments = (series: Series, open: boolean) => HTMLElement;

export function createComments(records: readonly PlayerRecord[]): RenderComments {
  const saved = readSaved(`${KEY}-me`);
  let me: Identity | null = isIdentity(saved) ? saved : null;
  // Every series has its own form, so they all follow the same identity.
  const followers: (() => void)[] = [];
  const setMe = (next: Identity | null): void => {
    me = next;
    if (next) localStorage.setItem(`${KEY}-me`, JSON.stringify(next));
    else localStorage.removeItem(`${KEY}-me`);
    for (const follow of followers) follow();
  };

  return (series, open) => {
    const examples = SIDES.flatMap((side) => {
      const player = records.find((p) => p.id === series.roster[side][0]);
      return player
        ? [{ player: player.id, name: fullName(player), text: `Example: ${player.firstName}’s ${series.name} trash talk goes here.`, at: Date.now() }]
        : [];
    });
    const store = browserStore(series, examples);

    const who = el("select", "", ...records.map((p) => {
      const option = el("option", "", fullName(p));
      option.value = p.id;
      return option;
    }));
    const guestOption = el("option", "", "Someone else");
    guestOption.value = GUEST;
    who.append(guestOption);
    const guestName = el("input", "");
    guestName.maxLength = MAX_NAME;
    const guestLabel = labelled("Your name", guestName);
    const chooser = el("div", "comment-who", labelled("Who are you?", who), guestLabel);
    const postingAs = el("p", "posting-as");

    const syncIdentity = (): void => {
      const guest = me === null && who.value === GUEST;
      chooser.hidden = me !== null;
      postingAs.hidden = me === null;
      guestLabel.hidden = !guest;
      guestName.required = guest;
      if (!me) return;
      const change = el("button", "link", "Switch (preview only)");
      change.type = "button";
      change.addEventListener("click", () => { setMe(null); });
      postingAs.replaceChildren("Posting as ", el("b", "", me.name), " ", change);
    };
    who.addEventListener("change", syncIdentity);
    followers.push(syncIdentity);
    syncIdentity();

    const message = el("textarea", "");
    message.maxLength = MAX_TEXT;
    message.required = true;
    message.rows = 2;
    message.placeholder = "Say something you’ll regret next series";
    const left = el("span", "note", "");
    const updateLeft = (): void => { left.textContent = `${MAX_TEXT - message.value.length} characters left`; };
    message.addEventListener("input", updateLeft);
    updateLeft();
    const post = el("button", "post", "Post");
    post.type = "submit";

    const feed = el("ul", "comments");
    const count = el("span", "talk-count", "");
    const refresh = async (): Promise<void> => {
      const comments = await store.list();
      feed.replaceChildren(...comments.map((c) => renderComment(c, records)));
      count.textContent = String(comments.length);
    };

    const form = el("form", "comment-form",
      chooser, postingAs,
      labelled("Message", message),
      el("div", "comment-send", post, left));
    form.addEventListener("submit", (e) => {
      e.preventDefault();
      const text = message.value.trim();
      const player = records.find((p) => p.id === who.value);
      const author: Identity = me ?? { player: player?.id ?? null, name: player ? fullName(player) : guestName.value.trim() };
      if (!text || !author.name) return;
      void store.add({ ...author, text, at: Date.now() }).then(async () => {
        if (!me) setMe(author);
        message.value = "";
        updateLeft();
        await refresh();
      });
    });
    void refresh();

    const talk = el("details", "talk",
      el("summary", "", "Trash talk", count),
      el("p", "note", "Preview only. Comments stay in this browser and nobody else can see them."),
      feed, form);
    talk.open = open;
    return talk;
  };
}
