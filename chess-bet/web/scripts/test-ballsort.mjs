// Node checks for Ball Sort logic: deterministic daily puzzle, solvability, streak math.
// Run: node scripts/test-ballsort.mjs (from web/)
import assert from "node:assert/strict";
import {
  CAPACITY, GENERATOR_VERSION, activeStreak, applyDailyCompletion, applyMove, canMove,
  cloneTubes, dailyPuzzle, dailySeed, dateKey, freshDailyProgress, isSolved, levelColors,
  levelPuzzle, nextDateKey, normalizeProgress, solvePuzzle, verifySolution,
} from "../public/games/ballsort/logic.js";

let passed = 0;
function test(name, fn) {
  try {
    fn();
    passed++;
    console.log(`ok - ${name}`);
  } catch (err) {
    console.error(`FAIL - ${name}`);
    throw err;
  }
}

test("local date key uses local calendar day", () => {
  assert.equal(dateKey(new Date(2026, 11, 27, 0, 1)), "2026-12-27");
  assert.equal(dateKey(new Date(2026, 11, 27, 23, 59)), "2026-12-27");
  assert.equal(dateKey(new Date(2027, 0, 1, 0, 0)), "2027-01-01");
  assert.equal(nextDateKey("2026-12-31"), "2027-01-01");
});

test("one date gives the same daily puzzle", () => {
  const a = dailyPuzzle("2026-12-27");
  const b = dailyPuzzle("2026-12-27");
  assert.deepEqual(a.startTubes, b.startTubes);
  assert.deepEqual(a.tubes, b.tubes);
  assert.deepEqual(a.solution, b.solution);
  assert.ok(dailySeed("2026-12-27").includes(GENERATOR_VERSION));
  assert.notDeepEqual(dailyPuzzle("2026-12-28").startTubes, a.startTubes);
});

test("daily puzzles are well-formed and solvable for a whole year", () => {
  let day = "2026-01-01";
  for (let i = 0; i < 365; i++) {
    const p = dailyPuzzle(day);
    assert.equal(p.startTubes.length, 10, `${day}: 8 colours + 2 empty tubes`);
    assert.equal(p.startTubes.filter((tube) => tube.length === 0).length, 2, `${day}: two empty tubes`);
    assert.equal(p.startTubes.flat().length, 8 * CAPACITY, `${day}: ball count`);
    assert.equal(isSolved(p.startTubes), false, `${day}: not already solved`);
    assert.notEqual(p.fallback, true, `${day}: generator must not fall back`);
    assert.ok(p.solution.length > 0, `${day}: has a solution`);
    assert.equal(verifySolution(p.startTubes, p.solution), true, `${day}: solution replays legally`);
    day = nextDateKey(day);
  }
});

test("levels grow from 3 to 12 colours and are solvable", () => {
  assert.equal(levelColors(1), 3);
  assert.equal(levelColors(10), 12);
  assert.equal(levelColors(50), 12);
  for (let level = 1; level <= 30; level++) {
    const p = levelPuzzle(level);
    const colors = levelColors(level);
    assert.equal(p.startTubes.length, colors + 2, `level ${level}: tubes`);
    assert.equal(p.startTubes.filter((tube) => tube.length === 0).length, 2, `level ${level}: empty tubes`);
    assert.equal(p.startTubes.flat().length, colors * CAPACITY, `level ${level}: balls`);
    assert.equal(isSolved(p.startTubes), false, `level ${level}: not trivial`);
    assert.notEqual(p.fallback, true, `level ${level}: no fallback`);
    assert.equal(verifySolution(p.startTubes, p.solution), true, `level ${level}: solvable`);
  }
  assert.deepEqual(levelPuzzle(7).startTubes, levelPuzzle(7).startTubes);
});

