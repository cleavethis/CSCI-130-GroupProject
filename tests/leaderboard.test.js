// Leaderboard tests (PDF section 14): every sort field in both directions, numeric time sorting,
// deterministic ties, and the API aggregates.
// Run: node --test tests/leaderboard.test.js
// The unit tests need nothing. The API tests need Apache and MySQL running with the database set up;
// override the address with API_BASE, for example API_BASE=http://localhost/130/groupProject/api
const test = require("node:test");
const assert = require("node:assert/strict");
const { formatTime, compareByTieBreakers, sortRows } = require("../js/leaderboard-logic.js");

const BASE = (process.env.API_BASE || "http://localhost/130/groupProject/api").replace(/\/$/, "");

function row(username, score, gamesPlayed, totalTime, completedGames) {
  return { username, score, gamesPlayed, totalTime, completedGames };
}
const names = (rows) => rows.map((r) => r.username);

// Values chosen so numeric order differs from text order (9 < 10 < 100, 95 s < 3700 s).
const SAMPLE = [
  row("cara", 100, 9, 3700, 10),
  row("ann", 1024, 100, 95, 2),
  row("bob", 512, 10, 9, 100),
  row("dave", 0, 1, 0, 0),
];

test("formatTime", async (t) => {
  await t.test("shows HH:MM:SS", () => {
    assert.equal(formatTime(0), "00:00:00");
    assert.equal(formatTime(9), "00:00:09");
    assert.equal(formatTime(95), "00:01:35");
    assert.equal(formatTime(5075), "01:24:35");
    assert.equal(formatTime(3600), "01:00:00");
  });
});

test("sorting: every column in both directions", async (t) => {
  const expected = {
    username: { asc: ["ann", "bob", "cara", "dave"], desc: ["dave", "cara", "bob", "ann"] },
    score: { asc: ["dave", "cara", "bob", "ann"], desc: ["ann", "bob", "cara", "dave"] },
    gamesPlayed: { asc: ["dave", "cara", "bob", "ann"], desc: ["ann", "bob", "cara", "dave"] },
    totalTime: { asc: ["dave", "bob", "ann", "cara"], desc: ["cara", "ann", "bob", "dave"] },
    completedGames: { asc: ["dave", "ann", "cara", "bob"], desc: ["bob", "cara", "ann", "dave"] },
  };
  for (const column of Object.keys(expected)) {
    for (const direction of ["asc", "desc"]) {
      await t.test(column + " " + direction, () => {
        assert.deepEqual(names(sortRows(SAMPLE, column, direction)), expected[column][direction]);
      });
    }
  }

  await t.test("does not change the original array", () => {
    const copy = SAMPLE.map((r) => Object.assign({}, r));
    sortRows(SAMPLE, "totalTime", "asc");
    assert.deepEqual(SAMPLE, copy);
  });
});

test("sorting: time uses numeric seconds, not the HH:MM:SS text", async (t) => {
  await t.test("9 s, 95 s and 3700 s order correctly", () => {
    assert.deepEqual(names(sortRows(SAMPLE, "totalTime", "asc")), ["dave", "bob", "ann", "cara"]);
  });
  await t.test("numbers sort numerically, not as text (100 > 10 > 9)", () => {
    assert.deepEqual(names(sortRows(SAMPLE, "gamesPlayed", "desc")), ["ann", "bob", "cara", "dave"]);
  });
});

test("sorting: deterministic ties", async (t) => {
  await t.test("default order: score, then completed games, then time, then username", () => {
    const tied = [
      row("zed", 500, 5, 60, 3),
      row("amy", 500, 5, 60, 3), // identical stats: username decides
      row("bea", 500, 5, 30, 3), // faster than the two above
      row("cal", 500, 5, 90, 4), // more completed games
      row("dan", 900, 1, 999, 1), // higher score
    ];
    assert.deepEqual(names(sortRows(tied, "score", "desc")), ["dan", "cal", "bea", "amy", "zed"]);
  });

  await t.test("a tie on the chosen column falls back to the same rules, in either direction", () => {
    const tied = [row("b", 100, 4, 50, 2), row("a", 100, 4, 50, 2), row("c", 300, 4, 20, 3)];
    assert.deepEqual(names(sortRows(tied, "gamesPlayed", "asc")), ["c", "a", "b"]);
    assert.deepEqual(names(sortRows(tied, "gamesPlayed", "desc")), ["c", "a", "b"]);
  });

  await t.test("the result does not depend on the input order", () => {
    const base = [
      row("a", 10, 2, 5, 1), row("b", 10, 2, 5, 1), row("c", 10, 3, 5, 1),
      row("d", 20, 2, 9, 2), row("e", 20, 2, 9, 2), row("f", 0, 0, 0, 0),
    ];
    for (const column of ["username", "score", "gamesPlayed", "totalTime", "completedGames"]) {
      for (const direction of ["asc", "desc"]) {
        const reference = names(sortRows(base, column, direction));
        for (let shift = 1; shift < base.length; shift++) {
          const rotated = base.slice(shift).concat(base.slice(0, shift));
          assert.deepEqual(names(sortRows(rotated, column, direction)), reference, column + " " + direction);
        }
        assert.deepEqual(names(sortRows([...base].reverse(), column, direction)), reference, column + " " + direction);
      }
    }
  });

  await t.test("compareByTieBreakers is 0 only for the same player", () => {
    assert.equal(compareByTieBreakers(row("a", 1, 1, 1, 1), row("a", 1, 1, 1, 1)), 0);
    assert.notEqual(compareByTieBreakers(row("a", 1, 1, 1, 1), row("b", 1, 1, 1, 1)), 0);
  });
});

