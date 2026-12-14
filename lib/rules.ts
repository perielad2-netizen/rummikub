export type TileColor = "red" | "blue" | "amber" | "ink";

export type Tile = {
  id: string;
  color: TileColor;
  value: number;
  joker: boolean;
};

export const COLORS: TileColor[] = ["red", "blue", "amber", "ink"];

export function buildDeck(random = Math.random): Tile[] {
  const tiles: Tile[] = [];
  let n = 0;
  for (let copy = 0; copy < 2; copy++) {
    for (const color of COLORS) {
      for (let value = 1; value <= 13; value++) {
        tiles.push({ id: `t${n++}`, color, value, joker: false });
      }
    }
  }
  tiles.push({ id: `t${n++}`, color: "red", value: 0, joker: true });
  tiles.push({ id: `t${n++}`, color: "ink", value: 0, joker: true });
  for (let i = tiles.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [tiles[i], tiles[j]] = [tiles[j], tiles[i]];
  }
  return tiles;
}

export function tilePoints(tile: Tile): number {
  return tile.joker ? 30 : tile.value;
}

export function handPoints(tiles: Tile[]): number {
  return tiles.reduce((sum, tile) => sum + tilePoints(tile), 0);
}

function sameColor(tiles: Tile[]): boolean {
  const colors = tiles.filter((t) => !t.joker).map((t) => t.color);
  return colors.length > 0 && colors.every((c) => c === colors[0]);
}

export function groupValue(tiles: Tile[]): number | null {
  if (tiles.length < 3 || tiles.length > 4) return null;
  const plain = tiles.filter((t) => !t.joker);
  if (plain.length === 0) return null;
  const value = plain[0].value;
  if (!plain.every((t) => t.value === value)) return null;
  const colors = new Set(plain.map((t) => t.color));
  if (colors.size !== plain.length) return null;
  if (plain.length + tiles.filter((t) => t.joker).length !== tiles.length) return null;
  if (colors.size + tiles.filter((t) => t.joker).length > 4) return null;
  return value;
}

export function runValues(tiles: Tile[]): number[] | null {
  if (tiles.length < 3 || tiles.length > 13) return null;
  if (!sameColor(tiles)) return null;
  const plain = tiles.filter((t) => !t.joker);
  const values = plain.map((t) => t.value);
  if (new Set(values).size !== values.length) return null;

  const fits = (dir: 1 | -1): number[] | null => {
    const anchor = tiles.findIndex((t) => !t.joker);
    if (anchor < 0) return null;
    const start = tiles[anchor].value - dir * anchor;
    const seq: number[] = [];
    for (let i = 0; i < tiles.length; i++) {
      const expected = start + dir * i;
      if (expected < 1 || expected > 13) return null;
      const tile = tiles[i];
      if (!tile.joker && tile.value !== expected) return null;
      seq.push(expected);
    }
    return seq;
  };

  return fits(1) ?? fits(-1);
}

export function setScore(tiles: Tile[]): number | null {
  const group = groupValue(tiles);
  if (group !== null) return group * tiles.length;
  const run = runValues(tiles);
  if (run) return run.reduce((a, b) => a + b, 0);
  return null;
}

export function isValidSet(tiles: Tile[]): boolean {
  return setScore(tiles) !== null;
}

function arrangeRunAscending(tiles: Tile[]): Tile[] {
  const jokers = tiles.filter((t) => t.joker);
  const plain = tiles.filter((t) => !t.joker).sort((a, b) => a.value - b.value);
  if (plain.length === 0) return [...tiles];
  const n = tiles.length;
  const min = plain[0].value;
  const max = plain[plain.length - 1].value;
  for (let start = Math.max(1, max - n + 1); start <= min; start++) {
    const end = start + n - 1;
    if (end > 13) continue;
    const needed = new Set(Array.from({ length: n }, (_, i) => start + i));
    if (!plain.every((t) => needed.has(t.value))) continue;
    const used = new Set<string>();
    const out: Tile[] = [];
    let ji = 0;
    for (let value = start; value <= end; value++) {
      const tile = plain.find((t) => t.value === value && !used.has(t.id));
      if (tile) {
        used.add(tile.id);
        out.push(tile);
      } else if (ji < jokers.length) {
        out.push(jokers[ji++]);
      } else {
        break;
      }
    }
    if (out.length === n && ji === jokers.length) return out;
  }
  return [...plain, ...jokers];
}

