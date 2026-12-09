import type { Drill, Worked } from "./drills.ts";
import {
  claimWinner,
  FAAN,
  HAND_NAMES,
  handName,
  isHeavy,
  type Meld,
  type Need,
  nextSeat,
  oldStyleWinner,
  roundUp,
  SEATS,
  setPoints,
  windDoubles,
  windTile,
  winningTiles,
} from "./mahjong.ts";
import { ri, rngOf, shuffled, type Rng } from "./rng.ts";
import { canStartRun, groupOf, isHonor, rankOf, readings, TILE_COUNT, tileName, type Group } from "./tiles.ts";

/**
 * Drills for Mahjong lessons 4 to 11. Each makes a table position from a seed (a), so the server
 * can make the same one and grade it. A drill states no rule: the lesson's claims do that.
 */

const SEED_MAX = 999_999;
const seeded = (work: (seed: number) => Worked): Drill => ({ make: (r) => [ri(r, 0, SEED_MAX), 0], work: (a) => work(a) });
const pick = (q: string, head: string, options: string[], ans: number, answerText: string, tiles?: number[]): Worked => ({
  head,
  steps: [{ q, options, ans }],
  tape: [],
  answer: ans,
  answerText,
  ...(tiles ? { tiles } : {}),
});
const typed = (q: string, head: string, ans: number, answerText: string, tiles?: number[]): Worked => ({
  head,
  steps: [{ q, ans }],
  tape: [],
  answer: ans,
  answerText,
  ...(tiles ? { tiles } : {}),
});
const suitTile = (r: Rng) => ri(r, 0, 26);
const runStart = (r: Rng) => {
  let t = suitTile(r);
  while (!canStartRun(t)) t = suitTile(r);
  return t;
};
const sortTiles = (ts: number[]) => [...ts].sort((x, y) => x - y);
const atMostFour = (ts: number[]) => {
  const c = new Map<number, number>();
  for (const t of ts) c.set(t, (c.get(t) ?? 0) + 1);
  return [...c.values()].every((n) => n <= 4);
};
const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/* ------------------------------------------------- lesson 4: a turn */

const REL = ["on your left", "across from you", "on your right"] as const;

/** A discard and two tiles in your hand: chow it, pung it, or neither? */
function claimTake(seed: number): Worked {
  const r = rngOf(`claim-take/${seed}`);
  const rel = ri(r, 0, 2);
  const kind = ri(r, 0, 2); // 0 a pair of it, 1 two tiles that make a run with it, 2 nothing that fits
  let d: number;
  let hand: number[];
  if (kind === 0) {
    d = ri(r, 0, TILE_COUNT - 1);
    hand = [d, d];
  } else if (kind === 1) {
    const s = runStart(r);
    const run = [s, s + 1, s + 2];
    const at = ri(r, 0, 2);
    d = run[at]!;
    hand = run.filter((_, i) => i !== at);
  } else {
    d = suitTile(r);
    const g = groupOf(d);
    // two tiles of another suit, or an honor and a far tile: they make nothing with the discard
    const other = ((g + ri(r, 1, 2)) % 3) * 9;
    hand = sortTiles([other + ri(r, 0, 8), ri(r, 27, 33)]);
  }
  const ans = kind === 0 ? 1 : kind === 1 && rel === 0 ? 0 : 2;
  const why =
    ans === 1
      ? "pung it: with your pair it makes three of a kind, and you may pung a discard from anyone"
      : ans === 0
        ? "chow it: it finishes a run, and the discard came from the player on your left"
        : kind === 1
          ? "neither: it would finish a run, but you may chow only a discard from the player on your left"
          : "neither: it makes no set or run with your tiles";
  return pick("You can", `The player ${REL[rel]} discards the ${tileName(d)}. You hold these two tiles. What can you do?`, ["Chow it", "Pung it", "Neither"], ans, why, hand);
}

const NEED_WORDS: Record<Need, string> = { win: "to win the hand", pung: "for a pung", chow: "for a chow" };

