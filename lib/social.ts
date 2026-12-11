import { randomUUID } from "node:crypto";
import { sql } from "./db";
import type { PlayerRow } from "./session";

export async function socialState(playerId: string) {
  const friends = await sql<{
    id: string;
    display_name: string;
    avatar_preset: string;
    avatar_image: string | null;
    coins: number;
  }>(
    `select p.id, p.display_name, p.avatar_preset, p.avatar_image, p.coins
     from friendships f
     join players p on p.id = case when f.from_id = $1 then f.to_id else f.from_id end
     where f.status = 'accepted' and (f.from_id = $1 or f.to_id = $1)
     order by p.display_name asc`,
    [playerId],
  );
  const incoming = await sql<{
    id: string;
    from_id: string;
    display_name: string;
    avatar_preset: string;
    avatar_image: string | null;
  }>(
    `select f.id, f.from_id, p.display_name, p.avatar_preset, p.avatar_image
     from friendships f join players p on p.id = f.from_id
     where f.to_id = $1 and f.status = 'pending'`,
    [playerId],
  );
  const outgoing = await sql<{ id: string; to_id: string; display_name: string }>(
    `select f.id, f.to_id, p.display_name
     from friendships f join players p on p.id = f.to_id
     where f.from_id = $1 and f.status = 'pending'`,
    [playerId],
  );
  return {
    friends: friends.map((f) => ({
      id: f.id,
      displayName: f.display_name,
      avatarPreset: f.avatar_preset,
      avatarImage: f.avatar_image,
      coins: f.coins,
    })),
    incoming: incoming.map((f) => ({
      id: f.id,
      playerId: f.from_id,
      displayName: f.display_name,
      avatarPreset: f.avatar_preset,
      avatarImage: f.avatar_image,
    })),
    outgoing: outgoing.map((f) => ({ id: f.id, playerId: f.to_id, displayName: f.display_name })),
  };
}

export async function searchPlayers(playerId: string, query: string) {
  const q = query.trim().slice(0, 24);
  if (q.length < 1) return [];
  const rows = await sql<{
    id: string;
    display_name: string;
    avatar_preset: string;
    avatar_image: string | null;
  }>(
    `select id, display_name, avatar_preset, avatar_image from players
     where id <> $1 and lower(display_name) like lower($2)
     order by display_name asc limit 12`,
    [playerId, `${q}%`],
  );
  return rows.map((row) => ({
    id: row.id,
    displayName: row.display_name,
    avatarPreset: row.avatar_preset,
    avatarImage: row.avatar_image,
  }));
}

export async function requestFriend(player: PlayerRow, targetId: string) {
  if (targetId === player.id) throw new Error("You are already at your own table.");
  const target = await sql("select id from players where id = $1", [targetId]);
  if (!target[0]) throw new Error("That player was not found.");
  const existing = await sql<{ id: string; status: string; from_id: string }>(
    `select id, status, from_id from friendships
     where (from_id = $1 and to_id = $2) or (from_id = $2 and to_id = $1)`,
    [player.id, targetId],
  );
  if (existing[0]?.status === "accepted") throw new Error("You are already friends.");
  if (existing[0]?.status === "pending") throw new Error("A request is already waiting.");
  await sql(`insert into friendships (id, from_id, to_id, status) values ($1, $2, $3, 'pending')`, [
    randomUUID(),
    player.id,
    targetId,
  ]);
}

export async function respondFriend(player: PlayerRow, requestId: string, accept: boolean) {
  const rows = await sql<{ id: string }>(
    `select id from friendships where id = $1 and to_id = $2 and status = 'pending'`,
    [requestId, player.id],
  );
  if (!rows[0]) throw new Error("That request is gone.");
  if (accept) await sql(`update friendships set status = 'accepted' where id = $1`, [requestId]);
  else await sql(`delete from friendships where id = $1`, [requestId]);
}

export async function removeFriend(player: PlayerRow, friendId: string) {
  await sql(
    `delete from friendships where status = 'accepted' and ((from_id = $1 and to_id = $2) or (from_id = $2 and to_id = $1))`,
    [player.id, friendId],
  );
}
