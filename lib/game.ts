import { randomUUID } from "node:crypto";
import { sql } from "./db";
import {
  arrangeBoard,
  buildDeck,
  chooseBotPlay,
  handPoints,
  payouts,
  validatePlay,
  type Tile,
} from "./rules";
import type { GameState, ResultRow } from "./types";
import type { PlayerRow } from "./session";

export type SeatRow = {
  room_id: string;
  player_id: string;
  seat: number;
  is_bot: boolean;
  display_name: string;
  avatar_preset: string;
  avatar_image: string | null;
};

export type RoomRow = {
  id: string;
  code: string;
  name: string;
  host_id: string;
  max_players: number;
  coin_cost: number;
  status: string;
  state: string | null;
  version: number;
  pot: number;
  next_bot_at: number | string | null;
  created_at: string | Date;
};

const BOT_NAMES = ["Mira", "Sol", "Nia", "Theo", "Lumen", "Pax"];
const BOT_AVATARS = ["a1", "b2", "a3", "b0", "a2", "b3"];

function code(): string {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let out = "";
  for (let i = 0; i < 6; i++) out += alphabet[Math.floor(Math.random() * alphabet.length)];
  return out;
}

function parseState(raw: string | null): GameState | null {
  if (!raw) return null;
  return JSON.parse(raw) as GameState;
}

async function saveRoom(room: RoomRow, state: GameState | null, status = room.status) {
  await sql(
    `update rooms set state = $2, status = $3, pot = $4, version = version + 1, updated_at = now() where id = $1`,
    [room.id, state ? JSON.stringify(state) : null, status, room.pot],
  );
  room.status = status;
  room.state = state ? JSON.stringify(state) : null;
  room.version += 1;
}

export async function seatsOf(roomId: string): Promise<SeatRow[]> {
  return sql<SeatRow>("select * from room_seats where room_id = $1 order by seat asc", [roomId]);
}

export async function roomById(id: string): Promise<RoomRow | null> {
  const rows = await sql<RoomRow>("select * from rooms where id = $1", [id]);
  return rows[0] ?? null;
}

async function currentRoomFor(playerId: string): Promise<RoomRow | null> {
  const rows = await sql<RoomRow>(
    `select r.* from rooms r join room_seats s on s.room_id = r.id
     where s.player_id = $1 and r.status in ('waiting', 'playing', 'finished')
     order by r.updated_at desc limit 1`,
    [playerId],
  );
  return rows[0] ?? null;
}

function tilesById(state: GameState): Map<string, Tile> {
  const map = new Map<string, Tile>();
  for (const tile of [...state.board.flat(), ...state.pool, ...state.seats.flatMap((s) => s.hand)]) {
    map.set(tile.id, tile);
  }
  return map;
}

function resolveBoard(state: GameState, boardIds: string[][], handIds: string[], playerId: string) {
  const map = tilesById(state);
  const seat = state.seats.find((s) => s.playerId === playerId);
  if (!seat) throw new Error("You are not at this table.");
  const known = new Set([...state.board.flat(), ...seat.hand].map((t) => t.id));
  const board = boardIds.map((set) =>
    set.map((id) => {
      if (!known.has(id) || !map.has(id)) throw new Error("Unknown tile.");
      return map.get(id)!;
    }),
  );
  const hand = handIds.map((id) => {
    if (!seat.hand.some((t) => t.id === id) || !map.has(id)) throw new Error("That tile is not on your rack.");
    return map.get(id)!;
  });
  return { seat, board, hand };
}

