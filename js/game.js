// Pure Wordle game logic: no DOM, no network. ui.js draws it and api.js talks to the server.
// Because it has no browser dependencies, the same file can be unit tested in Node.

const MAX_GUESSES = 6;
const WORD_LENGTH = 5;
const BASE_SCORE = 1024;

// Scores a guess against the target using letter counts.
// Returns an array of "correct" | "present" | "absent", one per letter.
// Exact matches are marked first; a misplaced letter is only "present" while the
// target still has an unused copy of it, so a letter is never credited more
// times than it occurs in the target.
function evaluateGuess(guess, target) {
  const result = new Array(WORD_LENGTH).fill("absent");
  const remaining = {};

  for (let i = 0; i < WORD_LENGTH; i++) {
    remaining[target[i]] = (remaining[target[i]] || 0) + 1;
  }

  for (let i = 0; i < WORD_LENGTH; i++) {
    if (guess[i] === target[i]) {
      result[i] = "correct";
      remaining[guess[i]]--;
    }
  }

  for (let i = 0; i < WORD_LENGTH; i++) {
    if (result[i] === "correct") {
      continue;
    }
    if (remaining[guess[i]] > 0) {
      result[i] = "present";
      remaining[guess[i]]--;
    }
  }

  return result;
}

// Points for solving the word on trial n: 1024 / 2^(n - 1) for 1 <= n <= 6, otherwise 0.
function scoreForAttempt(attempt) {
  if (!Number.isInteger(attempt) || attempt < 1 || attempt > MAX_GUESSES) {
    return 0;
  }
  return BASE_SCORE / 2 ** (attempt - 1);
}

// Formats a number of seconds as HH:MM:SS (for example 3725 -> "01:02:05").
// Used by the game timer and, later, the leaderboard.
function formatDuration(totalSeconds) {
  const seconds = Math.max(0, Math.floor(Number(totalSeconds) || 0));
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const rest = seconds % 60;
  return [hours, minutes, rest].map(function (n) {
    return String(n).padStart(2, "0");
  }).join(":");
}

// Checks a typed guess before it is submitted.
// Returns { ok: true } or { ok: false, reason: "too_short" | "invalid_chars" | "not_in_list" }.
function validateGuess(guess, allowedWords) {
  if (typeof guess !== "string" || guess.length < WORD_LENGTH) {
    return { ok: false, reason: "too_short" };
  }
  if (!/^[A-Z]{5}$/.test(guess)) {
    return { ok: false, reason: "invalid_chars" };
  }
  if (!allowedWords.has(guess)) {
    return { ok: false, reason: "not_in_list" };
  }
  return { ok: true };
}

// One game: a hidden target and up to six guesses.
class Game {
  #target;
  #allowed;
  #guesses = [];
  #status = "playing";

  constructor(target, allowedWords) {
    this.#target = target;
    this.#allowed = allowedWords;
  }

  get attempts() {
    return this.#guesses.length;
  }

  get status() {
    return this.#status;
  }

  get over() {
    return this.#status !== "playing";
  }

  // The target is only revealed once the game has ended.
  reveal() {
    return this.over ? this.#target : null;
  }

  // Submits a guess. Returns one of:
  //   { outcome: "ignored" }                      the game is already over
  //   { outcome: "invalid", reason }              rejected; does not use up a guess
  //   { outcome: "continue", result, attempt }    wrong guess, keep playing
  //   { outcome: "won" | "lost", result, attempt, score }
  submit(rawGuess) {
    if (this.over) {
      return { outcome: "ignored" };
    }

    const guess = String(rawGuess).toUpperCase();
    const check = validateGuess(guess, this.#allowed);
    if (!check.ok) {
      return { outcome: "invalid", reason: check.reason };
    }

    const result = evaluateGuess(guess, this.#target);
    this.#guesses.push(guess);
    const attempt = this.#guesses.length;

    if (guess === this.#target) {
      this.#status = "won";
      return { outcome: "won", result: result, attempt: attempt, score: scoreForAttempt(attempt) };
    }
    if (attempt >= MAX_GUESSES) {
      this.#status = "lost";
      return { outcome: "lost", result: result, attempt: attempt, score: 0 };
    }
    return { outcome: "continue", result: result, attempt: attempt };
  }
}

if (typeof module !== "undefined" && module.exports) {
  module.exports = { evaluateGuess, scoreForAttempt, validateGuess, formatDuration, Game, MAX_GUESSES, WORD_LENGTH };
}
