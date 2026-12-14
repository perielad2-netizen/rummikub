import test from "node:test";
import assert from "node:assert/strict";
import { arrangeSet, isValidSet, payouts, setScore, validatePlay, type Tile } from "./rules.ts";

const t = (id: string, color: Tile["color"], value: number, joker = false): Tile => ({
  id,
  color,
  value,
  joker,
});

test("groups and runs", () => {
  assert.equal(isValidSet([t("a", "red", 7), t("b", "blue", 7), t("c", "ink", 7)]), true);
  assert.equal(isValidSet([t("a", "red", 7), t("b", "red", 7), t("c", "ink", 7)]), false);
  assert.equal(isValidSet([t("a", "red", 3), t("b", "red", 4), t("c", "red", 5)]), true);
  assert.equal(isValidSet([t("a", "red", 3), t("b", "blue", 4), t("c", "red", 5)]), false);
  assert.equal(setScore([t("a", "blue", 11), t("b", "amber", 11), t("c", "ink", 11)]), 33);
  assert.equal(isValidSet([t("a", "red", 12), t("j", "red", 0, true), t("c", "red", 1)]), false);
});

test("first meld needs 30", () => {
  const hand = [t("a", "red", 10), t("b", "blue", 10), t("c", "ink", 10), t("d", "amber", 2)];
  const ok = validatePlay({
    previousBoard: [],
    previousHand: hand,
    nextBoard: [[hand[0], hand[1], hand[2]]],
    nextHand: [hand[3]],
    alreadyMelded: false,
  });
  assert.equal(ok.ok, true);
  const low = [t("a", "red", 2), t("b", "blue", 2), t("c", "ink", 2)];
  const bad = validatePlay({
    previousBoard: [],
    previousHand: low,
    nextBoard: [low],
    nextHand: [],
    alreadyMelded: false,
  });
  assert.equal(bad.ok, false);
});

test("prize split", () => {
  assert.deepEqual(payouts(4, 80), [60, 20, 0, 0]);
  assert.deepEqual(payouts(3, 60), [54, 6, 0]);
  assert.deepEqual(payouts(2, 40), [40, 0]);
});

test("arrange runs ascending", () => {
  const messy = [t("a", "red", 3), t("b", "red", 5), t("c", "red", 4)];
  assert.deepEqual(
    arrangeSet(messy).map((tile) => tile.value),
    [3, 4, 5],
  );
  const down = [t("d", "blue", 8), t("e", "blue", 6), t("f", "blue", 7)];
  assert.deepEqual(
    arrangeSet(down).map((tile) => tile.value),
    [6, 7, 8],
  );
  const group = [t("g", "red", 7), t("h", "blue", 7), t("i", "ink", 7)];
  assert.equal(arrangeSet(group).every((tile) => tile.value === 7), true);
});