async function finishGame(room: RoomRow, state: GameState, seats: SeatRow[], reason: string) {
  const ranked = [...state.seats].sort((a, b) => {
    if (state.winnerId) {
      if (a.playerId === state.winnerId) return -1;
      if (b.playerId === state.winnerId) return 1;
    }
    return handPoints(a.hand) - handPoints(b.hand) || a.hand.length - b.hand.length;
  });
  const split = payouts(state.seats.length, room.pot);
  const result: ResultRow[] = [];
  for (let i = 0; i < ranked.length; i++) {
    const seat = ranked[i];
    const info = seats.find((s) => s.player_id === seat.playerId);
    let coins = split[i] ?? 0;
    if (seat.bot) coins = 0;
    result.push({
      playerId: seat.playerId,
      name: info?.display_name ?? "Player",
      place: i + 1,
      points: handPoints(seat.hand),
      coins,
    });
    if (!seat.bot) {
      await sql(
        `update players set coins = coins + $2, games_played = games_played + 1, wins = wins + $3 where id = $1`,
        [seat.playerId, coins, i === 0 ? 1 : 0],
      );
    }
  }
  // Bot prize shares go to the first human in finishing order so the pot is paid out.
  const unpaid = result.filter((row) => row.coins === 0 && seats.find((s) => s.player_id === row.playerId)?.is_bot);
  if (unpaid.length) {
    const shares = payouts(state.seats.length, room.pot);
    let leftover = 0;
    ranked.forEach((seat, i) => {
      if (seat.bot) leftover += shares[i] ?? 0;
    });
    const human = result.find((row) => !seats.find((s) => s.player_id === row.playerId)?.is_bot);
    if (human && leftover > 0) {
      human.coins += leftover;
      await sql(`update players set coins = coins + $2 where id = $1`, [human.playerId, leftover]);
    }
  }
  state.finished = true;
  state.paidOut = true;
  state.result = result;
  state.lastEvent = reason;
  state.winnerId = ranked[0]?.playerId ?? null;
  await saveRoom(room, state, "finished");
}

function botThinkDelay(seat: { melded: boolean; hand: unknown[] }) {
  const hardStart = seat.melded ? 2_400 : 3_600;
  const span = seat.melded ? 5_200 : 7_200;
  const pile = Math.min(2_400, seat.hand.length * 90);
  return hardStart + pile + Math.floor(Math.random() * span);
}

function armBotThink(state: GameState) {
  const seat = state.seats[state.turn];
  if (seat?.bot) {
    state.botReadyAt = Date.now() + botThinkDelay(seat);
    state.botCueSent = false;
  } else {
    state.botReadyAt = null;
    state.botCueSent = false;
  }
}

function advance(state: GameState) {
  state.turn = (state.turn + 1) % state.seats.length;
  state.turnEndsAt = Date.now() + 75_000;
  armBotThink(state);
}

function drawFor(state: GameState, seatIndex: number) {
  const seat = state.seats[seatIndex];
  if (state.pool.length > 0) {
    const tile = state.pool.pop()!;
    seat.hand.push(tile);
    state.passes = 0;
    state.lastEvent = "draw";
  } else {
    state.passes += 1;
    state.lastEvent = "pass";
  }
}

async function settle(room: RoomRow, state: GameState, seats: SeatRow[]) {
  if (state.finished) return;
  const empty = state.seats.find((s) => s.hand.length === 0);
  if (empty) {
    state.winnerId = empty.playerId;
    await finishGame(room, state, seats, "rack");
    return;
  }
  if (state.pool.length === 0 && state.passes >= state.seats.length) {
    await finishGame(room, state, seats, "blocked");
  }
}

async function maybeBotReaction(room: RoomRow, playerId: string, kind: "think" | "play" | "draw") {
  const chance = kind === "think" ? 0.34 : 0.2;
  if (Math.random() > chance) return;
  const lines =
    kind === "think"
      ? [
          { kind: "emoji", body: "🤔" },
          { kind: "text", body: "One moment" },
          { kind: "text", body: "Hmm" },
        ]
      : kind === "draw"
        ? [
            { kind: "emoji", body: "😅" },
            { kind: "text", body: "Alright…" },
            { kind: "emoji", body: "😮" },
          ]
        : [
            { kind: "text", body: "Nice meld!" },
            { kind: "emoji", body: "👍" },
            { kind: "emoji", body: "😎" },
            { kind: "emoji", body: "🔥" },
          ];
  const pick = lines[Math.floor(Math.random() * lines.length)];
  await sql(
    `insert into chat_messages (id, room_id, player_id, kind, body) values ($1, $2, $3, $4, $5)`,
    [randomUUID(), room.id, playerId, pick.kind, pick.body],
  );
}

