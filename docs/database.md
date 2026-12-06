# Database design

MySQL/MariaDB database `wordle`, created by [`db/schema.sql`](../db/schema.sql) (safe to re-run). The word lists are
loaded by `db/seed_words.php`. The API reaches the database only through PDO prepared statements, using a
least-privilege account (`wordle_app`).

## Entity-relationship diagram

```mermaid
erDiagram
    users ||--o{ games : "plays"
    users {
        int user_id PK
        varchar username UK "3-20 chars"
        varchar password_hash "password_hash() output"
        timestamp created_at
    }
    games {
        int game_id PK
        int user_id FK
        datetime started_at
        datetime completed_at "null until finished"
        enum status "in_progress, won, lost, abandoned"
        tinyint attempts_used "null, or 1 to 6"
        int score "0 until won"
        int duration_seconds "null until finished"
    }
    words {
        char5 word PK "A-Z only"
        tinyint is_answer "1 = can be a target"
    }
```

The same diagram without Mermaid:

```
users 1 ───────< games            words (stands alone: the word dataset)
 user_id PK        game_id PK      word PK
 username UNIQUE   user_id FK -> users.user_id (ON DELETE CASCADE)
 password_hash     started_at, completed_at
 created_at        status, attempts_used, score, duration_seconds
```

One user has many games; each game belongs to exactly one user. `words` has no relationship to the other tables:
targets are chosen in the browser, and the server never stores which word a game used.

## Tables

### `users`
| Column | Type | Notes |
|---|---|---|
| `user_id` | INT UNSIGNED, auto increment | Primary key |
| `username` | VARCHAR(20), NOT NULL | Unique (`uq_users_username`), so duplicates are refused by the database as well as by the API |
| `password_hash` | VARCHAR(255), NOT NULL | Only `password_hash()` output is stored, never the password |
| `created_at` | TIMESTAMP | Defaults to the current time |

### `games`
One row per game started by a logged-in player. Guests are not stored.

| Column | Type | Notes |
|---|---|---|
| `game_id` | INT UNSIGNED, auto increment | Primary key |
| `user_id` | INT UNSIGNED, NOT NULL | Foreign key to `users`; deleting a user deletes their games |
| `started_at` | DATETIME | Set when the game is opened; the server uses it to reject impossible durations |
| `completed_at` | DATETIME, NULL | Set when the result is recorded |
| `status` | ENUM | `in_progress` (default), `won`, `lost` or `abandoned` |
| `attempts_used` | TINYINT UNSIGNED, NULL | Checked to be NULL or 1 to 6 (`chk_games_attempts`) |
| `score` | INT UNSIGNED, default 0 | Computed by the server: 1024, 512, 256, 128, 64 or 32 for a win, 0 otherwise |
| `duration_seconds` | INT UNSIGNED, NULL | Elapsed seconds, recorded at completion |

Index `idx_games_user_status (user_id, status)` speeds up the per-player statistics and the "abandon older games" update.

### `words`
| Column | Type | Notes |
|---|---|---|
| `word` | CHAR(5), ASCII, binary collation | Primary key; a check constraint requires exactly five letters A-Z |
| `is_answer` | TINYINT(1), default 0 | 1 means the word may be chosen as a target; every row is a valid guess |

Sources and cleaning rules for the lists are in [`db/data/README.md`](../db/data/README.md).

## How statistics are stored

No totals are stored. Cumulative score, games played, completed games, games won and total time are calculated from the
`games` rows each time they are needed (`api/stats.php` for a player, `api/leaderboard.php` for everyone). This means the
statistics can never disagree with the game history, and there is no counter to keep in step.

| Statistic | Calculated as |
|---|---|
| Games played | all of the player's games (including an unfinished one) |
| Completed games | games with status `won` or `lost` |
| Games won | games with status `won` |
| Cumulative score | sum of `score` over completed games (losses add 0) |
| Total time played | sum of `duration_seconds` over completed games only |

`abandoned` and `in_progress` games add no score and no time and are not completed.

## Integrity and duplicate protection

- A game can be completed only once. The update is `... WHERE status = 'in_progress'` inside a transaction that first
  locks the game row (`SELECT ... FOR UPDATE`), so two simultaneous completions credit one game and the other gets 409.
- A game is looked up with both its id and the logged-in user's id, so a player cannot complete another player's game
  (they get 404).
- Starting a game locks the player's user row, marks any earlier `in_progress` game `abandoned`, then inserts the new
  one, so a player never has more than one live game even with simultaneous requests.
- Usernames are unique, attempts are limited to 1 to 6, and words must match `^[A-Z]{5}$`, all enforced by the database.

## Database account

`db/schema.sql` also creates `wordle_app@localhost` with only the privileges the API needs:

| Table | Privileges |
|---|---|
| `words` | SELECT |
| `users` | SELECT, INSERT, UPDATE |
| `games` | SELECT, INSERT, UPDATE |

It cannot delete rows or change the structure. The password in the script is for local development only and must be
changed for any real deployment; `api/config.php` (gitignored) holds the matching value.
