import { SIDES } from "./types.ts";
import type { Side } from "./types.ts";

export interface SupabaseConfig {
  readonly url: string;
  readonly publishableKey: string;
}

/** Comments are anonymous. All we know is which side they are for. */
export interface Comment {
  readonly side: Side;
  readonly text: string;
  /** Milliseconds since 1970. */
  readonly at: number;
}

const POST_RESULTS = ["ok", "wrong_password", "too_fast"] as const;
export type PostResult = (typeof POST_RESULTS)[number];

export interface CommentStore {
  /** True when comments never leave this browser. */
  readonly preview: boolean;
  /** Oldest first. */
  readonly list: (series: string) => Promise<readonly Comment[]>;
  readonly add: (series: string, comment: Pick<Comment, "side" | "text">, password: string) => Promise<PostResult>;
}

const NEWEST = 200;

function parseComment(v: unknown): Comment | null {
  if (typeof v !== "object" || v === null) return null;
  if (!("side" in v && "body" in v && "created_at" in v)) return null;
  const { side: rawSide, body, created_at } = v;
  const side = SIDES.find((s) => s === rawSide);
  if (!side || typeof body !== "string" || typeof created_at !== "string") return null;
  const at = Date.parse(created_at);
  return Number.isNaN(at) ? null : { side, text: body, at };
}

export function parseComments(raw: unknown): readonly Comment[] {
  return Array.isArray(raw) ? raw.map(parseComment).filter((c) => c !== null) : [];
}

export function supabaseStore({ url, publishableKey }: SupabaseConfig): CommentStore {
  const call = async (path: string, init: RequestInit = {}): Promise<unknown> => {
    const res = await fetch(`${url}/rest/v1/${path}`, {
      ...init, headers: { apikey: publishableKey, "Content-Type": "application/json" },
    });
    if (!res.ok) throw new Error(`Supabase returned ${res.status}`);
    return res.json();
  };
  return {
    preview: false,
    list: async (series) => {
      const query = new URLSearchParams({
        select: "side,body,created_at", series: `eq.${series}`, order: "id.desc", limit: String(NEWEST),
      });
      return parseComments(await call(`comments?${query}`)).toReversed();
    },
    add: async (series, { side, text }, password) => {
      const raw = await call("rpc/post_comment", {
        method: "POST", body: JSON.stringify({ password, series, side, body: text }),
      });
      const result = POST_RESULTS.find((r) => r === raw);
      if (!result) throw new Error("Unexpected reply from post_comment");
      return result;
    },
  };
}

/** Same rows as the database, kept in this browser. Any password works. */
export function browserStore(storage: Storage): CommentStore {
  const key = (series: string): string => `glen-vs-heritage-anonymous-preview-${series}`;
  const rows = (series: string): readonly unknown[] => {
    try {
      const saved: unknown = JSON.parse(storage.getItem(key(series)) ?? "[]");
      return Array.isArray(saved) ? saved : [];
    } catch {
      return [];
    }
  };
  return {
    preview: true,
    list: (series) => Promise.resolve(parseComments(rows(series))),
    add: (series, { side, text }) => {
      const row = { side, body: text, created_at: new Date().toISOString() };
      storage.setItem(key(series), JSON.stringify([...rows(series), row]));
      return Promise.resolve("ok");
    },
  };
}