/** Put runs in ascending order (354 → 345, 321 → 123). Groups stay as groups. */
export function arrangeSet(tiles: Tile[]): Tile[] {
  if (tiles.length < 2) return [...tiles];
  if (groupValue(tiles) !== null) return [...tiles];
  if (runValues(tiles)) return arrangeRunAscending(tiles);
  if (!sameColor(tiles)) return [...tiles];
  const candidate = arrangeRunAscending(tiles);
  return isValidSet(candidate) ? candidate : [...tiles];
}

export function arrangeBoard(board: Tile[][]): Tile[][] {
  return board.map((set) => arrangeSet(set));
}

export function boardValid(board: Tile[][]): boolean {
  return board.every((set) => set.length >= 3 && isValidSet(set));
}

function signature(set: Tile[]): string[] {
  if (groupValue(set) !== null) {
    return [set.map((t) => t.id).sort().join(",")];
  }
  const forward = set.map((t) => t.id).join(",");
  const back = [...set].map((t) => t.id).reverse().join(",");
  return [forward, back];
}

function sameSet(a: Tile[], b: Tile[]): boolean {
  const left = new Set(signature(a));
  return signature(b).some((s) => left.has(s));
}

export type PlayCheck =
  | { ok: true; melded: boolean }
  | { ok: false; error: string };

export function validatePlay(input: {
  previousBoard: Tile[][];
  previousHand: Tile[];
  nextBoard: Tile[][];
  nextHand: Tile[];
  alreadyMelded: boolean;
}): PlayCheck {
  const { previousBoard, previousHand, nextBoard, nextHand, alreadyMelded } = input;
  if (!boardValid(nextBoard)) {
    return { ok: false, error: "Every set on the table must be a run or a group of at least three." };
  }

  const prevIds = new Set([...previousBoard.flat(), ...previousHand].map((t) => t.id));
  const nextIds = [...nextBoard.flat(), ...nextHand].map((t) => t.id);
  if (new Set(nextIds).size !== nextIds.length) {
    return { ok: false, error: "A tile was used twice." };
  }
  if (nextIds.length !== prevIds.size || nextIds.some((id) => !prevIds.has(id))) {
    return { ok: false, error: "Those tiles do not match your rack and the table." };
  }

  const played = previousHand.filter((tile) => !nextHand.some((h) => h.id === tile.id));
  if (played.length === 0) {
    return { ok: false, error: "Play at least one tile from your rack, or draw." };
  }
  if (nextHand.some((tile) => !previousHand.some((h) => h.id === tile.id))) {
    return { ok: false, error: "Tiles cannot move from the table onto your rack." };
  }

  if (!alreadyMelded) {
    if (previousBoard.length !== nextBoard.filter((set) => previousBoard.some((prev) => sameSet(prev, set))).length) {
      return { ok: false, error: "Your first meld has to be new sets from your own rack." };
    }
    const kept = [...previousBoard];
    const fresh: Tile[][] = [];
    for (const set of nextBoard) {
      const idx = kept.findIndex((prev) => sameSet(prev, set));
      if (idx >= 0) kept.splice(idx, 1);
      else fresh.push(set);
    }
    if (kept.length > 0) {
      return { ok: false, error: "Leave the table as it is until your first meld is down." };
    }
    const handIds = new Set(previousHand.map((t) => t.id));
    if (fresh.some((set) => set.some((tile) => !handIds.has(tile.id)))) {
      return { ok: false, error: "Your first meld can use only tiles from your rack." };
    }
    const total = fresh.reduce((sum, set) => sum + (setScore(set) ?? 0), 0);
    if (total < 30) {
      return { ok: false, error: `First meld must total at least 30. This one is ${total}.` };
    }
    return { ok: true, melded: true };
  }

  const boardIds = new Set(previousBoard.flat().map((t) => t.id));
  if ([...boardIds].some((id) => !nextBoard.flat().some((t) => t.id === id))) {
    return { ok: false, error: "Table tiles have to stay on the table." };
  }
  return { ok: true, melded: true };
}