/** Two players want the same discard. Who gets it? */
function claimWho(seed: number): Worked {
  const r = rngOf(`claim-who/${seed}`);
  const d = ri(r, 0, 3);
  const others = [1, 2, 3].map((k) => (d + k) % 4);
  const cases: [Need, Need][] = [
    ["win", "pung"],
    ["win", "chow"],
    ["pung", "chow"],
    ["win", "win"],
  ];
  const [n1, n2] = cases[ri(r, 0, cases.length - 1)]!;
  // a chow can come only from the next player, so whoever wants a chow sits next
  let a: { seat: number; need: Need };
  let b: { seat: number; need: Need };
  if (n2 === "chow") {
    b = { seat: nextSeat(d), need: "chow" };
    a = { seat: others[ri(r, 1, 2)]!, need: n1 };
  } else {
    const two = shuffled(r, others).slice(0, 2);
    a = { seat: two[0]!, need: n1 };
    b = { seat: two[1]!, need: n2 };
  }
  const [first, second] = r() < 0.5 ? [a, b] : [b, a];
  const win = claimWinner(d, first, second);
  const opts = [SEATS[first.seat]!, SEATS[second.seat]!];
  const why =
    first.need === second.need
      ? `${SEATS[win]}: both want it to win, so it goes to the one whose turn comes first after ${SEATS[d]}`
      : `${SEATS[win]}: ${win === a.seat ? NEED_WORDS[a.need] : NEED_WORDS[b.need]} beats ${win === a.seat ? NEED_WORDS[b.need] : NEED_WORDS[a.need]}`;
  return pick(
    "It goes to",
    `${SEATS[d]} discards. ${SEATS[first.seat]} wants it ${NEED_WORDS[first.need]}, and ${SEATS[second.seat]} wants it ${NEED_WORDS[second.need]}. Who takes it?`,
    opts,
    opts.indexOf(SEATS[win]!),
    why,
  );
}

/* ------------------------------------- lesson 5: kongs and the wall */

/** You hold three of a tile, shown or hidden. May you make a kong from this fourth one? */
function kongOk(seed: number): Worked {
  const r = rngOf(`kong-ok/${seed}`);
  const t = ri(r, 0, TILE_COUNT - 1);
  const shown = r() < 0.5;
  const drawn = r() < 0.5;
  const ok = !shown || drawn;
  const how = drawn ? "You draw the fourth from the wall." : "Another player discards the fourth.";
  const why = !ok
    ? "no: a revealed pung can become a kong only with a fourth tile you draw from the wall, not a discard"
    : shown
      ? "yes: you may add a fourth tile you draw yourself to your revealed pung"
      : drawn
        ? "yes: four drawn tiles make a concealed kong"
        : "yes: a concealed pung plus a discarded fourth makes an open kong";
  return pick("A kong?", `You have a ${shown ? "revealed" : "concealed"} pung of the ${tileName(t)}. ${how} May you make a kong?`, ["Yes", "No"], ok ? 0 : 1, why, [t, t, t]);
}

/** How many more tiles can be drawn before the dead wall? */
function wallLeft(seed: number): Worked {
  const r = rngOf(`wall-left/${seed}`);
  const left = ri(r, 15, 40);
  return typed("Draws left", `${left} tiles are still in the wall. How many more can be drawn before the hand is a draw?`, left - 14, `${left - 14}: the last 14 tiles are the dead wall and are never drawn`);
}

/** How many tiles does a winning hand with this many kongs hold? */
function handSize(seed: number): Worked {
  const k = rngOf(`hand-size/${seed}`)() < 0.25 ? 0 : 1 + (seed % 3);
  return typed("Tiles", `A winning hand has ${plural(k, "kong")} in it. How many tiles does it hold?`, 14 + k, `${14 + k}: 14 for four groups and a pair, and one more for each kong`);
}

/* ---------------------------------------------------- lesson 6: winds */

const BANKER_AT = ["in your seat: you are the banker", "on your left", "across from you", "on your right"] as const;

