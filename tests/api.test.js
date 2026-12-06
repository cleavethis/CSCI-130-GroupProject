// API tests for accounts and saved games. Needs Apache and MySQL running with the database set up.
// Run: node --test tests/api.test.js
// Override the address with API_BASE, for example API_BASE=http://localhost/130/groupProject/api
const test = require("node:test");
const assert = require("node:assert/strict");

const BASE = (process.env.API_BASE || "http://localhost/130/groupProject/api").replace(/\/$/, "");
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

class Client {
  constructor() {
    this.cookie = "";
  }

  async call(method, path, body, headers) {
    const response = await fetch(BASE + "/" + path, {
      method,
      headers: Object.assign(
        { Accept: "application/json" },
        body !== undefined ? { "Content-Type": "application/json" } : {},
        this.cookie ? { Cookie: this.cookie } : {},
        headers || {}
      ),
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
    const setCookie = response.headers.getSetCookie();
    if (setCookie.length > 0) {
      this.cookie = setCookie[setCookie.length - 1].split(";")[0];
    }
    let data = null;
    try {
      data = await response.json();
    } catch (error) {
      data = null;
    }
    return { status: response.status, data };
  }

  post(path, body) {
    return this.call("POST", path, body);
  }

  get(path) {
    return this.call("GET", path);
  }

  async start() {
    const result = await this.post("games/start.php", {});
    assert.equal(result.status, 201);
    return result.data.game_id;
  }

  complete(gameId, won, attempts, duration, extra) {
    return this.post("games/complete.php", Object.assign({ game_id: gameId, won, attempts, duration_seconds: duration }, extra));
  }
}

async function newPlayer() {
  const client = new Client();
  const name = "t" + Date.now().toString(36) + Math.floor(Math.random() * 1e4).toString(36);
  const result = await client.post("auth/register.php", { username: name, password: "password123" });
  assert.equal(result.status, 201);
  return client;
}

test("accounts", async (t) => {
  await t.test("me without a session is 401", async () => {
    assert.equal((await new Client().get("me.php")).status, 401);
  });

  await t.test("register, duplicate, invalid input, login, logout", async () => {
    const client = new Client();
    const name = "a" + Date.now().toString(36);
    assert.equal((await client.post("auth/register.php", { username: name, password: "password123" })).status, 201);
    assert.equal((await new Client().post("auth/register.php", { username: name, password: "password123" })).status, 409);
    assert.equal((await new Client().post("auth/register.php", { username: "a!", password: "password123" })).status, 400);
    assert.equal((await new Client().post("auth/register.php", { username: name + "x", password: "short" })).status, 400);
    assert.equal((await new Client().post("auth/login.php", { username: name, password: "wrongpassword" })).status, 401);
    const login = new Client();
    assert.equal((await login.post("auth/login.php", { username: name, password: "password123" })).status, 200);
    assert.equal((await login.get("me.php")).status, 200);
    assert.equal((await login.post("auth/logout.php", {})).status, 200);
    assert.equal((await login.get("me.php")).status, 401);
  });
});

test("saved games", async (t) => {
  await t.test("guests cannot start or complete games", async () => {
    const guest = new Client();
    assert.equal((await guest.post("games/start.php", {})).status, 401);
    assert.equal((await guest.complete(1, true, 1, 5)).status, 401);
  });

  await t.test("requests must be JSON", async () => {
    const player = await newPlayer();
    const result = await player.call("POST", "games/start.php", undefined);
    assert.equal(result.status, 415);
    assert.equal((await player.get("games/start.php")).status, 405);
  });

  await t.test("win in 2, win in 6 and a loss give 544 points over 3 completed games", async () => {
    const player = await newPlayer();
    let id = await player.start();
    let result = await player.complete(id, true, 2, 4);
    assert.equal(result.status, 200);
    assert.equal(result.data.game.score, 512);

    id = await player.start();
    await sleep(3000);
    result = await player.complete(id, true, 6, 12);
    assert.equal(result.data.game.score, 32);

    id = await player.start();
    await sleep(3000);
    result = await player.complete(id, false, 6, 12);
    assert.equal(result.data.game.score, 0);

    const me = await player.get("me.php");
    assert.deepEqual(me.data.stats, {
      score: 544,
      games_played: 3,
      completed_games: 3,
      games_won: 2,
      total_time: 28,
    });
  });

  await t.test("scores follow the attempt number and ignore any client score", async () => {
    const expected = [1024, 512, 256, 128, 64, 32];
    const players = await Promise.all(expected.map(() => newPlayer()));
    const ids = await Promise.all(players.map((player) => player.start()));
    await sleep(3000);
    for (let i = 0; i < 6; i++) {
      const result = await players[i].complete(ids[i], true, i + 1, (i + 1) * 2, { score: 99999 });
      assert.equal(result.status, 200);
      assert.equal(result.data.game.score, expected[i]);
    }
  });

  await t.test("stats survive a new login from a second client", async () => {
    const name = "p" + Date.now().toString(36) + Math.floor(Math.random() * 1e4).toString(36);
    const first = new Client();
    assert.equal((await first.post("auth/register.php", { username: name, password: "password123" })).status, 201);
    const id = await first.start();
    assert.equal((await first.complete(id, true, 2, 4)).status, 200);
    assert.equal((await first.post("auth/logout.php", {})).status, 200);

    const second = new Client();
    assert.equal((await second.post("auth/login.php", { username: name, password: "password123" })).status, 200);
    const stats = (await second.get("me.php")).data.stats;
    assert.deepEqual(stats, { score: 512, games_played: 1, completed_games: 1, games_won: 1, total_time: 4 });
  });

  await t.test("a game completes only once", async () => {
    const player = await newPlayer();
    const id = await player.start();
    assert.equal((await player.complete(id, true, 2, 4)).status, 200);
    assert.equal((await player.complete(id, true, 1, 4)).status, 409);
    const me = await player.get("me.php");
    assert.equal(me.data.stats.score, 512);
  });

  await t.test("simultaneous completions credit one game", async () => {
    const player = await newPlayer();
    const id = await player.start();
    const results = await Promise.all(Array.from({ length: 8 }, () => player.complete(id, true, 2, 4)));
    assert.equal(results.filter((r) => r.status === 200).length, 1);
    assert.equal(results.filter((r) => r.status === 409).length, 7);
    assert.equal((await player.get("me.php")).data.stats.score, 512);
  });

  await t.test("another player's game cannot be completed", async () => {
    const owner = await newPlayer();
    const other = await newPlayer();
    const id = await owner.start();
    assert.equal((await other.complete(id, true, 2, 4)).status, 404);
    assert.equal((await owner.complete(id, true, 2, 4)).status, 200);
  });

  await t.test("a game that does not exist is 404", async () => {
    const player = await newPlayer();
    assert.equal((await player.complete(2147483000, true, 2, 4)).status, 404);
  });

  await t.test("invalid values are rejected with 400", async () => {
    const player = await newPlayer();
    const id = await player.start();
    const bad = [
      [true, 0, 4], [true, 7, 14], [false, 3, 6], [true, 2, -1], [true, 2, 99999],
      [true, 2.5, 5], [true, 2, 4.5], ["true", 2, 4], [true, "2", 4],
    ];
    for (const [won, attempts, duration] of bad) {
      const result = await player.complete(id, won, attempts, duration);
      assert.equal(result.status, 400, JSON.stringify([won, attempts, duration]));
    }
    assert.equal((await player.post("games/complete.php", { game_id: "1", won: true, attempts: 2, duration_seconds: 4 })).status, 400);
    assert.equal((await player.post("games/complete.php", { won: true, attempts: 2, duration_seconds: 4 })).status, 400);
    assert.equal((await player.complete(id, true, 2, 4)).status, 200);
  });

  await t.test("durations must be plausible for the attempts and the elapsed server time", async () => {
    const player = await newPlayer();
    const id = await player.start();
    assert.equal((await player.complete(id, true, 1, 0)).status, 400);
    assert.equal((await player.complete(id, true, 6, 5)).status, 400);
    assert.equal((await player.complete(id, true, 2, 600)).status, 400);
    assert.equal((await player.complete(id, true, 2, 4)).status, 200);
  });

  await t.test("starting a new game abandons the old one", async () => {
    const player = await newPlayer();
    const first = await player.start();
    const second = await player.start();
    assert.notEqual(first, second);
    assert.equal((await player.complete(first, true, 2, 4)).status, 409);
    assert.equal((await player.complete(second, true, 2, 4)).status, 200);
    const stats = (await player.get("me.php")).data.stats;
    assert.equal(stats.games_played, 2);
    assert.equal(stats.completed_games, 1);
    assert.equal(stats.score, 512);
  });
});
