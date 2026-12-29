export const SIDES = ["glen", "heritage"] as const;
export type Side = (typeof SIDES)[number];
export type PerSide<T> = Readonly<Record<Side, T>>;

export interface Team {
  readonly name: string;
  readonly school: string;
}

export interface Player {
  readonly id: string;
  readonly firstName: string;
  readonly lastName: string;
  readonly nickname: string | null;
  /** Jersey number. */
  readonly number: number | null;
  readonly team: Side;
  /** File name inside photos/, or null to show initials. */
  readonly photo: string | null;
}

export interface Game {
  /** null means the game has not been played. Always agrees with the score. */
  readonly winner: Side | null;
  readonly score: PerSide<number> | null;
  /** Points by player id. */
  readonly points: ReadonlyMap<string, number>;
}

export interface Award {
  readonly title: string;
  /** Player id. */
  readonly player: string;
  readonly note: string | null;
}

export interface Injury {
  /** Player id. */
  readonly player: string;
  readonly note: string | null;
}

export interface Series {
  readonly id: string;
  readonly name: string;
  readonly bestOf: number;
  /** YYYY-MM-DD, or YYYY-MM when only the rough month is known. */
  readonly date: string | null;
  readonly location: string | null;
  readonly roster: PerSide<readonly string[]>;
  readonly games: readonly Game[];
  readonly awards: readonly Award[];
  readonly injured: readonly Injury[];
}

export interface Rivalry {
  readonly teams: PerSide<Team>;
  readonly players: readonly Player[];
  /** Oldest first. */
  readonly series: readonly Series[];
}