async function runBotsAndTimeouts(room: RoomRow) {
  if (room.status !== "playing") return;
  const state = parseState(room.state);
  if (!state || state.finished) return;
  if (state.botReadyAt === undefined) state.botReadyAt = null;
  if (state.botCueSent === undefined) state.botCueSent = false;
  const seats = await seatsOf(room.id);
  let guard = 0;
  while (guard++ < 8 && room.status === "playing" && !state.finished) {
    const current = state.seats[state.turn];
    if (!current) break;
    if (Date.now() > state.turnEndsAt) {
      drawFor(state, state.turn);
      advance(state);
      await settle(room, state, seats);
      if (state.finished) return;
      await saveRoom(room, state, "playing");
      continue;
    }
    if (!current.bot) break;
    if (!state.botReadyAt) {
      armBotThink(state);
      await saveRoom(room, state, "playing");
      break;
    }
    if (Date.now() < state.botReadyAt) {
      if (!state.botCueSent) {
        state.botCueSent = true;
        await maybeBotReaction(room, current.playerId, "think");
        await saveRoom(room, state, "playing");
      }
      break;
    }
    const choice = chooseBotPlay(current.hand, state.board, current.melded);
    if (choice) {
      current.hand = choice.hand;
      state.board = arrangeBoard(choice.board);
      current.melded = true;
      state.passes = 0;
      state.lastEvent = "play";
      await maybeBotReaction(room, current.playerId, "play");
    } else {
      drawFor(state, state.turn);
      await maybeBotReaction(room, current.playerId, "draw");
    }
    state.botReadyAt = null;
    if (current.hand.length === 0) {
      state.winnerId = current.playerId;
      await finishGame(room, state, seats, "rack");
      return;
    }
    advance(state);
    await settle(room, state, seats);
    if (state.finished) return;
    await saveRoom(room, state, "playing");
  }
}

function laterBotDelay() {
  return 10_000 + Math.floor(Math.random() * 10_001);
}

async function seatRandomBot(room: RoomRow, seats: SeatRow[]) {
  const taken = new Set(seats.map((s) => s.seat));
  let seat = 0;
  while (taken.has(seat)) seat++;
  const used = new Set(seats.map((s) => s.display_name));
  const names = BOT_NAMES.filter((name) => !used.has(name));
  const name = (names.length ? names : BOT_NAMES)[Math.floor(Math.random() * (names.length ? names.length : BOT_NAMES.length))];
  const avatar = BOT_AVATARS[Math.floor(Math.random() * BOT_AVATARS.length)];
  await sql(
    `insert into room_seats (room_id, player_id, seat, is_bot, display_name, avatar_preset)
     values ($1, $2, $3, true, $4, $5)`,
    [room.id, `bot:${randomUUID()}`, seat, name, avatar],
  );
}

async function fillWaitingBots(room: RoomRow) {
  if (room.status !== "waiting") return;
  const seats = await seatsOf(room.id);
  if (seats.length >= room.max_players) return;
  const now = Date.now();
  let nextAt = room.next_bot_at == null ? 0 : Number(room.next_bot_at);
  if (!nextAt) {
    const created = new Date(room.created_at).getTime();
    nextAt = (Number.isFinite(created) ? created : now) + 15_000;
    await sql("update rooms set next_bot_at = $2 where id = $1", [room.id, nextAt]);
    room.next_bot_at = nextAt;
  }
  if (now < nextAt) return;
  await seatRandomBot(room, seats);
  const next = await seatsOf(room.id);
  if (next.length >= room.max_players) {
    try {
      await startGame(room, next);
    } catch {
      await sql("update rooms set next_bot_at = $2, updated_at = now(), version = version + 1 where id = $1", [
        room.id,
        now + laterBotDelay(),
      ]);
    }
    return;
  }
  await sql("update rooms set next_bot_at = $2, updated_at = now(), version = version + 1 where id = $1", [
    room.id,
    now + laterBotDelay(),
  ]);
}

async function startGame(room: RoomRow, seats: SeatRow[]) {
  if (seats.length < 2) throw new Error("Need at least two players to start.");
  let pot = 0;
  for (const seat of seats) {
    if (seat.is_bot) continue;
    const rows = await sql<{ coins: number }>("select coins from players where id = $1", [seat.player_id]);
    if (!rows[0] || rows[0].coins < room.coin_cost) {
      throw new Error(`${seat.display_name} does not have enough coins.`);
    }
  }
  for (const seat of seats) {
    if (seat.is_bot) {
      // Table guests still fill the pot so winners earn the full table stakes.
      pot += room.coin_cost;
      continue;
    }
    await sql("update players set coins = coins - $2 where id = $1", [seat.player_id, room.coin_cost]);
    pot += room.coin_cost;
  }
  room.pot = pot;
  const deck = buildDeck();
  const gameSeats = seats.map((seat) => ({
    playerId: seat.player_id,
    hand: deck.splice(0, 14),
    melded: false,
    bot: seat.is_bot,
  }));
  const state: GameState = {
    seats: gameSeats,
    board: [],
    pool: deck,
    turn: 0,
    turnEndsAt: Date.now() + 75_000,
    botReadyAt: null,
    botCueSent: false,
    passes: 0,
    winnerId: null,
    finished: false,
    paidOut: false,
    result: null,
    lastEvent: "deal",
  };
  armBotThink(state);
  await saveRoom(room, state, "playing");
}