test("move rules: top ball only, empty or same colour, capacity 4", () => {
  const tubes = [[0, 1], [0], [], [1, 1, 1, 1], [1]];
  assert.equal(CAPACITY, 4);
  assert.equal(canMove(tubes, 0, 4), true, "same colour and room");
  assert.equal(canMove(tubes, 0, 2), true, "empty tube");
  assert.equal(canMove(tubes, 0, 3), false, "full tube");
  assert.equal(canMove(tubes, 0, 1), false, "different colour");
  assert.equal(canMove(tubes, 2, 1), false, "empty source");
  assert.equal(canMove(tubes, 0, 0), false, "same tube");
  const copy = cloneTubes(tubes);
  assert.equal(applyMove(copy, 0, 4), 1);
  assert.deepEqual(copy[0], [0]);
  assert.deepEqual(copy[4], [1, 1]);
  assert.equal(isSolved(copy), false);
  assert.equal(isSolved([[0, 0, 0, 0], [], [1, 1, 1, 1]]), true);
  assert.equal(isSolved([[0, 0, 0], [], [1, 1, 1, 1]]), false, "short tube is not solved");
});

test("solver and verifier reject illegal moves and unsolvable input", () => {
  const p = dailyPuzzle("2026-12-27");
  assert.equal(verifySolution(p.startTubes, []), false);
  assert.equal(verifySolution(p.startTubes, [{ from: 0, to: 0 }]), false);
  const broken = cloneTubes(p.startTubes);
  broken[9].push(99);
  assert.equal(solvePuzzle(broken, 100).ok, false);
  assert.equal(verifySolution(broken, p.solution), false);
});

test("streak counts once per day, continues on consecutive days and resets after a gap", () => {
  let d = freshDailyProgress();
  assert.equal(activeStreak(d, "2026-12-27"), 0);

  d = applyDailyCompletion(d, "2026-12-27");
  assert.deepEqual(d, { lastDate: "2026-12-27", streak: 1 });
  assert.equal(activeStreak(d, "2026-12-27"), 1);

  const repeat = applyDailyCompletion(d, "2026-12-27");
  assert.deepEqual(repeat, d, "same-day replay does not increase streak");
  assert.equal(activeStreak(repeat, "2026-12-27"), 1);

  d = applyDailyCompletion(d, "2026-12-28");
  assert.deepEqual(d, { lastDate: "2026-12-28", streak: 2 });
  assert.equal(activeStreak(d, "2026-12-28"), 2, "active on the solved day");
  assert.equal(activeStreak(d, "2026-12-29"), 2, "still active before today's solve");

  const older = applyDailyCompletion(d, "2026-12-20");
  assert.deepEqual(older, d, "older date does not overwrite progress");

  assert.equal(activeStreak(d, "2026-12-30"), 0, "gap breaks the active streak");
  const afterGap = applyDailyCompletion(d, "2026-12-30");
  assert.deepEqual(afterGap, { lastDate: "2026-12-30", streak: 1 });

  let chain = freshDailyProgress();
  let day = "2026-03-01";
  for (let i = 1; i <= 10; i++) {
    chain = applyDailyCompletion(chain, day);
    chain = applyDailyCompletion(chain, day);
    assert.equal(chain.streak, i);
    day = nextDateKey(day);
  }
});

test("saved progress normalisation is safe", () => {
  assert.deepEqual(normalizeProgress(null), { v: 1, unlocked: 1, daily: { lastDate: null, streak: 0 } });
  assert.deepEqual(normalizeProgress({ unlocked: -4, daily: { lastDate: "bad", streak: 7 } }),
    { v: 1, unlocked: 1, daily: { lastDate: null, streak: 0 } });
  assert.deepEqual(normalizeProgress({ unlocked: 5, daily: { lastDate: "2026-12-27", streak: 3 } }),
    { v: 1, unlocked: 5, daily: { lastDate: "2026-12-27", streak: 3 } });
});

console.log(`\n${passed} Ball Sort logic tests passed`);
