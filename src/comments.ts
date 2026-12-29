import type { Comment, CommentStore, PostResult } from "./comment-store.ts";
import { el } from "./dom.ts";
import { teamIcon } from "./icons.ts";
import { SIDES } from "./types.ts";
import type { Rivalry, Series, Side } from "./types.ts";

const MAX_TEXT = 280;
const PASSWORD_KEY = "glen-vs-heritage-group-password";
const PROBLEMS: Readonly<Record<Exclude<PostResult, "ok">, string>> = {
  wrong_password: "That’s not the group password. Check the group chat and try again.",
  too_fast: "Too much trash talk at once. Wait a minute and try again.",
};

function renderComment(comment: Comment, teams: Rivalry["teams"]): HTMLElement {
  const at = new Date(comment.at);
  const time = el("time", "", at.toLocaleString("en-CA", { dateStyle: "medium", timeStyle: "short" }));
  time.dateTime = at.toISOString();
  return el("li", `comment ${comment.side}-side`,
    teamIcon(comment.side, `icon badge ${comment.side}`),
    el("div", "bubble",
      el("p", "comment-by", el("b", "", `Someone from ${teams[comment.side].name}`), " ", time),
      el("p", "comment-text", comment.text)));
}

function labelled(label: string, control: HTMLElement): HTMLLabelElement {
  return el("label", "", el("span", "", label), control);
}

export type RenderComments = (series: Series, open: boolean) => HTMLElement;

export function createComments(teams: Rivalry["teams"], store: CommentStore): RenderComments {
  let password = localStorage.getItem(PASSWORD_KEY);
  // Every series has its own form, so they all follow the same password.
  const followers: (() => void)[] = [];
  const setPassword = (next: string | null): void => {
    password = next;
    if (next === null) localStorage.removeItem(PASSWORD_KEY);
    else localStorage.setItem(PASSWORD_KEY, next);
    for (const follow of followers) follow();
  };

  return (series, open) => {
    const sides = SIDES.map((side) => {
      const radio = el("input", "");
      radio.type = "radio";
      radio.name = `side-${series.id}`;
      radio.required = true;
      return { side, radio };
    });
    const picker = el("fieldset", "sides", el("legend", "", "Which side are you on?"),
      ...sides.map(({ side, radio }) => el("label", side, radio, teamIcon(side), teams[side].name)));
    const chosen = (): Side | undefined => sides.find(({ radio }) => radio.checked)?.side;

    const message = el("textarea", "");
    message.maxLength = MAX_TEXT;
    message.required = true;
    message.rows = 2;
    message.placeholder = "Say something you’ll regret next series";
    const left = el("span", "note");
    const updateLeft = (): void => { left.textContent = `${MAX_TEXT - message.value.length} characters left`; };
    message.addEventListener("input", updateLeft);
    updateLeft();

    const passwordInput = el("input", "");
    passwordInput.type = "password";
    passwordInput.autocomplete = "off";
    const passwordLabel = labelled("Group password", passwordInput);
    const syncPassword = (): void => {
      passwordLabel.hidden = password !== null;
      passwordInput.required = password === null;
    };
    followers.push(syncPassword);
    syncPassword();

    const post = el("button", "post", "Post");
    post.type = "submit";
    const problem = el("p", "problem");
    problem.setAttribute("role", "alert");

    const feed = el("ul", "comments");
    const status = el("p", "note", "Loading comments…");
    const count = el("span", "talk-count");
    count.hidden = true;
    const refresh = async (): Promise<void> => {
      try {
        const comments = await store.list(series.id);
        feed.replaceChildren(...comments.map((c) => renderComment(c, teams)));
        count.textContent = String(comments.length);
        count.hidden = false;
        status.textContent = comments.length === 0 ? "Nobody has said anything yet." : "";
      } catch (err: unknown) {
        console.error(err);
        status.textContent = "Comments couldn’t be loaded. Try again later.";
      }
    };

    const submit = async (): Promise<void> => {
      const text = message.value.trim();
      const side = chosen();
      if (!text || !side) return;
      const attempt = password ?? passwordInput.value;
      problem.textContent = "";
      post.disabled = true;
      try {
        const result = await store.add(series.id, { side, text }, attempt);
        if (result === "ok") {
          if (password === null) setPassword(attempt);
          passwordInput.value = "";
          message.value = "";
          updateLeft();
          await refresh();
        } else {
          if (result === "wrong_password") setPassword(null);
          problem.textContent = PROBLEMS[result];
        }
      } catch (err: unknown) {
        console.error(err);
        problem.textContent = "That didn’t post. Your message is still here, so try again.";
      } finally {
        post.disabled = false;
      }
    };

    const form = el("form", "comment-form",
      picker, labelled("Message", message), passwordLabel, problem,
      el("div", "comment-send", post, left));
    form.addEventListener("submit", (e) => {
      e.preventDefault();
      void submit();
    });
    void refresh();

    const talk = el("details", "talk",
      el("summary", "", "Trash talk", count),
      store.preview
        ? el("p", "note", "Preview only. Comments stay in this browser, and any password works.") : null,
      status, feed, form);
    talk.open = open;
    return talk;
  };
}