// ---------- API tests (need the server) ----------

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function api(method, path, body, cookie) {
  const response = await fetch(BASE + "/" + path, {
    method,
    headers: Object.assign(
      { Accept: "application/json" },
      body !== undefined ? { "Content-Type": "application/json" } : {},
      cookie ? { Cookie: cookie } : {}
    ),
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const setCookie = response.headers.getSetCookie();
  let data = null;
  try {
    data = await response.json();
  } catch (error) {
    data = null;
  }
  return { status: response.status, data, cookie: setCookie.length ? setCookie[setCookie.length - 1].split(";")[0] : cookie };
}

// Registers a player (which logs them in) and returns helpers that play games for them.
async function newPlayer(prefix) {
  const username = prefix + Math.floor(Math.random() * 1e6).toString(36);
  const registered = await api("POST", "auth/register.php", { username, password: "password123" });
  assert.equal(registered.status, 201);
  let cookie = registered.cookie;
  return {
    username,
    async start() {
      const result = await api("POST", "games/start.php", {}, cookie);
      assert.equal(result.status, 201);
      return result.data.game_id;
    },
    async finish(gameId, won, attempts, duration) {
      const result = await api("POST", "games/complete.php", { game_id: gameId, won, attempts, duration_seconds: duration }, cookie);
      assert.equal(result.status, 200);
    },
  };
}

test("leaderboard API", async (t) => {
  // Two players with known results (about 7 s of waiting so the durations are plausible):
  //   alice: win on trial 1 (1024, 3 s), win on trial 2 (512, 2 s), then one game left abandoned
  //   bobby: loss after 6 trials (0 points, 6 s), and nothing else
  const prefix = "lb" + Date.now().toString(36);
  const alice = await newPlayer(prefix + "a");
  const bobby = await newPlayer(prefix + "b");
  const quiet = await newPlayer(prefix + "c"); // registered, never played

  const a1 = await alice.start();
  const b1 = await bobby.start();
  await sleep(4000);
  await alice.finish(a1, true, 1, 3);
  const a2 = await alice.start();
  await sleep(3000);
  await alice.finish(a2, true, 2, 2);
  await bobby.finish(b1, false, 6, 6);
  await alice.start(); // left in progress
  await alice.start(); // starting again marks the previous one abandoned

  const response = await api("GET", "leaderboard.php");
  const board = response.data;
  const find = (player) => board.find((r) => r.username === player.username);

  await t.test("is public (no login) and returns a JSON array", () => {
    assert.equal(response.status, 200);
    assert.ok(Array.isArray(board));
  });

  await t.test("every row has the five required fields as integers (username is text)", () => {
    for (const r of board) {
      assert.equal(typeof r.username, "string");
      for (const key of ["score", "gamesPlayed", "totalTime", "completedGames"]) {
        assert.ok(Number.isInteger(r[key]) && r[key] >= 0, key + " for " + r.username);
      }
    }
  });

  await t.test("one row per player", () => {
    const seen = new Set(board.map((r) => r.username));
    assert.equal(seen.size, board.length);
    assert.equal(board.filter((r) => r.username === alice.username).length, 1);
  });

  await t.test("score, completed games and total time add up for completed games only", () => {
    // 4 games started, 2 completed, 1 abandoned, 1 still in progress: only the 2 completed count
    assert.deepEqual(find(alice), row(alice.username, 1536, 4, 5, 2));
  });

  await t.test("a loss counts as completed, adds time, and adds zero points", () => {
    assert.deepEqual(find(bobby), row(bobby.username, 0, 1, 6, 1));
  });

  await t.test("a player who never played appears with all zeros", () => {
    assert.deepEqual(find(quiet), row(quiet.username, 0, 0, 0, 0));
  });

  await t.test("default order: score high to low, then completed games, then time", () => {
    for (let i = 1; i < board.length; i++) {
      const p = board[i - 1];
      const q = board[i];
      const keys = [q.score - p.score, q.completedGames - p.completedGames, p.totalTime - q.totalTime];
      const firstDifference = keys.find((k) => k !== 0);
      assert.ok(firstDifference === undefined || firstDifference < 0, p.username + " should not rank below " + q.username);
    }
  });

  await t.test("sorting the API rows with every column and direction keeps one row per player", () => {
    for (const column of ["username", "score", "gamesPlayed", "totalTime", "completedGames"]) {
      for (const direction of ["asc", "desc"]) {
        const sorted = sortRows(board, column, direction);
        assert.equal(sorted.length, board.length);
        assert.equal(new Set(names(sorted)).size, board.length);
      }
    }
  });

  await t.test("totalTime sorts by numeric seconds on real data", () => {
    const sorted = sortRows(board, "totalTime", "asc").map((r) => r.totalTime);
    for (let i = 1; i < sorted.length; i++) assert.ok(sorted[i - 1] <= sorted[i]);
  });
});