export async function listLobby(playerId: string) {
  const rooms = await sql<RoomRow & { seated: number; host_name: string }>(
    `select r.*, 
      (select count(*) from room_seats s where s.room_id = r.id) as seated,
      coalesce((select display_name from players p where p.id = r.host_id), 'Host') as host_name
     from rooms r
     where r.status = 'waiting'
     order by r.updated_at desc
     limit 40`,
  );
  const invites = await sql<{
    id: string;
    room_id: string;
    code: string;
    name: string;
    from_name: string;
    coin_cost: number;
  }>(
    `select i.id, i.room_id, r.code, r.name, p.display_name as from_name, r.coin_cost
     from invites i
     join rooms r on r.id = i.room_id
     join players p on p.id = i.from_id
     where i.to_id = $1 and r.status = 'waiting'
     order by i.created_at desc limit 10`,
    [playerId],
  );
  return {
    rooms: rooms.map((room) => ({
      id: room.id,
      code: room.code,
      name: room.name,
      hostName: room.host_name,
      maxPlayers: room.max_players,
      coinCost: room.coin_cost,
      seated: Number(room.seated),
      status: room.status,
    })),
    invites,
  };
}

export async function viewFor(player: PlayerRow) {
  const room = await currentRoomFor(player.id);
  const lobby = await listLobby(player.id);
  if (!room) return { room: null, lobby, serverNow: Date.now() };
  await fillWaitingBots(room);
  const afterFill = (await roomById(room.id)) ?? room;
  await runBotsAndTimeouts(afterFill);
  const fresh = (await roomById(room.id)) ?? afterFill;
  const seats = await seatsOf(fresh.id);
  const state = parseState(fresh.state);
  const chat = await sql<{
    id: string;
    player_id: string;
    kind: string;
    body: string;
    created_at: string | Date;
  }>(
    `select id, player_id, kind, body, created_at from chat_messages
     where room_id = $1 and created_at > now() - interval '12 seconds'
     order by created_at asc limit 30`,
    [fresh.id],
  );
  const meSeat = state?.seats.find((s) => s.playerId === player.id);
  return {
    serverNow: Date.now(),
    lobby,
    room: {
      id: fresh.id,
      code: fresh.code,
      name: fresh.name,
      hostId: fresh.host_id,
      maxPlayers: fresh.max_players,
      coinCost: fresh.coin_cost,
      status: fresh.status,
      pot: fresh.pot,
      version: fresh.version,
      turnPlayerId: state ? state.seats[state.turn]?.playerId ?? null : null,
      turnEndsAt: state?.turnEndsAt ?? null,
      botReadyAt: state?.botReadyAt ?? null,
      poolCount: state?.pool.length ?? 0,
      board: state?.board ?? [],
      hand: meSeat?.hand ?? [],
      melded: meSeat?.melded ?? false,
      lastEvent: state?.lastEvent ?? "",
      result: state?.result ?? null,
      winnerId: state?.winnerId ?? null,
      seats: seats.map((seat) => {
        const gameSeat = state?.seats.find((s) => s.playerId === seat.player_id);
        return {
          playerId: seat.player_id,
          seat: seat.seat,
          name: seat.display_name,
          avatarPreset: seat.avatar_preset,
          avatarImage: seat.avatar_image,
          bot: seat.is_bot,
          tileCount: gameSeat?.hand.length ?? 0,
          melded: gameSeat?.melded ?? false,
        };
      }),
      chat: chat.map((message) => ({
        id: message.id,
        playerId: message.player_id,
        kind: message.kind,
        body: message.body,
        at: new Date(message.created_at).getTime(),
      })),
    },
  };
}

function cleanName(value: unknown, fallback: string) {
  const text = String(value ?? "").trim().replace(/\s+/g, " ").slice(0, 24);
  return text || fallback;
}