/** Where the banker sits: what is your seat wind? */
function seatWind(seed: number): Worked {
  const at = rngOf(`seat-wind/${seed}`)() * 4;
  const k = Math.floor(at);
  // the banker is East; South is the banker's right, West across, North the banker's left
  const ans = [0, 1, 2, 3][k]!;
  return pick("Seat wind", `The banker sits ${BANKER_AT[k]}. What is your seat wind?`, [...SEATS], ans, `${SEATS[ans]}`);
}

/** A pung of a wind in a given round and seat: how many doubles? */
function windValue(seed: number): Worked {
  const r = rngOf(`wind-value/${seed}`);
  const round = ri(r, 0, 3);
  const seat = ri(r, 0, 3);
  const w = r() < 0.6 ? [round, seat][ri(r, 0, 1)]! : ri(r, 0, 3);
  const n = windDoubles(w, round, seat);
  const t = windTile(w);
  const why = n === 2 ? "two doubles: it is both the round wind and your seat wind" : n === 1 ? `one double: it is the ${w === round ? "round" : "seat"} wind` : "no double: it is neither the round wind nor your seat wind";
  return pick("Doubles", `It is the ${SEATS[round]} round and you sit ${SEATS[seat]}. You have a pung of the ${tileName(t)}. How many doubles does it earn?`, ["None", "One", "Two"], n, why, [t, t, t]);
}

/** The banker wins, loses, or the hand is a draw: who deals next? */
function nextBanker(seed: number): Worked {
  const k = Math.floor(rngOf(`next-banker/${seed}`)() * 3);
  const what = ["The banker wins the hand.", "South wins the hand.", "Nobody wins: the wall runs out and nobody revealed a kong."][k]!;
  const ans = k === 1 ? 1 : 0;
  const why = k === 0 ? "the same banker: a banker who wins sits on the bank" : k === 1 ? "the player to the banker's right: when the banker does not win, the role moves on" : "the same banker: after a draw the banker does not change";
  return pick("Next banker", `${what} Who is banker for the next hand?`, ["The same banker", "The player to the banker's right"], ans, why);
}

/* ------------------------------------------------- lesson 7: scoring */

const meldWords = (m: Meld) => `${m.concealed ? "concealed" : "revealed"} ${m.kind} of ${m.kind === "run" ? `${rankOf(m.tile)}, ${rankOf(m.tile) + 1}, ${rankOf(m.tile) + 2} of ${["circles", "bamboo", "characters"][groupOf(m.tile)]}` : `the ${tileName(m.tile)}`}`;
const meldTiles = (m: Meld) => (m.kind === "run" ? [m.tile, m.tile + 1, m.tile + 2] : Array<number>(m.kind === "pung" ? 3 : 4).fill(m.tile));

/** One set: how many base points? */
function setPts(seed: number): Worked {
  const r = rngOf(`set-points/${seed}`);
  const m: Meld = { kind: r() < 0.7 ? "pung" : "kong", tile: ri(r, 0, TILE_COUNT - 1), concealed: r() < 0.5 };
  const p = setPoints(m);
  return typed("Points", `A ${meldWords(m)}. How many base points?`, p, `${p}: ${m.kind === "pung" ? 2 : 8} for a ${m.kind}${m.concealed ? ", doubled for concealed" : ""}${isHeavy(m.tile) ? ", doubled for a 1, 9, wind or dragon" : ""}`, meldTiles(m));
}

/** A base score and some doubles: what is the final score? */
function doubleUp(seed: number): Worked {
  const r = rngOf(`double-up/${seed}`);
  const base = ri(r, 30, 64);
  const d = ri(r, 0, 3);
  const s = roundUp(base * 2 ** d);
  return typed("Score", `A base score of ${base} with ${plural(d, "double")}. What is the final score?`, s, `${s}: ${base}${d ? ` doubled ${d === 1 ? "once" : `${d} times`} is ${base * 2 ** d}` : ""}, rounded up to the next 10`);
}

