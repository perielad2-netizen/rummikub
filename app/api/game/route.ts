import { NextResponse } from "next/server";
import { sql, withLock } from "../../../lib/db";
import { loadPlayer, publicPlayer, resolvePlayer, type PlayerRow } from "../../../lib/session";
import {
  addBot,
  createRoom,
  drawTile,
  inviteFriend,
  joinByCode,
  joinRoom,
  leaveRoom,
  playTiles,
  quickPlay,
  sendChat,
  startRoom,
  viewFor,
} from "../../../lib/game";
import { removeFriend, requestFriend, respondFriend, searchPlayers, socialState } from "../../../lib/social";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const PRESETS = new Set(["a0", "a1", "a2", "a3", "b0", "b1", "b2", "b3"]);

function json(data: unknown, status = 200, cookie?: string) {
  const res = NextResponse.json(data, {
    status,
    headers: { "cache-control": "private, no-store" },
  });
  if (cookie) res.headers.append("set-cookie", cookie);
  return res;
}

async function snapshot(playerId: string) {
  const player = await loadPlayer(playerId);
  if (!player) throw new Error("Player missing.");
  const view = await viewFor(player);
  const social = await socialState(player.id);
  return { me: publicPlayer(player), ...view, social };
}

async function updateProfile(player: PlayerRow, body: Record<string, unknown>) {
  if (typeof body.displayName === "string") {
    const name = body.displayName.trim().replace(/\s+/g, " ");
    if (name.length < 2 || name.length > 18) throw new Error("Use a name between 2 and 18 characters.");
    if (!/^[\p{L}\p{N} ]+$/u.test(name)) throw new Error("Names can use letters, numbers, and spaces.");
    await sql("update players set display_name = $2, named = true where id = $1", [player.id, name]);
  }
  if (typeof body.avatarPreset === "string") {
    if (!PRESETS.has(body.avatarPreset)) throw new Error("Pick one of the portraits.");
    await sql("update players set avatar_preset = $2, avatar_image = null where id = $1", [player.id, body.avatarPreset]);
  }
  if (typeof body.avatarImage === "string") {
    const image = body.avatarImage;
    if (!/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(image)) {
      throw new Error("Use a JPEG, PNG, or WebP photo.");
    }
    if (image.length > 180_000) throw new Error("That photo is too large.");
    await sql("update players set avatar_image = $2 where id = $1", [player.id, image]);
  }
  if (body.avatarImage === null) {
    await sql("update players set avatar_image = null where id = $1", [player.id]);
  }
  if (typeof body.soundOn === "boolean") {
    await sql("update players set sound_on = $2 where id = $1", [player.id, body.soundOn]);
  }
}

export async function GET(request: Request) {
  try {
    const { player, setCookie } = await withLock(() => resolvePlayer(request));
    const data = await withLock(() => snapshot(player.id));
    return json(data, 200, setCookie);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not load the table.";
    return json({ error: message }, 500);
  }
}

export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    const type = String(body.type ?? "");
    const result = await withLock(async () => {
      const { player, setCookie } = await resolvePlayer(request);
      const fresh = (await loadPlayer(player.id)) ?? player;
      try {
        if (type === "profile") await updateProfile(fresh, body);
        else if (type === "createRoom") await createRoom(fresh, body);
        else if (type === "joinRoom") await joinRoom(fresh, String(body.roomId ?? ""));
        else if (type === "joinCode") await joinByCode(fresh, String(body.code ?? ""));
        else if (type === "leaveRoom") await leaveRoom(fresh);
        else if (type === "startRoom") await startRoom(fresh);
        else if (type === "addBot") await addBot(fresh);
        else if (type === "quickPlay") await quickPlay(fresh, body);
        else if (type === "play") await playTiles(fresh, body.board as string[][], body.hand as string[]);
        else if (type === "draw") await drawTile(fresh);
        else if (type === "chat") await sendChat(fresh, String(body.kind ?? "text"), String(body.body ?? ""));
        else if (type === "search") {
          const people = await searchPlayers(fresh.id, String(body.query ?? ""));
          return { setCookie, data: { ...(await snapshot(fresh.id)), people } };
        } else if (type === "friendRequest") await requestFriend(fresh, String(body.playerId ?? ""));
        else if (type === "friendRespond") await respondFriend(fresh, String(body.requestId ?? ""), Boolean(body.accept));
        else if (type === "friendRemove") await removeFriend(fresh, String(body.playerId ?? ""));
        else if (type === "invite") await inviteFriend(fresh, String(body.playerId ?? ""));
        else if (type !== "sync") throw new Error("Unknown action.");
        return { setCookie, data: await snapshot(fresh.id) };
      } catch (error) {
        const message = error instanceof Error ? error.message : "That did not work.";
        return { setCookie, data: { error: message, ...(await snapshot(fresh.id)) }, status: 400 };
      }
    });
    return json(result.data, result.status ?? 200, result.setCookie);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not update the table.";
    return json({ error: message }, 500);
  }
}