export async function createRoom(player: PlayerRow, body: Record<string, unknown>) {
  const existing = await currentRoomFor(player.id);
  if (existing && existing.status !== "finished") throw new Error("Leave your current table first.");
  if (existing?.status === "finished") {
    await sql("delete from room_seats where room_id = $1 and player_id = $2", [existing.id, player.id]);
  }
  const maxPlayers = Math.min(4, Math.max(2, Number(body.maxPlayers) || 4));
  const coinCost = Math.min(100, Math.max(0, Number.isFinite(Number(body.coinCost)) ? Math.round(Number(body.coinCost)) : 20));
  if (player.coins < coinCost) throw new Error("You need more coins to open this table.");
  const id = randomUUID();
  let roomCode = code();
  for (let i = 0; i < 5; i++) {
    const clash = await sql("select id from rooms where code = $1", [roomCode]);
    if (!clash[0]) break;
    roomCode = code();
  }
  const name = cleanName(body.name, `${player.display_name}'s table`);
  await sql(
    `insert into rooms (id, code, name, host_id, max_players, coin_cost) values ($1, $2, $3, $4, $5, $6)`,
    [id, roomCode, name, player.id, maxPlayers, coinCost],
  );
  await sql(
    `insert into room_seats (room_id, player_id, seat, display_name, avatar_preset, avatar_image)
     values ($1, $2, 0, $3, $4, $5)`,
    [id, player.id, player.display_name, player.avatar_preset, player.avatar_image],
  );
  return id;
}

export async function joinRoom(player: PlayerRow, roomId: string) {
  const room = await roomById(roomId);
  if (!room || room.status !== "waiting") throw new Error("That table is no longer open.");
  const already = await currentRoomFor(player.id);
  if (already && already.id !== room.id && already.status !== "finished") {
    throw new Error("Leave your current table first.");
  }
  if (already?.status === "finished") {
    await sql("delete from room_seats where room_id = $1 and player_id = $2", [already.id, player.id]);
  }
  const seats = await seatsOf(room.id);
  if (seats.some((s) => s.player_id === player.id)) return;
  if (seats.length >= room.max_players) throw new Error("That table is full.");
  if (player.coins < room.coin_cost) throw new Error("You need more coins to sit here.");
  const taken = new Set(seats.map((s) => s.seat));
  let seat = 0;
  while (taken.has(seat)) seat++;
  await sql(
    `insert into room_seats (room_id, player_id, seat, display_name, avatar_preset, avatar_image)
     values ($1, $2, $3, $4, $5, $6)`,
    [room.id, player.id, seat, player.display_name, player.avatar_preset, player.avatar_image],
  );
  await sql("delete from invites where room_id = $1 and to_id = $2", [room.id, player.id]);
  const next = await seatsOf(room.id);
  if (next.length >= room.max_players) {
    await startGame(room, next);
  } else {
    await sql("update rooms set updated_at = now(), version = version + 1 where id = $1", [room.id]);
  }
}

export async function joinByCode(player: PlayerRow, raw: string) {
  const codeText = raw.trim().toUpperCase();
  const rows = await sql<RoomRow>("select * from rooms where code = $1", [codeText]);
  if (!rows[0]) throw new Error("No table uses that code.");
  await joinRoom(player, rows[0].id);
}

export async function leaveRoom(player: PlayerRow) {
  const room = await currentRoomFor(player.id);
  if (!room) return;
  if (room.status === "waiting") {
    await sql("delete from room_seats where room_id = $1 and player_id = $2", [room.id, player.id]);
    const left = await seatsOf(room.id);
    if (left.length === 0) {
      await sql("update rooms set status = 'closed', updated_at = now() where id = $1", [room.id]);
    } else if (room.host_id === player.id) {
      const nextHost = left.find((s) => !s.is_bot) ?? left[0];
      await sql("update rooms set host_id = $2, updated_at = now() where id = $1", [room.id, nextHost.player_id]);
    }
    return;
  }
  await sql("delete from room_seats where room_id = $1 and player_id = $2", [room.id, player.id]);
}

export async function startRoom(player: PlayerRow) {
  const room = await currentRoomFor(player.id);
  if (!room || room.status !== "waiting") throw new Error("This table cannot start.");
  if (room.host_id !== player.id) throw new Error("Only the host can start.");
  await startGame(room, await seatsOf(room.id));
}

export async function addBot(player: PlayerRow) {
  const room = await currentRoomFor(player.id);
  if (!room || room.status !== "waiting") throw new Error("Guests can only sit while the table is waiting.");
  if (room.host_id !== player.id) throw new Error("Only the host can seat a table guest.");
  const seats = await seatsOf(room.id);
  if (seats.length >= room.max_players) throw new Error("The table is full.");
  await seatRandomBot(room, seats);
  const next = await seatsOf(room.id);
  if (next.length >= room.max_players) await startGame(room, next);
}

