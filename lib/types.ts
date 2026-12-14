import type { Tile } from "./rules";

export type SeatState = {
  playerId: string;
  hand: Tile[];
  melded: boolean;
  bot: boolean;
};

export type ResultRow = {
  playerId: string;
  name: string;
  place: number;
  points: number;
  coins: number;
};

export type GameState = {
  seats: SeatState[];
  board: Tile[][];
  pool: Tile[];
  turn: number;
  turnEndsAt: number;
  botReadyAt: number | null;
  botCueSent: boolean;
  passes: number;
  winnerId: string | null;
  finished: boolean;
  paidOut: boolean;
  result: ResultRow[] | null;
  lastEvent: string;
};

export type PublicPlayer = {
  id: string;
  displayName: string;
  named: boolean;
  avatarPreset: string;
  avatarImage: string | null;
  coins: number;
  wins: number;
  gamesPlayed: number;
  soundOn: boolean;
};
