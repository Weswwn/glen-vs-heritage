import type { Comment, CommentStore } from "./comment-store.ts";
import { el } from "./dom.ts";
import { teamIcon } from "./icons.ts";
import { SIDES } from "./types.ts";
import type { Rivalry, Series, Side } from "./types.ts";

const MAX_TEXT = 280;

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
      problem.textContent = "";
      post.disabled = true;
      try {
        const result = await store.add(series.id, { side, text });
        if (result === "ok") {
          message.value = "";
          updateLeft();
          await refresh();
        } else {
          problem.textContent = "Too much trash talk at once. Wait a minute and try again.";
        }
      } catch (err: unknown) {
        console.error(err);
        problem.textContent = "That didn’t post. Your message is still here, so try again.";
      } finally {
        post.disabled = false;
      }
    };

    const form = el("form", "comment-form",
      picker, labelled("Message", message), problem,
      el("div", "comment-send", post, left));
    form.addEventListener("submit", (e) => {
      e.preventDefault();
      void submit();
    });
    void refresh();

    const talk = el("details", "talk",
      el("summary", "", "Trash talk", count),
      store.preview
        ? el("p", "note", "Preview only. Comments stay in this browser.") : null,
      status, feed, form);
    talk.open = open;
    return talk;
  };
}
