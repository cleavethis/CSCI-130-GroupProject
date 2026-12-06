# Test plan and results

Covers the minimum cases of the project specification (section 14). Everything below was run on 2026-12-06 against
the local XAMPP stack (Apache, PHP, MariaDB) unless it says otherwise.

## How to run

| Suite | Command | Needs | Tests |
|---|---|---|---|
| Game logic (unit) | `node --test tests/game.test.js` | Node only | 14 |
| API (accounts, saved games, scoring, abuse) | `node --test tests/api.test.js` | Apache + MySQL | 16 |
| Leaderboard (sorting unit tests + API totals) | `node --test tests/leaderboard.test.js` | Sorting: Node only; API part: Apache + MySQL (about 8 s) | 32 |
| Browser (real page in headless Chrome) | Run once with a throwaway script that is not kept in the repo | n/a | 93 checks |

Result of the last run: **14 / 14, 16 / 16 and 32 / 32 passed** in the three suites you can re-run. The 93 browser checks
also passed when they were run; they were not kept as a re-runnable suite, so the evidence for them is the screenshots
in `tests/screenshots/` and the notes in this file. Failures were simulated by blocking or replacing the server's
replies in the browser.

The API tests and the one-off browser run created throwaway players (names starting `t`, `lb` and `e2e`) in the development database.
Remove them before a demo.

## Matrix (specification section 14)

| Area | Case | How it was tested | Result |
|---|---|---|---|
| **Scoring** | Win on trial 1 to 6 (1024, 512, 256, 128, 64, 32) | `game.test.js` (all six), `api.test.js` (all six, client-sent score ignored) | Pass |
| | Loss after trial 6 earns 0 | `game.test.js`, `api.test.js`, browser (`game-lost.png`, points earned shows 0) | Pass |
| | Cumulative total | `api.test.js`: win in 2, win in 6, loss gives 544 points, 3 played, 3 completed, 2 won; browser: score 1024 after a win | Pass |
| **Letter evaluation** | All correct, all absent, misplaced letters, repeated letters in the guess, repeated letters in the target | `game.test.js` (five cases, three-pass letter-count rule) | Pass |
| **Input** | Too short | `game.test.js`; browser with the physical keyboard and the on-screen keyboard: message shown, no try used | Pass |
| | Too long | Browser, both keyboards: a sixth letter is ignored (row stays at five letters) | Pass |
| | Non-letters | `game.test.js`; browser: digits, symbols and space are ignored by the physical keyboard, and the on-screen keyboard only has letters | Pass |
| | Word absent from the list | `game.test.js`; browser, both keyboards: "Not in the word list.", no try used (`input-not-in-list.png`) | Pass |
| | Keyboard and on-screen keyboard | Browser: the same sequence (too short, too long, backspace, not in list, winning word, input locked after the end) run with real key events and with on-screen key clicks | Pass |
| **Authentication** | Valid registration and login | `api.test.js`; browser: registration from the page | Pass |
| | Duplicate username | `api.test.js` (409) | Pass |
| | Incorrect password | `api.test.js` (401, generic message) | Pass |
| | Logout | `api.test.js` | Pass |
| | Protected route without login | `api.test.js`: `/api/me` and the game endpoints give 401 | Pass |
| **Persistence** | Statistics remain after refresh | Browser: score, wins, completed games and time identical after a page reload (`stats-after-reload.png`) | Pass |
| | Statistics remain after a new login | `api.test.js`: same stats after logging out and in again from a separate client | Pass |
| | Completion cannot be recorded twice | `api.test.js`: second completion gives 409; 8 simultaneous completions credit one game; another player's game gives 404 | Pass |
| **Leaderboard** | Every required sort field in both directions | `leaderboard.test.js` (five columns, both directions); browser: each header sorted with the keyboard (Enter, then Space to reverse), rows checked in order, `aria-sort` and arrow checked (`leaderboard-sorted-by-keyboard.png`) | Pass |
| | Numeric time sorting | `leaderboard.test.js`: 9 s, 95 s and 3700 s order correctly; numbers 9, 10, 100 sort numerically; browser: total time column checked as seconds | Pass |
| | Deterministic tie behavior | `leaderboard.test.js`: ties fall back to score, completed games, time, username; the result does not depend on the input order | Pass |
| | Correct aggregates | `leaderboard.test.js` API part: a known scenario (1536 points, 4 games started, 2 completed, 5 s), a loss counts as completed with 0 points, abandoned and in-progress games add no score or time, a player who never played shows zeros | Pass |
| | Empty and failed states | Browser: empty list message, unreachable API, server error and malformed response all show a message and no rows (`leaderboard-empty.png`, `resilience-leaderboard-error.png`); a username containing HTML is shown as text | Pass |
| **Resilience** | Server unavailable (word list) | Browser, request blocked: "Could not reach the server" and a Retry button; the game cannot start (`resilience-words-server-down.png`) | Pass |
| | Word dataset unavailable | Browser, server answers 500: clear message and Retry | Pass |
| | Malformed response | Browser: not JSON, wrong shape, empty lists and lists with only invalid words are all refused with a message and Retry (`resilience-words-malformed.png`); Retry recovers once the server is back | Pass |
| | Server unavailable while saving | Browser: start request blocked, the game is still playable and the player is told it was not saved; completion answered with 500, the player is told it could not be saved (`resilience-save-failed.png`) | Pass |
| | Leaderboard unavailable | Browser: see Leaderboard above | Pass |
| | Database error handled safely | Run 2026-12-06: with the database connection broken (wrong password for the app account, `api/config.php` restored afterwards and checked byte-for-byte), every database endpoint answered **500 with a short generic JSON error** and no SQL text, file path, password or stack trace: words, leaderboard, register, login, `/api/me` (with a valid session), game start and game complete. `ping.php`, which does not use the database, stayed 200. The real error (`SQLSTATE[HY000] [1045] Access denied`) appears only in the server's PHP error log, not in the response. In the browser the play page shows "The word list is unavailable right now" with a Retry button, and the leaderboard shows "Could not load leaderboard data." (`resilience-database-error-play.png`, `resilience-database-error-leaderboard.png`). Both endpoints worked again as soon as the config was restored. | Pass |

