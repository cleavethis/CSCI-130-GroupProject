// Unit tests for js/game.js. Run from the project root with:  node --test
// Uses Node's built-in test runner, so nothing needs to be installed.
const test = require("node:test");
const assert = require("node:assert");
const { evaluateGuess, scoreForAttempt, validateGuess, formatDuration, Game } = require("../js/game.js");

// Shorthand: "correct" -> c, "present" -> p, "absent" -> a, so results read as one string.
function states(guess, target) {
  return evaluateGuess(guess, target).map(function (s) { return s[0]; }).join("");
}

const WORDS = new Set(["CRANE", "ABOUT", "WATER", "HOUSE", "LIGHT", "PLANT", "SMILE", "TRAIN", "WORLD"]);

test("scoring: points for a win on trials 1 to 6, and 0 otherwise", function () {
  assert.deepStrictEqual([1, 2, 3, 4, 5, 6].map(scoreForAttempt), [1024, 512, 256, 128, 64, 32]);
  assert.strictEqual(scoreForAttempt(0), 0);
  assert.strictEqual(scoreForAttempt(7), 0);
  assert.strictEqual(scoreForAttempt(2.5), 0);
  assert.strictEqual(scoreForAttempt("3"), 0);
});

test("letter evaluation: all correct", function () {
  assert.strictEqual(states("CRANE", "CRANE"), "ccccc");
});

test("letter evaluation: all absent", function () {
  assert.strictEqual(states("BUILD", "CRANE"), "aaaaa");
});

test("letter evaluation: misplaced letters", function () {
  assert.strictEqual(states("ABOUT", "CRANE"), "paaaa");
  assert.strictEqual(states("NACRE", "CRANE"), "ppppc");
});

test("letter evaluation: repeated letters in the guess", function () {
  // Target has one E: only one of the guessed Es is credited.
  assert.strictEqual(states("SPEED", "ABIDE"), "aapap");
  // Target has one S at position 3: an exact match is credited before misplaced copies.
  assert.strictEqual(states("SASSY", "GLASS"), "ppaca");
});

test("letter evaluation: repeated letters in the target", function () {
  assert.strictEqual(states("LLAMA", "HELLO"), "ppaaa");
  assert.strictEqual(states("EERIE", "GREEN"), "pppaa");
  assert.strictEqual(states("LEVEL", "ALLEY"), "paacp");
});

test("input validation: too short, too long, non-letters, word not in list", function () {
  assert.deepStrictEqual(validateGuess("", WORDS), { ok: false, reason: "too_short" });
  assert.deepStrictEqual(validateGuess("CRAN", WORDS), { ok: false, reason: "too_short" });
  assert.deepStrictEqual(validateGuess("CRANES", WORDS), { ok: false, reason: "invalid_chars" });
  assert.deepStrictEqual(validateGuess("CR4NE", WORDS), { ok: false, reason: "invalid_chars" });
  assert.deepStrictEqual(validateGuess("CR NE", WORDS), { ok: false, reason: "invalid_chars" });
  assert.deepStrictEqual(validateGuess("ZZZZZ", WORDS), { ok: false, reason: "not_in_list" });
  assert.deepStrictEqual(validateGuess("CRANE", WORDS), { ok: true });
});

test("game: a rejected guess does not use up a try", function () {
  const game = new Game("CRANE", WORDS);
  assert.strictEqual(game.submit("AB").outcome, "invalid");
  assert.strictEqual(game.submit("ZZZZZ").outcome, "invalid");
  assert.strictEqual(game.attempts, 0);
  assert.strictEqual(game.over, false);
});

test("game: winning on each trial 1 to 6 scores 1024 down to 32", function () {
  const expected = [1024, 512, 256, 128, 64, 32];
  for (let trial = 1; trial <= 6; trial++) {
    const game = new Game("CRANE", WORDS);
    for (let i = 1; i < trial; i++) {
      assert.strictEqual(game.submit("ABOUT").outcome, "continue");
    }
    const result = game.submit("crane");
    assert.strictEqual(result.outcome, "won");
    assert.strictEqual(result.attempt, trial);
    assert.strictEqual(result.score, expected[trial - 1]);
    assert.strictEqual(game.status, "won");
  }
});

test("game: six wrong guesses lose with 0 points and reveal the target", function () {
  const game = new Game("CRANE", WORDS);
  for (let i = 1; i <= 5; i++) {
    assert.strictEqual(game.submit("ABOUT").outcome, "continue");
    assert.strictEqual(game.reveal(), null);
  }
  const result = game.submit("HOUSE");
  assert.strictEqual(result.outcome, "lost");
  assert.strictEqual(result.score, 0);
  assert.strictEqual(game.status, "lost");
  assert.strictEqual(game.reveal(), "CRANE");
});

test("game: no guesses are accepted after the game ends", function () {
  const won = new Game("CRANE", WORDS);
  won.submit("CRANE");
  assert.strictEqual(won.submit("ABOUT").outcome, "ignored");
  assert.strictEqual(won.attempts, 1);

  const lost = new Game("CRANE", WORDS);
  for (let i = 0; i < 6; i++) {
    lost.submit("ABOUT");
  }
  assert.strictEqual(lost.submit("CRANE").outcome, "ignored");
  assert.strictEqual(lost.attempts, 6);
});

test("game: the target is not readable from outside while playing", function () {
  const game = new Game("CRANE", WORDS);
  assert.strictEqual(game.target, undefined);
  assert.ok(!JSON.stringify(game).includes("CRANE"));
});

test("cumulative score is the sum of points from completed games", function () {
  const results = [["CRANE", 1], ["CRANE", 3], ["CRANE", 7]]; // trial 7 means never solved
  let total = 0;
  results.forEach(function (entry) {
    const game = new Game(entry[0], WORDS);
    let last;
    for (let i = 1; i <= Math.min(entry[1], 6); i++) {
      last = game.submit(i === entry[1] ? "CRANE" : "ABOUT");
    }
    total += last.score;
  });
  assert.strictEqual(total, 1024 + 256 + 0);
});

test("formatDuration: HH:MM:SS and safe handling of bad input", function () {
  assert.strictEqual(formatDuration(0), "00:00:00");
  assert.strictEqual(formatDuration(5), "00:00:05");
  assert.strictEqual(formatDuration(3725), "01:02:05");
  assert.strictEqual(formatDuration(86399), "23:59:59");
  assert.strictEqual(formatDuration(-3), "00:00:00");
  assert.strictEqual(formatDuration("abc"), "00:00:00");
});
