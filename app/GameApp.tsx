"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  applyDocumentLang,
  chatPhrases,
  detectLang,
  saveLang,
  t,
  translateChatBody,
  translateError,
  type Lang,
} from "../lib/i18n";
import { arrangeBoard, arrangeSet } from "../lib/rules";

type Tile = { id: string; color: "red" | "blue" | "amber" | "ink"; value: number; joker: boolean };
type Me = {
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
type Seat = {
  playerId: string;
  seat: number;
  name: string;
  avatarPreset: string;
  avatarImage: string | null;
  bot: boolean;
  tileCount: number;
  melded: boolean;
};
type Room = {
  id: string;
  code: string;
  name: string;
  hostId: string;
  maxPlayers: number;
  coinCost: number;
  status: string;
  pot: number;
  turnPlayerId: string | null;
  turnEndsAt: number | null;
  botReadyAt: number | null;
  poolCount: number;
  board: Tile[][];
  hand: Tile[];
  melded: boolean;
  lastEvent: string;
  result: { playerId: string; name: string; place: number; points: number; coins: number }[] | null;
  seats: Seat[];
  chat: { id: string; playerId: string; kind: string; body: string; at: number }[];
};
type LobbyRoom = {
  id: string;
  code: string;
  name: string;
  hostName: string;
  maxPlayers: number;
  coinCost: number;
  seated: number;
};
type Snapshot = {
  me: Me;
  room: Room | null;
  lobby: { rooms: LobbyRoom[]; invites: { id: string; room_id: string; code: string; name: string; from_name: string; coin_cost: number }[] };
  social: {
    friends: { id: string; displayName: string; avatarPreset: string; avatarImage: string | null; coins: number }[];
    incoming: { id: string; playerId: string; displayName: string; avatarPreset: string; avatarImage: string | null }[];
    outgoing: { id: string; playerId: string; displayName: string }[];
  };
  people?: { id: string; displayName: string; avatarPreset: string; avatarImage: string | null }[];
  serverNow: number;
  error?: string;
};

const PRESETS = ["a0", "a1", "a2", "a3", "b0", "b1", "b2", "b3"];
const EMOTES = ["😀", "😂", "😍", "😮", "😢", "😡", "👏", "🔥", "🎉", "😎", "🤔", "👍"];

function portrait(preset: string, image: string | null) {
  if (image) return image;
  return `/art/avatar-${preset}.jpg`;
}

function Icon({ name }: { name: string }) {
  const common = { fill: "none", stroke: "currentColor", strokeWidth: 1.8, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
  if (name === "play") return <svg viewBox="0 0 24 24" {...common}><path d="M8 6v12l10-6z" fill="currentColor" stroke="none" /></svg>;
  if (name === "rooms") return <svg viewBox="0 0 24 24" {...common}><rect x="4" y="5" width="16" height="14" rx="3" /><path d="M8 9h8M8 13h5" /></svg>;
  if (name === "friends") return <svg viewBox="0 0 24 24" {...common}><circle cx="9" cy="9" r="3" /><path d="M4 18c.6-2.4 2.4-4 5-4s4.4 1.6 5 4" /><circle cx="16.5" cy="9.5" r="2.2" /><path d="M15 18c.4-1.6 1.6-2.8 3.4-3.2" /></svg>;
  if (name === "me") return <svg viewBox="0 0 24 24" {...common}><circle cx="12" cy="8" r="3.2" /><path d="M5.5 19c.8-3.2 3.2-5 6.5-5s5.7 1.8 6.5 5" /></svg>;
  if (name === "sound") return <svg viewBox="0 0 24 24" {...common}><path d="M5 10v4h3l4 3V7L8 10H5z" /><path d="M16 9.5a4 4 0 0 1 0 5" /></svg>;
  if (name === "mute") return <svg viewBox="0 0 24 24" {...common}><path d="M5 10v4h3l4 3V7L8 10H5z" /><path d="M16 10l4 4M20 10l-4 4" /></svg>;
  return null;
}

let audioCtx: AudioContext | null = null;
function buzz(ctx: AudioContext, start: number, duration: number, volume: number) {
  const sampleRate = ctx.sampleRate;
  const count = Math.max(1, Math.floor(sampleRate * duration));
  const buffer = ctx.createBuffer(1, count, sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < count; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / count);
  const src = ctx.createBufferSource();
  const filter = ctx.createBiquadFilter();
  const gain = ctx.createGain();
  src.buffer = buffer;
  filter.type = "bandpass";
  filter.frequency.value = 1800;
  filter.Q.value = 0.7;
  gain.gain.setValueAtTime(volume, start);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
  src.connect(filter).connect(gain).connect(ctx.destination);
  src.start(start);
  src.stop(start + duration + 0.02);
}
function blip(ctx: AudioContext, freq: number, start: number, duration: number, type: OscillatorType, volume: number) {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, start);
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(volume, start + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
  osc.connect(gain).connect(ctx.destination);
  osc.start(start);
  osc.stop(start + duration + 0.02);
}
function tone(kind: string, enabled: boolean) {
  if (!enabled || typeof window === "undefined") return;
  audioCtx ??= new AudioContext();
  const ctx = audioCtx;
  const now = ctx.currentTime;
  if (kind === "tap") {
    buzz(ctx, now, 0.045, 0.045);
    blip(ctx, 640, now, 0.07, "triangle", 0.04);
    return;
  }
  if (kind === "place") {
    buzz(ctx, now, 0.06, 0.07);
    blip(ctx, 420, now, 0.08, "square", 0.03);
    blip(ctx, 680, now + 0.04, 0.1, "triangle", 0.05);
    return;
  }
  if (kind === "draw") {
    buzz(ctx, now, 0.08, 0.05);
    blip(ctx, 260, now, 0.12, "sine", 0.05);
    blip(ctx, 330, now + 0.07, 0.1, "sine", 0.035);
    return;
  }
  if (kind === "chat") {
    blip(ctx, 740, now, 0.08, "sine", 0.04);
    blip(ctx, 980, now + 0.06, 0.1, "sine", 0.03);
    return;
  }
  if (kind === "error") {
    blip(ctx, 180, now, 0.16, "sawtooth", 0.045);
    buzz(ctx, now, 0.1, 0.03);
    return;
  }
  if (kind === "start") {
    [392, 494, 587].forEach((freq, i) => blip(ctx, freq, now + i * 0.08, 0.14, "triangle", 0.05));
    buzz(ctx, now, 0.12, 0.04);
    return;
  }
  if (kind === "win") {
    [523, 659, 784, 1046].forEach((freq, i) => blip(ctx, freq, now + i * 0.1, 0.22, "triangle", 0.055));
    buzz(ctx, now + 0.05, 0.18, 0.035);
    return;
  }
  blip(ctx, 440, now, 0.1, "sine", 0.04);
}

export function GameApp() {
  const [lang, setLang] = useState<Lang>("he");
  const langRef = useRef<Lang>("he");
  langRef.current = lang;
  const [snap, setSnap] = useState<Snapshot | null>(null);
  const [gate, setGate] = useState(true);
  const [wantFullscreen, setWantFullscreen] = useState(false);
  const [fsPrompt, setFsPrompt] = useState(false);
  const [isPortrait, setIsPortrait] = useState(false);
  const [phoneLike, setPhoneLike] = useState(false);
  const [tab, setTab] = useState<"play" | "rooms" | "friends" | "me">("play");
  const [toast, setToast] = useState("");
  const [createOpen, setCreateOpen] = useState(false);
  const [rulesOpen, setRulesOpen] = useState(false);
  const [nameDraft, setNameDraft] = useState("");
  const [query, setQuery] = useState("");
  const [people, setPeople] = useState<Snapshot["people"]>([]);
  const [codeDraft, setCodeDraft] = useState("");
  const [roomName, setRoomName] = useState("");
  const [maxPlayers, setMaxPlayers] = useState(4);
  const [coinCost, setCoinCost] = useState(20);
  const [customChat, setCustomChat] = useState("");
  const [chatOpen, setChatOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const chatRef = useRef<HTMLDivElement | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [draftBoard, setDraftBoard] = useState<Tile[][] | null>(null);
  const [draftHand, setDraftHand] = useState<Tile[] | null>(null);
  const [drag, setDrag] = useState<{ id: string; tile: Tile; x: number; y: number } | null>(null);
  const [dropHint, setDropHint] = useState<string | null>(null);
  const boardRef = useRef<Tile[][] | null>(null);
  const handRef = useRef<Tile[] | null>(null);
  const turnHandRef = useRef<string[]>([]);
  const rackOrderRef = useRef<string[]>([]);
  const ignoreClick = useRef(false);
  boardRef.current = draftBoard;
  handRef.current = draftHand;
  const [now, setNow] = useState(Date.now());
  const lastVersion = useRef("");
  const lastTurnRef = useRef("");
  const soundOn = snap?.me.soundOn ?? true;

  function rememberRackOrder(tiles: Tile[]) {
    rackOrderRef.current = tiles.map((tile) => tile.id);
  }

  function orderedHand(serverHand: Tile[]) {
    if (!rackOrderRef.current.length) return [...serverHand];
    const byId = new Map(serverHand.map((tile) => [tile.id, tile]));
    const next: Tile[] = [];
    for (const id of rackOrderRef.current) {
      const tile = byId.get(id);
      if (!tile) continue;
      next.push(tile);
      byId.delete(id);
    }
    for (const tile of serverHand) {
      if (byId.has(tile.id)) next.push(tile);
    }
    return next;
  }

  async function call(body?: Record<string, unknown>) {
    const res = await fetch("/api/game", {
      method: body ? "POST" : "GET",
      headers: body ? { "content-type": "application/json" } : undefined,
      body: body ? JSON.stringify(body) : undefined,
    });
    const data = (await res.json()) as Snapshot;
    if (data.me) setSnap(data);
    if (data.people) setPeople(data.people);
    if (data.error) {
      setToast(translateError(langRef.current, data.error));
      tone("error", soundOn);
    }
    return data;
  }

  useEffect(() => {
    const standalone =
      window.matchMedia("(display-mode: standalone), (display-mode: fullscreen)").matches ||
      (navigator as Navigator & { standalone?: boolean }).standalone === true;
    if (standalone) {
      setGate(false);
      setWantFullscreen(true);
    } else if (sessionStorage.getItem("tileclub_fs") === "1") {
      setGate(false);
      setWantFullscreen(true);
    }

    const measure = () => {
      const touch = window.matchMedia("(pointer: coarse)").matches || navigator.maxTouchPoints > 0;
      setPhoneLike(touch);
      setIsPortrait(window.innerHeight > window.innerWidth);
    };
    measure();
    window.addEventListener("resize", measure);
    window.addEventListener("orientationchange", measure);

    const lock = () => {
      const orientation = screen.orientation as ScreenOrientation & { lock?: (mode: string) => Promise<void> };
      orientation.lock?.("landscape").catch(() => undefined);
    };
    if (standalone) lock();

    const syncFullscreen = () => {
      const active = Boolean(document.fullscreenElement);
      if (sessionStorage.getItem("tileclub_fs") === "1" && !active && document.visibilityState === "visible") {
        setFsPrompt(true);
      }
      if (active) setFsPrompt(false);
      lock();
    };
    const onVis = () => {
      if (document.visibilityState === "visible") syncFullscreen();
    };
    document.addEventListener("visibilitychange", onVis);
    document.addEventListener("fullscreenchange", syncFullscreen);
    window.addEventListener("pageshow", syncFullscreen);
    window.addEventListener("focus", syncFullscreen);
    return () => {
      window.removeEventListener("resize", measure);
      window.removeEventListener("orientationchange", measure);
      document.removeEventListener("visibilitychange", onVis);
      document.removeEventListener("fullscreenchange", syncFullscreen);
      window.removeEventListener("pageshow", syncFullscreen);
      window.removeEventListener("focus", syncFullscreen);
    };
  }, []);

  async function enterApp() {
    const root = document.documentElement as HTMLElement & {
      webkitRequestFullscreen?: () => Promise<void> | void;
    };
    try {
      if (!document.fullscreenElement) {
        if (root.requestFullscreen) await root.requestFullscreen({ navigationUI: "hide" });
        else root.webkitRequestFullscreen?.();
      }
    } catch {
      // Fullscreen can be refused; the app still fills the window.
    }
    try {
      const orientation = screen.orientation as ScreenOrientation & { lock?: (mode: string) => Promise<void> };
      await orientation.lock?.("landscape");
    } catch {
      // Some browsers only allow the lock after install or fullscreen.
    }
    try {
      sessionStorage.setItem("tileclub_fs", "1");
    } catch {
      // ignore
    }
    setWantFullscreen(true);
    setFsPrompt(false);
    setGate(false);
  }

  useEffect(() => {
    const viewport = window.visualViewport;
    const reveal = () => {
      const active = document.activeElement;
      if (!(active instanceof HTMLElement) || !active.matches("input, textarea, select")) return;
      active.scrollIntoView({ block: "center", inline: "nearest" });
      const panel = active.closest(".panel, .screen, .sheet .panel");
      if (panel instanceof HTMLElement) {
        const box = active.getBoundingClientRect();
        const visibleBottom = (viewport?.offsetTop ?? 0) + (viewport?.height ?? window.innerHeight) - 12;
        if (box.bottom > visibleBottom || box.top < (viewport?.offsetTop ?? 0) + 8) {
          active.scrollIntoView({ block: "center", inline: "nearest" });
        }
      }
    };
    const apply = () => {
      const height = viewport?.height ?? window.innerHeight;
      const top = viewport?.offsetTop ?? 0;
      const covered = Math.max(0, window.innerHeight - height - top);
      document.documentElement.style.setProperty("--vvh", `${Math.round(height)}px`);
      document.documentElement.style.setProperty("--vvtop", `${Math.round(top)}px`);
      document.documentElement.style.setProperty("--keyboard", `${Math.round(covered)}px`);
      const focused = document.activeElement instanceof HTMLElement && document.activeElement.matches("input, textarea, select");
      document.documentElement.classList.toggle("keyboard-open", covered > 60 || height < window.innerHeight - 60 || (focused && height < 280));
      window.setTimeout(reveal, 50);
    };
    const onFocus = () => {
      apply();
      window.setTimeout(reveal, 280);
      window.setTimeout(reveal, 600);
    };
    apply();
    viewport?.addEventListener("resize", apply);
    viewport?.addEventListener("scroll", apply);
    window.addEventListener("resize", apply);
    window.addEventListener("focusin", onFocus);
    window.addEventListener("focusout", apply);
    return () => {
      viewport?.removeEventListener("resize", apply);
      viewport?.removeEventListener("scroll", apply);
      window.removeEventListener("resize", apply);
      window.removeEventListener("focusin", onFocus);
      window.removeEventListener("focusout", apply);
    };
  }, []);

  useEffect(() => {
    const next = detectLang();
    setLang(next);
    applyDocumentLang(next);
  }, []);

  useEffect(() => {
    applyDocumentLang(lang);
  }, [lang]);

  function setAppLang(next: Lang) {
    setLang(next);
    saveLang(next);
    applyDocumentLang(next);
  }

  useEffect(() => {
    call().catch(() => setToast(t(lang, "reachTable")));
    const poll = setInterval(() => {
      call({ type: "sync" }).catch(() => undefined);
    }, 900);
    const clock = setInterval(() => setNow(Date.now()), 500);
    return () => {
      clearInterval(poll);
      clearInterval(clock);
    };
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(""), 2600);
    return () => clearTimeout(t);
  }, [toast]);

  const room = snap?.room ?? null;
  const myTurn = Boolean(room && snap && room.turnPlayerId === snap.me.id && room.status === "playing");

  useEffect(() => {
    if (!room || room.status !== "playing") {
      setDraftBoard(null);
      setDraftHand(null);
      lastVersion.current = "";
      rackOrderRef.current = [];
      return;
    }
    const handSet = [...room.hand.map((t) => t.id)].sort().join(",");
    const boardKey = room.board.map((set) => set.map((t) => t.id).join("-")).join("|");
    const key = `${room.id}:${room.turnPlayerId}:${handSet}:${boardKey}`;
    if (key === lastVersion.current) return;
    const freshDeal = room.lastEvent === "deal" || !lastVersion.current.startsWith(`${room.id}:`);
    const turnChanged = lastTurnRef.current !== room.turnPlayerId;
    lastVersion.current = key;
    lastTurnRef.current = room.turnPlayerId ?? "";
    setDraftBoard(arrangeBoard(room.board));
    if (freshDeal) {
      rememberRackOrder(room.hand);
      setDraftHand([...room.hand]);
      turnHandRef.current = room.hand.map((t) => t.id);
      setSelected(null);
    } else {
      const nextHand = orderedHand(room.hand);
      rememberRackOrder(nextHand);
      setDraftHand(nextHand);
      if (turnChanged && room.turnPlayerId === snap?.me.id) {
        turnHandRef.current = room.hand.map((t) => t.id);
        setSelected(null);
      }
    }
    if (room.lastEvent === "deal") tone("start", soundOn);
    if (room.lastEvent === "play") tone("place", soundOn);
    if (room.lastEvent === "draw") tone("draw", soundOn);
  }, [room, soundOn, snap?.me.id]);

  const board = draftBoard ?? room?.board ?? [];
  const hand = draftHand ?? room?.hand ?? [];

  const bubbles = useMemo(() => {
    const map = new Map<string, { body: string; kind: string; at: number }>();
    for (const message of room?.chat ?? []) {
      if (now - message.at < 5000) map.set(message.playerId, message);
    }
    return map;
  }, [room?.chat, now]);

  function pickTile(id: string) {
    tone("tap", soundOn);
    setSelected((cur) => (cur === id ? null : id));
  }

  function targetAt(x: number, y: number) {
    const stack = document.elementsFromPoint(x, y);
    for (const node of stack) {
      if (!(node instanceof Element)) continue;
      const hit = node.closest("[data-drop]") as HTMLElement | null;
      if (hit) return hit;
    }
    return null;
  }

  function hintFor(hit: HTMLElement | null) {
    if (!hit) return null;
    const kind = hit.dataset.drop;
    if (kind === "board-tile") return `set-${hit.closest("[data-drop='set']")?.getAttribute("data-index") ?? ""}`;
    if (kind === "set") return `set-${hit.dataset.index ?? ""}`;
    if (kind === "felt") return "felt";
    if (kind === "rack" || kind === "rack-tile") return "rack";
    return null;
  }

  function insertBeside(list: Tile[], tile: Tile, anchorId: string | null, before: boolean) {
    const next = list.filter((item) => item.id !== tile.id);
    if (!anchorId) {
      next.push(tile);
      return next;
    }
    const index = next.findIndex((item) => item.id === anchorId);
    if (index < 0) {
      next.push(tile);
      return next;
    }
    next.splice(before ? index : index + 1, 0, tile);
    return next;
  }

  function dropTile(tileId: string, x: number, y: number) {
    const boardNow = boardRef.current;
    const handNow = handRef.current;
    if (!boardNow || !handNow) return;
    const tile = handNow.find((item) => item.id === tileId) ?? boardNow.flat().find((item) => item.id === tileId);
    if (!tile) return;
    const hit = targetAt(x, y);
    if (!hit) return;

    const kind = hit.dataset.drop;
    const fromHand = handNow.some((item) => item.id === tileId);
    const startedInHand = turnHandRef.current.includes(tileId) || fromHand;

    if (kind === "rack" || kind === "rack-tile") {
      if (!startedInHand) {
        setToast(t(langRef.current, "tableTilesStay"));
        tone("error", soundOn);
        return;
      }
      const anchorId = kind === "rack-tile" ? hit.dataset.id ?? null : null;
      const before = anchorId ? x < hit.getBoundingClientRect().left + hit.getBoundingClientRect().width / 2 : false;
      const nextHand = insertBeside(handNow, tile, anchorId === tileId ? null : anchorId, before);
      const nextBoard = boardNow.map((set) => set.filter((item) => item.id !== tileId)).filter((set) => set.length > 0);
      rememberRackOrder(nextHand);
      setDraftHand(nextHand);
      setDraftBoard(nextBoard);
      tone("place", soundOn);
      return;
    }

    const setNode = kind === "set" ? hit : kind === "board-tile" ? (hit.closest("[data-drop='set']") as HTMLElement | null) : null;
    if (setNode) {
      const setIndex = Number(setNode.dataset.index);
      const target = boardNow[setIndex];
      if (!target) return;
      const anchor = kind === "board-tile" ? hit : null;
      const anchorId = anchor?.dataset.id ?? null;
      const before = anchor ? x < anchor.getBoundingClientRect().left + anchor.getBoundingClientRect().width / 2 : false;
      const remainingIds = target.filter((item) => item.id !== tileId).map((item) => item.id);
      const stripped = boardNow.map((set) => set.filter((item) => item.id !== tileId));
      let placed = false;
      const nextBoard = stripped.map((set, index) => {
        const same = index === setIndex || (remainingIds.length > 0 && remainingIds.every((id) => set.some((item) => item.id === id)) && set.length === remainingIds.length);
        if (!same || placed) return set;
        placed = true;
        if (anchorId && anchorId !== tileId) return arrangeSet(insertBeside(set, tile, anchorId, before));
        return arrangeSet([...set, tile]);
      });
      if (!placed) nextBoard.push(arrangeSet([tile]));
      const nextHand = handNow.filter((item) => item.id !== tileId);
      rememberRackOrder(nextHand);
      setDraftBoard(nextBoard.filter((set) => set.length > 0));
      setDraftHand(nextHand);
      tone("place", soundOn);
      return;
    }

    if (kind === "felt") {
      const nextBoard = boardNow.map((set) => set.filter((item) => item.id !== tileId)).filter((set) => set.length > 0);
      nextBoard.push(arrangeSet([tile]));
      const nextHand = handNow.filter((item) => item.id !== tileId);
      rememberRackOrder(nextHand);
      setDraftBoard(nextBoard);
      setDraftHand(nextHand);
      tone("place", soundOn);
    }
  }

  function onTilePointerDown(event: React.PointerEvent<HTMLButtonElement>, tile: Tile) {
    if (event.pointerType === "mouse" && event.button !== 0) return;
    event.preventDefault();
    event.stopPropagation();
    const startX = event.clientX;
    const startY = event.clientY;
    const pointerId = event.pointerId;
    let active = false;

    const move = (ev: PointerEvent) => {
      if (ev.pointerId !== pointerId) return;
      if (!active && Math.hypot(ev.clientX - startX, ev.clientY - startY) > 8) {
        active = true;
        setSelected(tile.id);
      }
      if (!active) return;
      setDrag({ id: tile.id, tile, x: ev.clientX, y: ev.clientY });
      setDropHint(hintFor(targetAt(ev.clientX, ev.clientY)));
    };
    const finish = (ev: PointerEvent) => {
      if (ev.pointerId !== pointerId) return;
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", finish);
      window.removeEventListener("pointercancel", cancel);
      if (active) {
        ignoreClick.current = true;
        dropTile(tile.id, ev.clientX, ev.clientY);
        setDrag(null);
        setDropHint(null);
        setSelected(null);
        window.setTimeout(() => {
          ignoreClick.current = false;
        }, 40);
      } else {
        pickTile(tile.id);
      }
    };
    const cancel = (ev: PointerEvent) => {
      if (ev.pointerId !== pointerId) return;
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", finish);
      window.removeEventListener("pointercancel", cancel);
      setDrag(null);
      setDropHint(null);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", finish);
    window.addEventListener("pointercancel", cancel);
  }

  function placeOnSet(index: number) {
    if (!selected || !draftBoard || !draftHand) return;
    const fromHand = draftHand.find((t) => t.id === selected);
    const fromBoard = draftBoard.flat().find((t) => t.id === selected);
    const tile = fromHand ?? fromBoard;
    if (!tile) return;
    const nextBoard = draftBoard.map((set) => set.filter((t) => t.id !== tile.id));
    nextBoard[index] = arrangeSet([...nextBoard[index], tile]);
    const nextHand = fromHand ? draftHand.filter((t) => t.id !== tile.id) : draftHand;
    rememberRackOrder(nextHand);
    setDraftBoard(nextBoard.filter((set) => set.length > 0));
    setDraftHand(nextHand);
    setSelected(null);
    tone("place", soundOn);
  }

  function placeNewSet() {
    if (!selected || !draftBoard || !draftHand) return;
    const tile = draftHand.find((t) => t.id === selected) ?? draftBoard.flat().find((t) => t.id === selected);
    if (!tile) return;
    const nextBoard = draftBoard.map((set) => set.filter((t) => t.id !== tile.id)).filter((set) => set.length > 0);
    nextBoard.push(arrangeSet([tile]));
    const nextHand = draftHand.some((t) => t.id === tile.id) ? draftHand.filter((t) => t.id !== tile.id) : draftHand;
    rememberRackOrder(nextHand);
    setDraftBoard(nextBoard);
    setDraftHand(nextHand);
    setSelected(null);
    tone("place", soundOn);
  }

  function returnSelected() {
    if (!selected || !draftBoard || !draftHand || !room) return;
    const tile = draftBoard.flat().find((t) => t.id === selected);
    if (!tile) return;
    if (!room.hand.some((t) => t.id === tile.id) && !draftHand.some((t) => t.id === tile.id)) {
      setToast(t(langRef.current, "tableTilesStay"));
      return;
    }
    const nextHand = draftHand.some((t) => t.id === tile.id) ? draftHand : [...draftHand, tile];
    rememberRackOrder(nextHand);
    setDraftBoard(draftBoard.map((set) => set.filter((t) => t.id !== tile.id)).filter((set) => set.length > 0));
    setDraftHand(nextHand);
    setSelected(null);
  }

  function resetTurn() {
    if (!room) return;
    setDraftBoard(arrangeBoard(room.board));
    const nextHand = orderedHand(room.hand);
    rememberRackOrder(nextHand);
    setDraftHand(nextHand);
    setSelected(null);
  }

  function sortHand(mode: "numbers" | "colors") {
    if (!draftHand) return;
    const order = { red: 0, blue: 1, amber: 2, ink: 3 };
    // Numbers (123) = same colors in sequence for runs.
    // Colors = same numbers together for groups.
    const next = [...draftHand].sort((a, b) => {
      if (a.joker) return 1;
      if (b.joker) return -1;
      if (mode === "numbers") return order[a.color] - order[b.color] || a.value - b.value;
      return a.value - b.value || order[a.color] - order[b.color];
    });
    rememberRackOrder(next);
    setDraftHand(next);
    tone("tap", soundOn);
  }

  async function commit() {
    if (!draftBoard || !draftHand) return;
    const board = arrangeBoard(draftBoard);
    setDraftBoard(board);
    const data = await call({
      type: "play",
      board: board.map((set) => set.map((t) => t.id)),
      hand: draftHand.map((t) => t.id),
    });
    if (!data.error) tone("place", soundOn);
  }

  async function onPhoto(file: File | undefined) {
    if (!file) return;
    const bitmap = await createImageBitmap(file);
    const canvas = document.createElement("canvas");
    canvas.width = 160;
    canvas.height = 160;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const side = Math.min(bitmap.width, bitmap.height);
    ctx.drawImage(bitmap, (bitmap.width - side) / 2, (bitmap.height - side) / 2, side, side, 0, 0, 160, 160);
    await call({ type: "profile", avatarImage: canvas.toDataURL("image/jpeg", 0.82) });
  }

  if (gate) {
    return (
      <div className="gate">
        <img className="mark" src="/art/icon.jpg" alt="" />
        <h1>{t(lang, "brand")}</h1>
        <p>{t(lang, "gateBlurb")}</p>
        <button className="btn primary" onClick={() => enterApp()}>{t(lang, "playFullscreen")}</button>
      </div>
    );
  }

  const restoreFs =
    wantFullscreen && fsPrompt ? (
      <button type="button" className="fs-restore" onClick={() => void enterApp()}>
        {t(lang, "restoreFullscreen")}
      </button>
    ) : null;

  const rotate = phoneLike && isPortrait ? (
    <div className="rotate">
      <img className="mark" src="/art/icon.jpg" alt="" />
      <h2>{t(lang, "rotateTitle")}</h2>
      <p>{t(lang, "rotateBlurb")}</p>
      <button className="btn primary" onClick={() => enterApp()}>{t(lang, "lockLandscape")}</button>
    </div>
  ) : null;

  if (!snap) {
    return (
      <div className="welcome">
        <div className="panel">
          <img className="mark" src="/art/icon.jpg" alt="" />
          <h1>{t(lang, "brand")}</h1>
          <p className="muted">{t(lang, "settingTable")}</p>
        </div>
        {rotate}
        {restoreFs}
      </div>
    );
  }

  if (!snap.me.named) {
    return (
      <div className="welcome">
        <div className="panel">
          <img className="mark" src="/art/icon.jpg" alt="" />
          <h1>{t(lang, "welcomeTitle")}</h1>
          <p className="muted">{t(lang, "welcomeBlurb")}</p>
          <label className="field">
            <span>{t(lang, "displayName")}</span>
            <input value={nameDraft} onChange={(e) => setNameDraft(e.target.value)} maxLength={18} placeholder={t(lang, "yourName")} />
          </label>
          <button
            className="btn primary block"
            onClick={() => call({ type: "profile", displayName: nameDraft }).then(() => tone("start", true))}
          >
            {t(lang, "enterClub")}
          </button>
        </div>
        {toast && <div className="toast">{toast}</div>}
        {rotate}
        {restoreFs}
      </div>
    );
  }

  const inGame = room && (room.status === "playing" || room.status === "finished");
  const waiting = room && room.status === "waiting";

  return (
    <div className={`app ${inGame ? "playing" : ""}`}>
      {!inGame && (
        <header className="topbar">
          <div className="brand">
            <img src="/art/icon.jpg" alt="" />
            {t(lang, "brand")}
          </div>
          <div className="spacer" />
          <div className="coinpill">
            <img src="/art/coin.jpg" alt="" />
            {snap.me.coins}
          </div>
          <button
            className="iconbtn"
            aria-label={snap.me.soundOn ? t(lang, "muteSounds") : t(lang, "unmuteSounds")}
            onClick={() => call({ type: "profile", soundOn: !snap.me.soundOn })}
          >
            <Icon name={snap.me.soundOn ? "sound" : "mute"} />
          </button>
          <button className="iconbtn" aria-label={t(lang, "fullscreen")} onClick={() => enterApp()}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              <path d="M8 4H4v4M16 4h4v4M8 20H4v-4M16 20h4v-4" />
            </svg>
          </button>
        </header>
      )}

      {waiting && room && (
        <main className="screen wait-fit">
          <div className="wait-bar">
            <div>
              <div className="muted">{t(lang, "waiting")} · {room.code}</div>
              <strong className="wait-title">{room.name}</strong>
            </div>
            <div className="chips">
              <span className="chip">{room.seats.length}/{room.maxPlayers}</span>
              <span className="chip">{room.coinCost} {t(lang, "coinsWord")}</span>
            </div>
          </div>
          <div className="seats seats-row">
            {Array.from({ length: room.maxPlayers }).map((_, i) => {
              const seat = room.seats.find((s) => s.seat === i);
              if (!seat) return <div className="seat empty" key={i}>{t(lang, "openSeat")}</div>;
              const bubble = bubbles.get(seat.playerId);
              return (
                <div className="seat" key={seat.playerId}>
                  <img className="avatar" src={portrait(seat.avatarPreset, seat.avatarImage)} alt="" />
                  <div className="seat-copy">
                    <strong>{seat.name}</strong>
                    <div className="muted">{seat.playerId === room.hostId ? t(lang, "host") : t(lang, "ready")}</div>
                  </div>
                  {bubble && <div className={`bubble ${bubble.kind === "emoji" ? "emoji" : ""}`}>{translateChatBody(lang, bubble.body)}</div>}
                </div>
              );
            })}
          </div>
          <div className="wait-actions">
            {room.hostId === snap.me.id && (
              <>
                <button className="btn primary" onClick={() => call({ type: "startRoom" })} disabled={room.seats.length < 2}>{t(lang, "start")}</button>
                <button className="btn" onClick={() => call({ type: "addBot" })}>{t(lang, "addGuest")}</button>
              </>
            )}
            <button className="btn" onClick={() => setChatOpen((v) => !v)}>{t(lang, "chat")}</button>
            {room.hostId === snap.me.id && snap.social.friends.length > 0 && (
              <button className="btn" onClick={() => setMenuOpen(true)}>{t(lang, "invite")}</button>
            )}
            <button className="btn coral" onClick={() => call({ type: "leaveRoom" })}>{t(lang, "leave")}</button>
          </div>
          <p className="hint compact">{t(lang, "waitHint")}</p>
          {chatOpen && (
            <div className="drawer" onClick={() => setChatOpen(false)}>
              <div className="drawer-panel" ref={chatRef} onClick={(e) => e.stopPropagation()}>
                <div className="drawer-head">
                  <strong>{t(lang, "chat")}</strong>
                  <button className="btn small" onClick={() => setChatOpen(false)}>{t(lang, "close")}</button>
                </div>
                <ChatPanel lang={lang} customChat={customChat} setCustomChat={setCustomChat} onSend={(kind, body) => call({ type: "chat", kind, body })} />
              </div>
            </div>
          )}
          {menuOpen && room.hostId === snap.me.id && (
            <div className="drawer" onClick={() => setMenuOpen(false)}>
              <div className="drawer-panel" onClick={(e) => e.stopPropagation()}>
                <div className="drawer-head">
                  <strong>{t(lang, "inviteFriends")}</strong>
                  <button className="btn small" onClick={() => setMenuOpen(false)}>{t(lang, "close")}</button>
                </div>
                {snap.social.friends.map((friend) => (
                  <div className="person" key={friend.id}>
                    <img className="avatar sm" src={portrait(friend.avatarPreset, friend.avatarImage)} alt="" />
                    <div className="grow"><strong>{friend.displayName}</strong></div>
                    <button className="btn small" onClick={() => call({ type: "invite", playerId: friend.id })}>{t(lang, "invite")}</button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </main>
      )}

      {inGame && room && (
        <main className="screen table-screen board-fit">
          {(() => {
            const turnSeat = room.seats.find((s) => s.playerId === room.turnPlayerId);
            const thinking =
              room.status === "playing" &&
              !!turnSeat &&
              turnSeat.playerId !== snap.me.id &&
              !!room.botReadyAt &&
              room.botReadyAt > now;
            const turnLabel =
              room.status !== "playing"
                ? t(lang, "gameOver")
                : myTurn
                  ? t(lang, "yourTurn")
                  : thinking
                    ? t(lang, "isThinking", { name: turnSeat?.name ?? t(lang, "player") })
                    : t(lang, "isPlaying", { name: turnSeat?.name ?? t(lang, "player") });
            return (
              <>
                <div className="board-top">
                  <div className="opponents">
                    {room.seats.map((seat) => {
                      const bubble = bubbles.get(seat.playerId);
                      const mine = seat.playerId === snap.me.id;
                      return (
                        <div className={`opp ${room.turnPlayerId === seat.playerId ? "turn" : ""} ${thinking && room.turnPlayerId === seat.playerId ? "thinking" : ""}`} key={seat.playerId}>
                          {bubble && <div className={`bubble ${bubble.kind === "emoji" ? "emoji" : ""}`}>{translateChatBody(lang, bubble.body)}</div>}
                          <img className="avatar" src={portrait(seat.avatarPreset, seat.avatarImage)} alt="" />
                          <b>{mine ? t(lang, "you") : seat.name}</b>
                          <div className="muted">{mine ? hand.length : seat.tileCount}</div>
                        </div>
                      );
                    })}
                  </div>
                  <div className="board-meta">
                    <span className={`turn-pill ${myTurn ? "mine" : ""}`}>{turnLabel}</span>
                    <span className="meta-chip">{t(lang, "pool")} {room.poolCount}</span>
                    <span className="meta-chip">{t(lang, "pot")} {room.pot}</span>
                    {room.turnEndsAt && room.status === "playing" && (
                      <span className="meta-chip timer">{Math.max(0, Math.ceil((room.turnEndsAt - now) / 1000))}s</span>
                    )}
                  </div>
                </div>

                <div
                  className={`felt ${dropHint === "felt" ? "over" : ""}`}
                  data-drop="felt"
                  onClick={() => {
                    if (ignoreClick.current) return;
                    if (selected) placeNewSet();
                  }}
                >
                  <div className="felt-edge" aria-hidden="true" />
                  {board.length === 0 && (
                    <div className="felt-empty" data-drop="felt">
                      {myTurn ? t(lang, "dragTiles") : t(lang, "waitingTable")}
                    </div>
                  )}
                  {board.map((set, index) => (
                    <div
                      className={`set ${selected ? "hot" : ""} ${dropHint === `set-${index}` ? "over" : ""}`}
                      data-drop="set"
                      data-index={index}
                      key={set.map((t) => t.id).join("-") || index}
                      onClick={(e) => {
                        e.stopPropagation();
                        if (ignoreClick.current) return;
                        if (selected) placeOnSet(index);
                      }}
                    >
                      {set.map((tile) => (
                        <TileView
                          key={tile.id}
                          tile={tile}
                          selected={selected === tile.id}
                          dragging={drag?.id === tile.id}
                          dropKind="board"
                          setIndex={index}
                          onPointerDown={onTilePointerDown}
                        />
                      ))}
                    </div>
                  ))}
                </div>

                <div className="rack-dock">
                  <div className="rack-wrap" data-drop="rack">
                    <div className={`rack ${dropHint === "rack" ? "over" : ""}`} data-drop="rack">
                      {hand.map((tile) => (
                        <TileView
                          key={tile.id}
                          tile={tile}
                          selected={selected === tile.id}
                          dragging={drag?.id === tile.id}
                          dropKind="rack"
                          onPointerDown={onTilePointerDown}
                        />
                      ))}
                    </div>
                  </div>
                  <div className="board-toolbar">
                    <button className="tool-btn" onClick={() => sortHand("numbers")} title={t(lang, "sortNumbers")}>
                      <span className="sort-123" aria-hidden="true">123</span>
                    </button>
                    <button className="tool-btn" onClick={() => sortHand("colors")} title={t(lang, "sortColors")}>
                      <span className="sort-swatches" aria-hidden="true">
                        <i className="sw red" />
                        <i className="sw blue" />
                        <i className="sw amber" />
                        <i className="sw ink" />
                      </span>
                    </button>
                    <button className="tool-btn" onClick={resetTurn} title={t(lang, "undo")}>{t(lang, "undo")}</button>
                    <button className="tool-btn" onClick={() => call({ type: "draw" })} disabled={!myTurn}>{t(lang, "draw")}</button>
                    <button className="tool-btn primary" onClick={commit} disabled={!myTurn}>{t(lang, "play")}</button>
                    <button className="tool-btn" onClick={() => { setChatOpen(true); setMenuOpen(false); }}>{t(lang, "emotes")}</button>
                    <button className="tool-btn" onClick={() => { setMenuOpen(true); setChatOpen(false); }}>{t(lang, "menu")}</button>
                  </div>
                </div>
              </>
            );
          })()}

          {chatOpen && (
            <div className="drawer" onClick={() => setChatOpen(false)}>
              <div className="drawer-panel" ref={chatRef} onClick={(e) => e.stopPropagation()}>
                <div className="drawer-head">
                  <strong>{t(lang, "emotesChat")}</strong>
                  <button className="btn small" onClick={() => setChatOpen(false)}>{t(lang, "close")}</button>
                </div>
                <ChatPanel lang={lang} customChat={customChat} setCustomChat={setCustomChat} onSend={(kind, body) => { call({ type: "chat", kind, body }); tone("chat", soundOn); }} />
              </div>
            </div>
          )}

          {menuOpen && (
            <div className="drawer" onClick={() => setMenuOpen(false)}>
              <div className="drawer-panel" onClick={(e) => e.stopPropagation()}>
                <div className="drawer-head">
                  <strong>{room.name}</strong>
                  <button className="btn small" onClick={() => setMenuOpen(false)}>{t(lang, "close")}</button>
                </div>
                <p className="muted">{t(lang, "codePot", { code: room.code, pot: room.pot })}</p>
                <div className="menu-list">
                  {room.seats.map((seat) => (
                    <div className="person" key={seat.playerId}>
                      <img className="avatar sm" src={portrait(seat.avatarPreset, seat.avatarImage)} alt="" />
                      <div className="grow">
                        <strong>{seat.playerId === snap.me.id ? t(lang, "you") : seat.name}</strong>
                        <div className="muted">{seat.melded ? t(lang, "melded") : t(lang, "notMelded")} · {t(lang, "tilesCount", { count: seat.playerId === snap.me.id ? hand.length : seat.tileCount })}</div>
                      </div>
                    </div>
                  ))}
                </div>
                <div className="actions stack">
                  <button className="btn" onClick={() => call({ type: "profile", soundOn: !snap.me.soundOn })}>
                    {snap.me.soundOn ? t(lang, "soundsOn") : t(lang, "soundsOff")}
                  </button>
                  <div className="lang-row">
                    <span className="muted">{t(lang, "language")}</span>
                    <button className={`btn small ${lang === "he" ? "primary" : ""}`} onClick={() => setAppLang("he")}>{t(lang, "hebrew")}</button>
                    <button className={`btn small ${lang === "en" ? "primary" : ""}`} onClick={() => setAppLang("en")}>{t(lang, "english")}</button>
                  </div>
                  <button className="btn" onClick={() => enterApp()}>{t(lang, "fullscreen")}</button>
                  <button className="btn" onClick={() => { setMenuOpen(false); setRulesOpen(true); }}>{t(lang, "rules")}</button>
                  <button className="btn" onClick={placeNewSet} disabled={!selected}>{t(lang, "newSet")}</button>
                  <button className="btn" onClick={returnSelected} disabled={!selected}>{t(lang, "returnSelection")}</button>
                  <button
                    className="btn coral"
                    onClick={() => {
                      if (room.status === "playing" && !window.confirm(t(lang, "leaveConfirm"))) return;
                      setMenuOpen(false);
                      call({ type: "leaveRoom" });
                    }}
                  >
                    {t(lang, "leaveTable")}
                  </button>
                </div>
              </div>
            </div>
          )}
        </main>
      )}

      {!room && (
        <main className="screen">
          {tab === "play" && (
            <>
              <div className="hero">
                <div className="hero-card">
                  <h1>{t(lang, "pullUpChair")}</h1>
                  <p>{t(lang, "lobbyBlurb")}</p>
                  <div className="row" style={{ marginTop: 14 }}>
                    <button className="btn primary" onClick={() => call({ type: "quickPlay", name: t(lang, "defaultTableName", { name: snap.me.displayName }) })}>{t(lang, "quickPlay")}</button>
                    <button className="btn" onClick={() => setCreateOpen(true)}>{t(lang, "createRoom")}</button>
                  </div>
                </div>
                <div className="card">
                  <strong>{snap.me.displayName}</strong>
                  <p className="muted">{t(lang, "winsGames", { wins: snap.me.wins, games: snap.me.gamesPlayed })}</p>
                  <button className="btn small" onClick={() => setRulesOpen(true)}>{t(lang, "howToPlay")}</button>
                </div>
              </div>
              {snap.lobby.invites.length > 0 && (
                <>
                  <div className="section-title"><h2>{t(lang, "invites")}</h2></div>
                  {snap.lobby.invites.map((invite) => (
                    <div className="card room" key={invite.id}>
                      <div>
                        <strong>{t(lang, "invitedYou", { name: invite.from_name })}</strong>
                        <div className="muted">{invite.name} · {invite.coin_cost} {t(lang, "coinsWord")}</div>
                      </div>
                      <button className="btn small primary" onClick={() => call({ type: "joinRoom", roomId: invite.room_id })}>{t(lang, "join")}</button>
                    </div>
                  ))}
                </>
              )}
              <div className="section-title"><h2>{t(lang, "waitingRooms")}</h2><span className="muted">{t(lang, "openCount", { count: snap.lobby.rooms.length })}</span></div>
              {snap.lobby.rooms.length === 0 && <div className="card muted">{t(lang, "noTablesWaiting")}</div>}
              <div className="lobby-grid">
                {snap.lobby.rooms.map((item) => (
                  <div className="card room" key={item.id}>
                    <div>
                      <strong>{item.name}</strong>
                      <div className="muted">{t(lang, "hostedBy", { name: item.hostName, code: item.code })}</div>
                      <div className="chips">
                        <span className="chip">{item.seated}/{item.maxPlayers}</span>
                        <span className="chip">{item.coinCost} {t(lang, "coinsWord")}</span>
                      </div>
                    </div>
                    <button className="btn small primary" onClick={() => call({ type: "joinRoom", roomId: item.id })} disabled={item.seated >= item.maxPlayers}>{t(lang, "join")}</button>
                  </div>
                ))}
              </div>
            </>
          )}

          {tab === "rooms" && (
            <>
              <div className="section-title"><h2>{t(lang, "rooms")}</h2></div>
              <div className="card">
                <label className="field">
                  <span>{t(lang, "joinWithCode")}</span>
                  <input value={codeDraft} onChange={(e) => setCodeDraft(e.target.value.toUpperCase())} maxLength={6} placeholder="ABC123" />
                </label>
                <button className="btn primary" onClick={() => call({ type: "joinCode", code: codeDraft })}>{t(lang, "joinTable")}</button>
              </div>
              <div className="section-title"><h2>{t(lang, "waitingRooms")}</h2></div>
              {snap.lobby.rooms.map((item) => (
                <div className="card room" key={item.id}>
                  <div>
                    <strong>{item.name}</strong>
                    <div className="muted">{item.seated}/{item.maxPlayers} · {item.coinCost} {t(lang, "coinsWord")} · {item.code}</div>
                  </div>
                  <button className="btn small primary" onClick={() => call({ type: "joinRoom", roomId: item.id })}>{t(lang, "join")}</button>
                </div>
              ))}
              <button className="btn block" style={{ marginTop: 12 }} onClick={() => setCreateOpen(true)}>{t(lang, "createRoom")}</button>
            </>
          )}

          {tab === "friends" && (
            <>
              <div className="section-title"><h2>{t(lang, "friends")}</h2></div>
              <div className="card">
                <label className="field">
                  <span>{t(lang, "findPlayer")}</span>
                  <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t(lang, "namePlaceholder")} />
                </label>
                <button className="btn" onClick={() => call({ type: "search", query })}>{t(lang, "search")}</button>
                {(people ?? []).map((person) => (
                  <div className="person" key={person.id}>
                    <img className="avatar sm" src={portrait(person.avatarPreset, person.avatarImage)} alt="" />
                    <div className="grow"><strong>{person.displayName}</strong></div>
                    <button className="btn small" onClick={() => call({ type: "friendRequest", playerId: person.id })}>{t(lang, "add")}</button>
                  </div>
                ))}
              </div>
              {snap.social.incoming.length > 0 && <div className="section-title"><h2>{t(lang, "requests")}</h2></div>}
              {snap.social.incoming.map((req) => (
                <div className="person" key={req.id}>
                  <img className="avatar sm" src={portrait(req.avatarPreset, req.avatarImage)} alt="" />
                  <div className="grow"><strong>{req.displayName}</strong></div>
                  <button className="btn small primary" onClick={() => call({ type: "friendRespond", requestId: req.id, accept: true })}>{t(lang, "accept")}</button>
                  <button className="btn small" onClick={() => call({ type: "friendRespond", requestId: req.id, accept: false })}>{t(lang, "decline")}</button>
                </div>
              ))}
              <div className="section-title"><h2>{t(lang, "yourFriends")}</h2></div>
              {snap.social.friends.length === 0 && <div className="card muted">{t(lang, "noFriends")}</div>}
              {snap.social.friends.map((friend) => (
                <div className="person" key={friend.id}>
                  <img className="avatar" src={portrait(friend.avatarPreset, friend.avatarImage)} alt="" />
                  <div className="grow">
                    <strong>{friend.displayName}</strong>
                    <div className="muted">{friend.coins} {t(lang, "coinsWord")}</div>
                  </div>
                  <button className="btn small" onClick={() => call({ type: "friendRemove", playerId: friend.id })}>{t(lang, "remove")}</button>
                </div>
              ))}
              {snap.social.outgoing.map((req) => (
                <div className="muted" key={req.id}>{t(lang, "waitingFor", { name: req.displayName })}</div>
              ))}
            </>
          )}

          {tab === "me" && (
            <>
              <div className="section-title"><h2>{t(lang, "profile")}</h2></div>
              <div className="card" style={{ display: "grid", justifyItems: "center", gap: 10 }}>
                <img className="avatar lg" src={portrait(snap.me.avatarPreset, snap.me.avatarImage)} alt="" />
                <strong>{snap.me.displayName}</strong>
                <div className="muted">{t(lang, "coinsWins", { coins: snap.me.coins, wins: snap.me.wins })}</div>
                <label className="btn small">
                  {t(lang, "addPhoto")}
                  <input type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={(e) => onPhoto(e.target.files?.[0])} />
                </label>
              </div>
              <label className="field">
                <span>{t(lang, "displayName")}</span>
                <input defaultValue={snap.me.displayName} maxLength={18} onBlur={(e) => call({ type: "profile", displayName: e.target.value })} />
              </label>
              <div className="section-title"><h2>{t(lang, "portraits")}</h2></div>
              <div className="portraits">
                {PRESETS.map((preset) => (
                  <button key={preset} aria-label={`Portrait ${preset}`} className={!snap.me.avatarImage && snap.me.avatarPreset === preset ? "on" : ""} onClick={() => call({ type: "profile", avatarPreset: preset })}>
                    <img className="avatar" src={`/art/avatar-${preset}.jpg`} alt="" />
                  </button>
                ))}
              </div>
              <div className="section-title"><h2>{t(lang, "settings")}</h2></div>
              <button className="btn" onClick={() => call({ type: "profile", soundOn: !snap.me.soundOn })}>
                {snap.me.soundOn ? t(lang, "soundsOn") : t(lang, "soundsOff")}
              </button>
              <div className="lang-picker">
                <span className="muted">{t(lang, "language")}</span>
                <div className="row">
                  <button className={`btn ${lang === "he" ? "primary" : ""}`} onClick={() => setAppLang("he")}>{t(lang, "hebrew")}</button>
                  <button className={`btn ${lang === "en" ? "primary" : ""}`} onClick={() => setAppLang("en")}>{t(lang, "english")}</button>
                </div>
              </div>
              <p className="hint">{t(lang, "profileHint")}</p>
            </>
          )}
        </main>
      )}

      {!room && (
        <nav className="nav">
          {([
            ["play", t(lang, "navPlay")],
            ["rooms", t(lang, "navRooms")],
            ["friends", t(lang, "navFriends")],
            ["me", t(lang, "navMe")],
          ] as const).map(([id, label]) => (
            <button key={id} className={tab === id ? "on" : ""} onClick={() => setTab(id)}>
              <Icon name={id === "me" ? "me" : id} />
              {label}
            </button>
          ))}
        </nav>
      )}

      {createOpen && (
        <div className="sheet" onClick={() => setCreateOpen(false)}>
          <div className="panel" onClick={(e) => e.stopPropagation()}>
            <h2>{t(lang, "createRoom")}</h2>
            <label className="field">
              <span>{t(lang, "tableName")}</span>
              <input value={roomName} onChange={(e) => setRoomName(e.target.value)} placeholder={t(lang, "fridayTiles")} maxLength={24} />
            </label>
            <label className="field">
              <span>{t(lang, "players")}</span>
              <select value={maxPlayers} onChange={(e) => setMaxPlayers(Number(e.target.value))}>
                <option value={2}>{t(lang, "playersCount", { count: 2 })}</option>
                <option value={3}>{t(lang, "playersCount", { count: 3 })}</option>
                <option value={4}>{t(lang, "playersCount", { count: 4 })}</option>
              </select>
            </label>
            <label className="field">
              <span>{t(lang, "coinsToEnter")}</span>
              <input type="number" min={0} max={100} value={coinCost} onChange={(e) => setCoinCost(Number(e.target.value))} />
            </label>
            <button
              className="btn primary block"
              onClick={async () => {
                const name = roomName.trim() || t(lang, "defaultTableName", { name: snap.me.displayName });
                const data = await call({ type: "createRoom", name, maxPlayers, coinCost });
                if (!data.error) setCreateOpen(false);
              }}
            >
              {t(lang, "openTable")}
            </button>
          </div>
        </div>
      )}

      {rulesOpen && (
        <div className="sheet" onClick={() => setRulesOpen(false)}>
          <div className="panel" onClick={(e) => e.stopPropagation()}>
            <h2>{t(lang, "basicRules")}</h2>
            <p>{t(lang, "rules1")}</p>
            <p>{t(lang, "rules2")}</p>
            <p>{t(lang, "rules3")}</p>
            <p>{t(lang, "rules4")}</p>
            <button className="btn primary block" onClick={() => setRulesOpen(false)}>{t(lang, "close")}</button>
          </div>
        </div>
      )}

      {room?.status === "finished" && room.result && (
        <div className="result">
          <div className="panel">
            <h2>{t(lang, "tableResults")}</h2>
            {room.result.map((row) => (
              <div className="place" key={row.playerId}>
                <span>{row.place}. {row.name}</span>
                <span>{row.coins} {t(lang, "coinsWord")}</span>
              </div>
            ))}
            <button className="btn primary block" onClick={() => { tone("win", soundOn); call({ type: "leaveRoom" }); }}>{t(lang, "backToClub")}</button>
          </div>
        </div>
      )}

      {drag && (
        <div
          className={`tile tile-ghost ${drag.tile.joker ? "joker" : drag.tile.color}`}
          style={{ left: drag.x, top: drag.y }}
          aria-hidden="true"
        >
          {drag.tile.joker ? <img src="/art/joker.jpg" alt="" /> : drag.tile.value}
        </div>
      )}

      {toast && <div className="toast">{toast}</div>}
      {rotate}
      {restoreFs}
    </div>
  );
}

function TileView({
  tile,
  selected,
  dragging,
  dropKind,
  setIndex,
  onPointerDown,
}: {
  tile: Tile;
  selected: boolean;
  dragging: boolean;
  dropKind: "rack" | "board";
  setIndex?: number;
  onPointerDown: (event: React.PointerEvent<HTMLButtonElement>, tile: Tile) => void;
}) {
  return (
    <button
      type="button"
      data-drop={dropKind === "rack" ? "rack-tile" : "board-tile"}
      data-id={tile.id}
      data-index={setIndex}
      className={`tile ${tile.joker ? "joker" : tile.color} ${selected ? "sel" : ""} ${dragging ? "dragging" : ""}`}
      onPointerDown={(event) => onPointerDown(event, tile)}
      aria-label={tile.joker ? "Joker" : `${tile.color} ${tile.value}`}
    >
      {tile.joker ? <img src="/art/joker.jpg" alt="" /> : tile.value}
    </button>
  );
}

function ChatPanel({
  lang,
  customChat,
  setCustomChat,
  onSend,
}: {
  lang: Lang;
  customChat: string;
  setCustomChat: (value: string) => void;
  onSend: (kind: string, body: string) => void;
}) {
  return (
    <div className="card" style={{ marginTop: 8 }}>
      <div className="chatbar">
        {EMOTES.map((emote) => (
          <button className="emote" key={emote} onClick={() => onSend("emoji", emote)}>{emote}</button>
        ))}
      </div>
      <div className="phrases">
        {chatPhrases(lang).map((phrase) => (
          <button key={phrase} onClick={() => onSend("text", phrase)}>{phrase}</button>
        ))}
      </div>
      <div className="row" style={{ marginTop: 8 }}>
        <input
          value={customChat}
          maxLength={80}
          placeholder={t(lang, "writeLine")}
          onChange={(e) => setCustomChat(e.target.value)}
          style={{ flex: 1, borderRadius: 12, border: "1px solid var(--line)", background: "rgba(8,28,24,0.55)", color: "inherit", padding: "10px" }}
        />
        <button
          className="btn small primary"
          onClick={() => {
            if (!customChat.trim()) return;
            onSend("text", customChat);
            setCustomChat("");
          }}
        >
          {t(lang, "send")}
        </button>
      </div>
    </div>
  );
}