export async function playTiles(player: PlayerRow, boardIds: string[][], handIds: string[]) {
  const room = await currentRoomFor(player.id);
  if (!room || room.status !== "playing") throw new Error("No game is in progress.");
  await runBotsAndTimeouts(room);
  const fresh = (await roomById(room.id))!;
  if (fresh.status !== "playing") throw new Error("The game has ended.");
  const state = parseState(fresh.state)!;
  const seatIndex = state.seats.findIndex((s) => s.playerId === player.id);
  if (seatIndex !== state.turn) throw new Error("It is not your turn.");
  if (!Array.isArray(boardIds) || !Array.isArray(handIds)) throw new Error("Invalid move.");
  if (boardIds.length > 40 || handIds.length > 40) throw new Error("Invalid move.");
  const { seat, board, hand } = resolveBoard(state, boardIds, handIds, player.id);
  const arranged = arrangeBoard(board);
  const check = validatePlay({
    previousBoard: state.board,
    previousHand: seat.hand,
    nextBoard: arranged,
    nextHand: hand,
    alreadyMelded: seat.melded,
  });
  if (!check.ok) throw new Error(check.error);
  seat.hand = hand;
  seat.melded = check.melded;
  state.board = arranged;
  state.passes = 0;
  state.lastEvent = "play";
  const seats = await seatsOf(fresh.id);
  if (seat.hand.length === 0) {
    state.winnerId = player.id;
    await finishGame(fresh, state, seats, "rack");
    return;
  }
  advance(state);
  await saveRoom(fresh, state, "playing");
}

export async function drawTile(player: PlayerRow) {
  const room = await currentRoomFor(player.id);
  if (!room || room.status !== "playing") throw new Error("No game is in progress.");
  const state = parseState(room.state)!;
  const seatIndex = state.seats.findIndex((s) => s.playerId === player.id);
  if (seatIndex !== state.turn) throw new Error("It is not your turn.");
  drawFor(state, seatIndex);
  advance(state);
  const seats = await seatsOf(room.id);
  await settle(room, state, seats);
  if (!state.finished) await saveRoom(room, state, "playing");
}

export async function sendChat(player: PlayerRow, kind: string, body: string) {
  const room = await currentRoomFor(player.id);
  if (!room) throw new Error("Join a table to chat.");
  const safeKind = kind === "emoji" ? "emoji" : "text";
  const text = body.trim().slice(0, 80);
  if (!text) throw new Error("Say something first.");
  if (safeKind === "emoji" && text.length > 8) throw new Error("Pick one emote.");
  await sql(
    `insert into chat_messages (id, room_id, player_id, kind, body) values ($1, $2, $3, $4, $5)`,
    [randomUUID(), room.id, player.id, safeKind, text],
  );
}

export async function inviteFriend(player: PlayerRow, friendId: string) {
  const room = await currentRoomFor(player.id);
  if (!room || room.status !== "waiting") throw new Error("Invite friends while the table is waiting.");
  const friends = await sql(
    `select id from friendships where status = 'accepted' and ((from_id = $1 and to_id = $2) or (from_id = $2 and to_id = $1))`,
    [player.id, friendId],
  );
  if (!friends[0]) throw new Error("You can invite friends only.");
  await sql(`insert into invites (id, room_id, from_id, to_id) values ($1, $2, $3, $4)`, [
    randomUUID(),
    room.id,
    player.id,
    friendId,
  ]);
}

export async function quickPlay(player: PlayerRow, body: Record<string, unknown> = {}) {
  const open = await sql<RoomRow & { seated: number }>(
    `select r.*, (select count(*) from room_seats s where s.room_id = r.id) as seated
     from rooms r where r.status = 'waiting' order by r.coin_cost asc, r.updated_at asc limit 20`,
  );
  const fit = open.find((room) => Number(room.seated) < room.max_players && player.coins >= room.coin_cost && room.host_id !== player.id);
  if (fit) {
    await joinRoom(player, fit.id);
    return;
  }
  const fallback = typeof body.name === "string" && body.name.trim() ? body.name : `${player.display_name}'s table`;
  await createRoom(player, { maxPlayers: 4, coinCost: 20, name: fallback });
}
