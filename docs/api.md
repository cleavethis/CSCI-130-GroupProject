# API documentation

Base path: `/api` (for example `http://localhost/130/groupProject/api/words.php`). Every endpoint replies with JSON.
Endpoints are plain PHP files, so the URL ends in `.php`.

## Conventions

- **Errors** are always `{"error": "message"}` with a non-2xx status. Registration errors also include a `fields` object
  (`{"username": "...", "password": "..."}`) naming the invalid inputs. Database details are never sent to the browser;
  they go to the server log.
- **Request bodies** for `POST` endpoints must be JSON with `Content-Type: application/json`
  (otherwise `415`; a body that is not a JSON object gives `400`).
- **Wrong HTTP method** gives `405` with an `Allow` header.
- **Authentication** uses a PHP session cookie named `wordle_session` (HttpOnly, SameSite=Lax, Secure over HTTPS).
  Send it back with every request (browsers do this automatically).
- **Guests** can play without an account, but their results are never saved and they cannot call the endpoints marked
  "Player".

## Endpoint summary

| Method | Path | Access | Purpose |
|---|---|---|---|
| GET | `/api/ping.php` | Public | Health check |
| GET | `/api/words.php` | Public | Word dataset (answers and allowed guesses) |
| POST | `/api/auth/register.php` | Public | Create an account and log in |
| POST | `/api/auth/login.php` | Public | Log in |
| POST | `/api/auth/logout.php` | Player | Log out |
| GET | `/api/me.php` | Player | Current user and cumulative statistics |
| POST | `/api/games/start.php` | Player | Open a saved game |
| POST | `/api/games/complete.php` | Player (owner) | Record a finished game exactly once |
| GET | `/api/leaderboard.php` | Public | One row per player with the leaderboard measures |

## Details

### GET /api/ping.php
Confirms Apache is running PHP.
- **200** `{"ok": true, "php": "8.2.12"}`

### GET /api/words.php
The five-letter word dataset, read from the `words` table, uppercased and validated (exactly A-Z, no duplicates).
- **200** `{"answers": ["CRANE", ...], "allowed": ["AAHED", ...]}`. `answers` are the words a target may be chosen from;
  `allowed` is every valid guess and includes all the answers.
- **405** wrong method · **500** the list is unavailable, empty or has no answers

### POST /api/auth/register.php
Creates an account (the password is stored only as a `password_hash()` hash) and logs the new user in.
- **Request** `{"username": "alice_1", "password": "at least 8 chars"}`. Username: 3-20 letters, numbers or underscores.
  Password: 8-72 characters.
- **201** `{"user": {"user_id": 7, "username": "alice_1"}}`
- **400** invalid input (with `fields`) · **409** username already taken (with `fields`) · **415** · **405** · **500**

### POST /api/auth/login.php
- **Request** `{"username": "alice_1", "password": "..."}`
- **200** `{"user": {"user_id": 7, "username": "alice_1"}}`. A new session id is issued on every login.
- **400** missing username or password · **401** `Incorrect username or password.` (one message for an unknown user
  and a wrong password) · **415** · **405** · **500**

### POST /api/auth/logout.php
Ends the session and clears the cookie.
- **Request** no fields needed (send `{}` as JSON)
- **200** `{"ok": true}` · **401** not logged in · **405**

### GET /api/me.php
- **200**
  ```json
  {
    "user": {"user_id": 7, "username": "alice_1"},
    "stats": {"score": 1536, "games_played": 4, "completed_games": 2, "games_won": 2, "total_time": 5}
  }
  ```
  Statistics are calculated from the `games` table on every request, so they can never disagree with game history.
  `games_played` counts every game started; `score`, `completed_games`, `games_won` and `total_time` count only
  finished games (a win or the sixth wrong guess). Abandoned and in-progress games add no score and no time.
- **401** not logged in · **405** · **500**

### POST /api/games/start.php
Opens a new `in_progress` game for the logged-in player. Any older unfinished game of that player is marked `abandoned`.
- **Request** `{}`
- **201** `{"game_id": 42}`
- **401** · **415** · **405** · **500**

### POST /api/games/complete.php
Records the result of a game. The server computes the score itself (`1024 >> (attempts - 1)` for a win, `0` for a loss)
and ignores any score the client sends.
- **Request** `{"game_id": 42, "won": true, "attempts": 3, "duration_seconds": 95}`
  - `attempts` is 1-6, and must be 6 for a loss
  - `duration_seconds` must be at least `attempts`, at most `MAX_DURATION` (`api/config.php`, default 3600), and not
    longer than the time since the game was started (plus a 10-second allowance)
- **200**
  ```json
  {
    "game": {"game_id": 42, "won": true, "attempts": 3, "score": 256},
    "stats": {"score": 1792, "games_played": 5, "completed_games": 3, "games_won": 3, "total_time": 100}
  }
  ```
- **400** invalid values, attempts or duration · **401** not logged in · **404** no such game for this player (including
  another player's game) · **409** the game was already finished (a game completes only once, even for simultaneous
  requests) · **415** · **405** · **500**

### GET /api/leaderboard.php
One row per registered player, including players who have not finished a game (all zeros). Public.
- **200**
  ```json
  [
    {"username": "alice_1", "score": 1536, "gamesPlayed": 4, "totalTime": 5, "completedGames": 2}
  ]
  ```
  `totalTime` is whole seconds; the page shows it as `HH:MM:SS`. Rows come back in the default order: score high to low,
  then completed games high to low, then total time low to high, then username. The page re-sorts the loaded rows in the
  browser for any column in either direction, using the same tie-breakers.
- **500** `{"error": "Unable to retrieve leaderboard."}` when the database cannot be read

## Statistic definitions (used by the database, API and pages)

| Statistic | Definition |
|---|---|
| Cumulative score | Sum of points from completed games; losses add 0 |
| Games played | Games started, including an unfinished one |
| Completed games | Games that ended in a win or a sixth wrong guess |
| Games won | Completed games in which the word was found |
| Total time played | Sum of elapsed seconds of completed games only |

Scoring by trial of the win: 1 = 1024, 2 = 512, 3 = 256, 4 = 128, 5 = 64, 6 = 32; not solved = 0.