## Other requirements checked

| Requirement | Evidence | Result |
|---|---|---|
| Passwords stored hashed | `api/auth/register.php` uses `password_hash`; `api.test.js` registration and login | Pass |
| Invalid or abusive input rejected | `api.test.js`: bad values 400, duration plausibility 400, wrong method 405, non-JSON 415, unknown game 404 | Pass |
| Target word not in the visible page before the game ends | Browser: the page text does not contain the answer during a game | Pass |
| Only letters are accepted and the end state locks input | Browser, both keyboards | Pass |
| No horizontal scrolling at 360 px and 1280 px, light and dark theme, on all six pages | Browser (24 checks; screenshots of the play and leaderboard pages in `tests/screenshots/`) | Pass |
| Text color contrast (WCAG AA: 4.5:1, or 3:1 for large text) in both themes | A one-off script in headless Chrome measured the rendered text color against its real background for every visible piece of text (3,092 elements) on all six pages, in the dark and light theme, including the login error state, tiles and keys in the correct, present and absent states, and the end-of-game summary. First run: 2 failures (the Rules page scoring table headers in the light theme were black on dark green, 3.56:1). Fixed in `styles.css` (white text, 5.9:1). Re-run: 0 failures; the lowest ratio is 3.95:1 on a large heading (needs 3:1). Letter state colors with white text: correct 5.13:1, present 4.92:1, absent 6.97:1. The focus ring is 3.4:1 against black and 6.2:1 against white. | Pass |
| Sorting headers reachable and usable with the keyboard, with visible focus | Browser: Tab reaches each header, `:focus-visible` is true, Enter and Space sort | Pass |
| No uncaught JavaScript errors | Browser run | Pass |

## Known gaps

- **Database failure** was tested by breaking the login for the database account, not by stopping the MySQL server or
  breaking the schema. A stopped server also fails at connection time and takes the same code path, but that exact
  case was not run. `api/leaderboard.php` does not write its error to the server log (the other endpoints do).
- **Color contrast** was measured for text only, by a one-off script that is not kept in the repo. Hover colors, disabled
  buttons (exempt from the rule), placeholder text and the 1 px tile and table borders were not measured.
- **Screen reader** behavior (live regions, labels) is set up in the markup but was not tried with a screen reader.
- The browser checks used Chrome only, and are not repeatable from the repo.