/** A winner's hand, won on a discard: what does it score? */
function scoreHand(seed: number): Worked {
  const r = rngOf(`score-hand/${seed}`);
  for (;;) {
    const style = ri(r, 0, 3); // mixed, all runs, all sets, mixed
    const melds: Meld[] = [];
    for (let i = 0; i < 4; i++) {
      const run = style === 1 || (style !== 2 && r() < 0.45);
      if (run) melds.push({ kind: "run", tile: runStart(r), concealed: r() < 0.5 });
      else {
        const k = ri(r, 0, 9);
        const tile = k < 5 ? suitTile(r) : k < 8 ? [0, 8, 9, 17, 18, 26][ri(r, 0, 5)]! : ri(r, 31, 33);
        melds.push({ kind: "pung", tile, concealed: r() < 0.4 });
      }
    }
    if (melds.every((m) => m.concealed)) melds[0]!.concealed = false; // keep the all-concealed double out of this drill
    const pair = suitTile(r);
    const tiles = [...melds.flatMap(meldTiles), pair, pair];
    const suits = new Set(tiles.filter((t) => !isHonor(t)).map(groupOf));
    if (!atMostFour(tiles) || suits.size < 2) continue; // no one-suit hands here
    const { base, doubles, score } = oldStyleWinner(melds, pair);
    const list = melds.map(meldWords).join("; ");
    return typed(
      "Score",
      `You win on a discard with: ${list}; and a pair of the ${tileName(pair)}. No other bonuses apply. What do you score?`,
      score,
      `${score}: base ${base} (30 for winning plus the sets)${doubles ? `, doubled ${doubles === 1 ? "once" : `${doubles} times`} to ${base * 2 ** doubles}` : ""}, rounded up`,
      sortTiles(tiles),
    );
  }
}

/* ------------------------------------------ lesson 8: common hands */

function makeHand(r: Rng, name: number): { groups: Group[]; pair: number } {
  for (;;) {
    const suit = ri(r, 0, 2);
    const groups: Group[] = [];
    for (let i = 0; i < 4; i++) {
      const wantRun = name === 1 || (name === 0 && i < 2) || ((name === 3 || name === 4) && r() < 0.5 && i > 0);
      const inSuit = (t: number) => suit * 9 + (t % 9);
      if (wantRun) {
        let s = runStart(r);
        if (name >= 3) s = inSuit(s);
        groups.push({ kind: "run", tiles: [s, s + 1, s + 2] });
      } else {
        let t = name === 3 && i === 0 ? ri(r, 27, 33) : name === 2 ? suitTile(r) : r() < 0.25 && name !== 4 ? ri(r, 27, 33) : suitTile(r);
        if (name >= 3 && t < 27) t = inSuit(t);
        groups.push({ kind: "pung", tiles: [t, t, t] });
      }
    }
    let pair = suitTile(r);
    if (name >= 3) pair = suit * 9 + (pair % 9);
    const tiles = [...groups.flatMap((g) => g.tiles), pair, pair];
    if (atMostFour(tiles) && handName(groups, pair) === name) return { groups, pair };
  }
}

/** A winning hand, laid out: what is it called? */
function nameHand(seed: number): Worked {
  const r = rngOf(`name-hand/${seed}`);
  const name = ri(r, 0, 4);
  const { groups, pair } = makeHand(r, name);
  const tiles = sortTiles([...groups.flatMap((g) => g.tiles), pair, pair]);
  const why = ["a mix of sets and runs in more than one suit", "all runs and a pair", "all sets and a pair, with no winds or dragons", "one suit plus winds or dragons", "every tile in one suit, with no winds or dragons"][name]!;
  return pick("Its name", "This hand wins. Which hand is it?", [...HAND_NAMES], name, `${HAND_NAMES[name]!.toLowerCase()}: ${why}`, tiles);
}

/* ---------------------------------------- lesson 9: waiting hands */

