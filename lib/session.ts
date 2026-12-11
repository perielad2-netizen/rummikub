import { randomBytes, randomUUID } from "node:crypto";
import { getIdentity } from "../cursor/identity";
import { sql } from "./db";
import type { PublicPlayer } from "./types";

type PlayerRow = {
  id: string;
  display_name: string;
  named: boolean;
  avatar_preset: string;
  avatar_image: string | null;
  coins: number;
  wins: number;
  games_played: number;
  sound_on: boolean;
};

export function publicPlayer(row: PlayerRow): PublicPlayer {
  return {
    id: row.id,
    displayName: row.display_name,
    named: row.named,
    avatarPreset: row.avatar_preset,
    avatarImage: row.avatar_image,
    coins: row.coins,
    wins: row.wins,
    gamesPlayed: row.games_played,
    soundOn: row.sound_on,
  };
}

function cookieValue(request: Request, name: string): string | null {
  const header = request.headers.get("cookie") ?? "";
  for (const part of header.split(";")) {
    const [key, ...rest] = part.trim().split("=");
    if (key === name) return decodeURIComponent(rest.join("="));
  }
  return null;
}

const NAMES = ["Amber", "Cedar", "Coral", "Juniper", "Maple", "Pebble", "River", "Willow"];

async function createPlayer(identityKey: string, suggested?: string): Promise<PlayerRow> {
  const id = randomUUID();
  const display = suggested?.trim().slice(0, 18) || `${NAMES[Math.floor(Math.random() * NAMES.length)]} ${Math.floor(10 + Math.random() * 89)}`;
  const preset = ["a0", "a1", "a2", "a3", "b0", "b1", "b2", "b3"][Math.floor(Math.random() * 8)];
  await sql(
    `insert into players (id, identity_key, display_name, avatar_preset) values ($1, $2, $3, $4)`,
    [id, identityKey, display, preset],
  );
  const rows = await sql<PlayerRow>("select * from players where id = $1", [id]);
  return rows[0];
}

export async function resolvePlayer(request: Request): Promise<{ player: PlayerRow; setCookie?: string }> {
  const identity = await getIdentity(request);
  const realPerson = identity.verified && !identity.simulated && identity.kind === "person";
  if (realPerson) {
    const key = `${identity.stage}:${identity.sub}`;
    const existing = await sql<PlayerRow>("select * from players where identity_key = $1", [key]);
    if (existing[0]) return { player: existing[0] };
    const created = await createPlayer(key, identity.name || undefined);
    return { player: created };
  }
  if (identity.verified && identity.kind === "key") {
    const key = `key:${identity.stage}:${identity.sub}`;
    const existing = await sql<PlayerRow>("select * from players where identity_key = $1", [key]);
    if (existing[0]) return { player: existing[0] };
    return { player: await createPlayer(key, identity.name || "Table guest") };
  }

  const token = cookieValue(request, "rk_guest");
  if (token) {
    const rows = await sql<PlayerRow>(
      `select p.* from sessions s join players p on p.id = s.player_id where s.token = $1`,
      [token],
    );
    if (rows[0]) return { player: rows[0] };
  }
  const fresh = randomBytes(24).toString("hex");
  const player = await createPlayer(`guest:${fresh}`);
  await sql("insert into sessions (token, player_id) values ($1, $2)", [fresh, player.id]);
  return {
    player,
    setCookie: `rk_guest=${fresh}; Path=/; HttpOnly; SameSite=Lax; Max-Age=31536000`,
  };
}

export async function loadPlayer(id: string): Promise<PlayerRow | null> {
  const rows = await sql<PlayerRow>("select * from players where id = $1", [id]);
  return rows[0] ?? null;
}

export type { PlayerRow };