export function findSets(hand: Tile[]): Tile[][] {
  const found: Tile[][] = [];
  const plain = hand.filter((t) => !t.joker);
  const jokers = hand.filter((t) => t.joker);

  const byValue = new Map<number, Tile[]>();
  for (const tile of plain) {
    const list = byValue.get(tile.value) ?? [];
    if (!list.some((t) => t.color === tile.color)) list.push(tile);
    byValue.set(tile.value, list);
  }
  for (const list of byValue.values()) {
    if (list.length >= 3) found.push(list.slice(0, Math.min(4, list.length)));
    else if (list.length === 2 && jokers.length > 0) found.push([...list, jokers[0]]);
  }

  for (const color of COLORS) {
    const suited = plain.filter((t) => t.color === color).sort((a, b) => a.value - b.value);
    const unique: Tile[] = [];
    for (const tile of suited) {
      if (!unique.some((t) => t.value === tile.value)) unique.push(tile);
    }
    for (let i = 0; i < unique.length; i++) {
      const run = [unique[i]];
      for (let j = i + 1; j < unique.length; j++) {
        if (unique[j].value === run[run.length - 1].value + 1) run.push(unique[j]);
        else break;
      }
      if (run.length >= 3) found.push([...run]);
    }
  }
  return found;
}

function shuffleInPlace<T>(items: T[]) {
  for (let i = items.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [items[i], items[j]] = [items[j], items[i]];
  }
  return items;
}

export function chooseBotPlay(hand: Tile[], board: Tile[][], melded: boolean): { board: Tile[][]; hand: Tile[] } | null {
  // Sometimes a human-like miss: hold a playable hand and draw instead.
  if (melded && hand.length > 4 && Math.random() < 0.12) return null;

  const candidates = findSets(hand);
  const ranked = [...candidates].sort((a, b) => (setScore(b) ?? 0) - (setScore(a) ?? 0));
  // Mix the top options so bots do not always dump the same best set first.
  const top = ranked.slice(0, Math.min(4, ranked.length));
  shuffleInPlace(top);
  const rest = ranked.slice(top.length);
  const ordered = [...top, ...rest];

  const used = new Set<string>();
  const chosen: Tile[][] = [];
  let score = 0;
  const maxSets = melded ? (Math.random() < 0.55 ? 1 : Math.random() < 0.8 ? 2 : 3) : 4;
  for (const set of ordered) {
    if (chosen.length >= maxSets) break;
    if (set.some((t) => used.has(t.id))) continue;
    chosen.push(set);
    set.forEach((t) => used.add(t.id));
    score += setScore(set) ?? 0;
    if (!melded && score >= 30 && (chosen.length >= 1 || Math.random() < 0.7)) break;
  }

  if (!melded) {
    if (score < 30 || chosen.length === 0) return null;
    const nextHand = hand.filter((t) => !used.has(t.id));
    const nextBoard = [...board.map((s) => [...s]), ...chosen];
    const check = validatePlay({
      previousBoard: board,
      previousHand: hand,
      nextBoard,
      nextHand,
      alreadyMelded: false,
    });
    return check.ok ? { board: nextBoard, hand: nextHand } : null;
  }

  if (chosen.length > 0) {
    const nextHand = hand.filter((t) => !used.has(t.id));
    const nextBoard = [...board.map((s) => [...s]), ...chosen];
    const check = validatePlay({
      previousBoard: board,
      previousHand: hand,
      nextBoard,
      nextHand,
      alreadyMelded: true,
    });
    if (check.ok) return { board: nextBoard, hand: nextHand };
  }

  const tiles = shuffleInPlace([...hand]);
  const boardOrder = shuffleInPlace(board.map((_, i) => i));
  for (const tile of tiles) {
    for (const i of boardOrder) {
      const grown = [...board[i], tile];
      const front = [tile, ...board[i]];
      const options = shuffleInPlace(
        [
          isValidSet(grown) ? grown : null,
          isValidSet(front) ? front : null,
        ].filter(Boolean) as Tile[][],
      );
      for (const nextSet of options) {
        const nextBoard = board.map((s, idx) => (idx === i ? nextSet : [...s]));
        const nextHand = hand.filter((t) => t.id !== tile.id);
        const check = validatePlay({
          previousBoard: board,
          previousHand: hand,
          nextBoard,
          nextHand,
          alreadyMelded: true,
        });
        if (check.ok) return { board: nextBoard, hand: nextHand };
      }
    }
  }
  return null;
}

export function payouts(playerCount: number, pot: number): number[] {
  if (playerCount <= 2) return [pot, 0, 0, 0].slice(0, playerCount);
  if (playerCount === 3) {
    const second = Math.floor(pot * 0.1);
    return [pot - second, second, 0];
  }
  const second = Math.floor(pot * 0.25);
  return [pot - second, second, 0, 0];
}