function waitingHand(r: Rng): { hand: number[]; wins: number[] } {
  for (;;) {
    const groups: number[][] = [];
    for (let i = 0; i < 4; i++) {
      if (r() < 0.6) {
        const s = runStart(r);
        groups.push([s, s + 1, s + 2]);
      } else {
        const t = ri(r, 0, TILE_COUNT - 1);
        groups.push([t, t, t]);
      }
    }
    const p = ri(r, 0, TILE_COUNT - 1);
    const full = [...groups.flat(), p, p];
    if (!atMostFour(full)) continue;
    const out = ri(r, 0, full.length - 1);
    const hand = sortTiles(full.filter((_, i) => i !== out));
    const wins = winningTiles(hand);
    if (wins.length) return { hand, wins };
  }
}

/** Thirteen tiles one away from winning: which of these four tiles would win? */
function waitPick(seed: number): Worked {
  const r = rngOf(`wait-pick/${seed}`);
  for (;;) {
    const { hand, wins } = waitingHand(r);
    const right = wins[ri(r, 0, wins.length - 1)]!;
    // near misses: tiles next to the hand's own tiles that do not win
    const near = shuffled(r, [...new Set(hand.flatMap((t) => [t - 2, t - 1, t, t + 1, t + 2]))].filter((t) => t >= 0 && t < TILE_COUNT && !wins.includes(t) && hand.filter((x) => x === t).length < 4));
    if (near.length < 3) continue;
    const opts = shuffled(r, [right, ...near.slice(0, 3)]);
    return pick("It wins on", "These 13 tiles are one away from winning. Which of these tiles would win?", opts.map(tileName), opts.indexOf(right), `the ${tileName(right)}${wins.length > 1 ? `; this hand wins on ${plural(wins.length, "tile")}: ${wins.map(tileName).join(", ")}` : ""}`, hand);
  }
}

/** Thirteen tiles one away from winning: how many different tiles would win? */
function waitCount(seed: number): Worked {
  const { hand, wins } = waitingHand(rngOf(`wait-count/${seed}`));
  return typed("Winning tiles", "These 13 tiles are one away from winning. How many different tiles would win?", wins.length, `${wins.length}: ${wins.map(tileName).join(", ")}`, hand);
}

/* ------------------------------------- lesson 10: choosing a discard */

/** True when a tile has a copy, or a tile of its suit within two, among the others. */
function connects(t: number, others: number[]): boolean {
  if (others.includes(t)) return true;
  if (isHonor(t)) return false;
  return others.some((o) => !isHonor(o) && groupOf(o) === groupOf(t) && Math.abs(rankOf(o) - rankOf(t)) <= 2);
}

/** Fourteen tiles where exactly one connects with nothing: which is it? */
function loner(seed: number): Worked {
  const r = rngOf(`loner/${seed}`);
  for (;;) {
    const hand: number[] = [];
    for (let i = 0; i < 3; i++) {
      if (r() < 0.5) {
        const s = runStart(r);
        hand.push(s, s + 1, s + 2);
      } else {
        const t = ri(r, 0, TILE_COUNT - 1);
        hand.push(t, t, t);
      }
    }
    const p = ri(r, 0, TILE_COUNT - 1);
    hand.push(p, p);
    let s = suitTile(r);
    while (rankOf(s) > 8) s = suitTile(r);
    hand.push(s, s + 1); // two tiles waiting to become a run
    const lone = ri(r, 0, TILE_COUNT - 1);
    hand.push(lone);
    if (!atMostFour(hand)) continue;
    const alone = hand.filter((t, i) => !connects(t, hand.filter((_, j) => j !== i)));
    if (alone.length !== 1 || alone[0] !== lone) continue;
    const others = shuffled(r, [...new Set(hand)].filter((t) => t !== lone)).slice(0, 3);
    const opts = shuffled(r, [lone, ...others]);
    return pick("Discard", "Every tile here works with another except one. Which is it?", opts.map(tileName), opts.indexOf(lone), `the ${tileName(lone)}: no copy of it and no tile of its suit near it`, sortTiles(hand));
  }
}

/** Two tiles you could let go: one already discarded, one not yet seen. Which is safer? */
function saferDiscard(seed: number): Worked {
  const r = rngOf(`safer/${seed}`);
  const a = ri(r, 0, TILE_COUNT - 1);
  let b = ri(r, 0, TILE_COUNT - 1);
  while (b === a) b = ri(r, 0, TILE_COUNT - 1);
  const seen = ri(r, 1, 2);
  const [x, y] = r() < 0.5 ? [a, b] : [b, a];
  return pick(
    "Safer",
    `You could let go of the ${tileName(x)} or the ${tileName(y)}. The ${tileName(a)} has been discarded ${seen === 1 ? "once" : "twice"} this hand; the ${tileName(b)} has not been seen. Which is the safer discard?`,
    [tileName(x), tileName(y)],
    x === a ? 0 : 1,
    `the ${tileName(a)}: a tile already discarded is generally safer than one not yet played`,
    [x, y],
  );
}

/* ----------------------------------------- lesson 11: Hong Kong faan */

const FAAN_ONE = Object.keys(FAAN).filter((k) => FAAN[k] === 1);

/** A hand's features: how many faan? */
function faanCount(seed: number): Worked {
  const r = rngOf(`faan-count/${seed}`);
  const pool = shuffled(r, FAAN_ONE.filter((k) => k !== "all chows (a peaceful hand)"));
  const items = pool.slice(0, ri(r, 1, 3));
  const whole = ri(r, 0, 4);
  if (whole === 1) items.push("all pungs");
  if (whole === 2) items.push("mixed one-suit");
  if (whole === 3 && !items.some((k) => k.startsWith("a pung"))) items.push("all chows (a peaceful hand)");
  const total = items.reduce((n, k) => n + FAAN[k]!, 0);
  return typed("Faan", `Hong Kong scoring. Your winning hand has: ${items.join("; ")}. How many faan?`, total, `${total}: ${items.map((k) => `${k} ${FAAN[k]}`).join(", ")}`);
}

/** A hand's faan and the table's minimum: may you declare the win? */
function faanMin(seed: number): Worked {
  const r = rngOf(`faan-min/${seed}`);
  const level = ri(r, 0, 2);
  const min = [0, 3, 5][level]!;
  const have = ri(r, 0, 7);
  const ok = have >= min;
  const table = ["an easy table, with no minimum", "a medium table, with a 3-faan minimum", "a hard table, with a 5-faan minimum"][level]!;
  return pick("May you win?", `You play at ${table}. Your complete hand is worth ${plural(have, "faan", "faan")}. May you declare the win?`, ["Yes", "No"], ok ? 0 : 1, ok ? `yes: ${have} meets the minimum` : `no: ${have} is under the ${min}-faan minimum`);
}

export const MAHJONG_DRILLS: Record<string, Drill> = {
  // lesson 4, a turn
  "claim-take": seeded(claimTake),
  "claim-who": seeded(claimWho),
  // lesson 5, kongs and the end of the wall
  "kong-ok": seeded(kongOk),
  "wall-left": seeded(wallLeft),
  "hand-size": seeded(handSize),
  // lesson 6, winds
  "seat-wind": seeded(seatWind),
  "wind-value": seeded(windValue),
  "next-banker": seeded(nextBanker),
  // lesson 7, scoring
  "set-points": seeded(setPts),
  "double-up": seeded(doubleUp),
  "score-hand": seeded(scoreHand),
  // lesson 8, common hands
  "name-hand": seeded(nameHand),
  // lesson 9, waiting hands
  "wait-pick": seeded(waitPick),
  "wait-count": seeded(waitCount),
  // lesson 10, choosing a discard
  loner: seeded(loner),
  "safer-discard": seeded(saferDiscard),
  // lesson 11, Hong Kong faan
  "faan-count": seeded(faanCount),
  "faan-min": seeded(faanMin),
};

