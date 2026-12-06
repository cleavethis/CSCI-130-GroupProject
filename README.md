# Wordle Web App

A group project for CSCI 130 (Fall 2026): our own version of Wordle with accounts, saved games, per-player statistics and a sortable leaderboard. Built with HTML, CSS and JavaScript on the client, a PHP API on the server and a MySQL/MariaDB database.

## Quick start (about 5 minutes)

**You need:**
- **PHP 8.0 or newer** with the `pdo_mysql` extension
- **MySQL or MariaDB** (MariaDB 10.2+ / MySQL 8.0.16+), running, with an admin account (`root`)
- **Node.js 18 or newer** only if you want to run the tests

[XAMPP](https://www.apachefriends.org/) provides PHP and MariaDB together, and is what we developed on (PHP 8.2, MariaDB 10.4).
With XAMPP, start MySQL from its control panel (Linux: `sudo /opt/lampp/lampp start`), and use its `php` and `mysql`
programs in place of the plain `php` and `mysql` below (Linux: `/opt/lampp/bin/`, Windows: `C:\xampp\php\` and
`C:\xampp\mysql\bin\`).

Run these from the project folder (the one that contains `index.html`):

**1. Create the database, tables and the app's database account**

```
mysql -u root -e "source db/schema.sql"
```

(If your `root` has a password, add `-p`. `source` is used instead of `<` so it also works in PowerShell.)

**2. Load the word lists into the database** (8,636 allowed guesses, 2,327 possible answers)

```
php db/seed_words.php
```

(If `root` has a password, set `SEED_DB_PASS` first, for example `SEED_DB_PASS=secret php db/seed_words.php`. `SEED_DB_USER` and `SEED_DB_HOST` can be set the same way.)

**3. Create the settings file**

```
cp api/config.example.php api/config.php
```

(Windows: `copy api\config.example.php api\config.php`.) **No edits are needed**: the defaults match the account that step 1
created (user `wordle_app`, password `wordle130`, database `wordle`). `api/config.php` is gitignored because it holds
credentials. That password is for local development only.

**4. Start the site** (PHP's built-in server, so no Apache setup is needed)

```
php -S localhost:8000
```

Then open **http://localhost:8000/**. Leave that terminal open while you use the site.

Using XAMPP's Apache instead? Copy or link the project folder into `htdocs` and open `http://localhost/<folder-name>/`. All
links inside the site are relative, so any folder name works.

**5. Check it works**

- http://localhost:8000/api/ping.php shows `{"ok":true,...}` (PHP is running)
- http://localhost:8000/api/words.php shows a long list of words (the database is connected and seeded)
- Open **Login**, create an account, then **Play**, finish a game and look at **Leaderboard**

Optional: add demo players and games so the leaderboard has data (`--clear` removes them again): `php db/seed_demo_players.php`

### If something goes wrong

| What you see | Cause and fix |
|---|---|
| `could not find driver` in the PHP log, or the words/leaderboard calls return a 500 error | PHP is missing the `pdo_mysql` extension. Enable it in `php.ini` (`extension=pdo_mysql`), or use XAMPP's PHP |
| The play page says "The word list is unavailable" | The word lists were not loaded (repeat step 2), the database is not running, or `api/config.php` is missing (step 3) |
| `Access denied for user 'wordle_app'` | Repeat step 1 (it recreates the account) and check that the values in `api/config.php` are the defaults above |
| `Access denied for user 'root'` in step 1 or 2 | Your `root` has a password: add `-p` in step 1 and set `SEED_DB_PASS` in step 2 |
| `mysql` or `php` is "not found" | Use the full path to XAMPP's copy (see above) or add its folder to your PATH |
| PHP cannot connect through `localhost` (for example system PHP with XAMPP's MySQL) | Set `DB_HOST` to `'127.0.0.1'` in `api/config.php`, or run XAMPP's own `php` |
| Port 8000 is in use | Use another port, for example `php -S localhost:8080` |

The server's real error messages go to PHP's error log, never to the browser (the browser only gets a short generic message).

## Documentation

- [API documentation](docs/api.md): every endpoint with method, access, request, response and status codes
- [Database design](docs/database.md): ER diagram, tables, how statistics are calculated, duplicate protection (the SQL is in [`db/schema.sql`](db/schema.sql))
- [Word dataset sources, licenses and cleaning rules](db/data/README.md)
- [Test plan, results and known gaps](tests/test-plan.md)

## Configuration and environment variables

**`api/config.php`** (copied from `api/config.example.php`, gitignored) holds PHP constants for the web API:

| Setting | Default | Meaning |
|---|---|---|
| `DB_HOST` | `localhost` | Where the database server is |
| `DB_NAME` | `wordle` | Database name (created by `db/schema.sql`) |
| `DB_USER` | `wordle_app` | The API's database account (least privilege: it cannot delete rows or change tables) |
| `DB_PASS` | `wordle130` | That account's password (local development only; change it for any real deployment, in both `db/schema.sql` and `api/config.php`) |
| `MAX_DURATION` | `3600` | Longest game length in seconds the server accepts when a game is completed |

**Environment variables** (all optional) used by the command-line scripts and tests:

| Variable | Used by | Default | Meaning |
|---|---|---|---|
| `SEED_DB_HOST` | `db/seed_words.php`, `db/seed_demo_players.php` | `localhost` | Database host for seeding |
| `SEED_DB_USER` | same | `root` | Admin account used to seed (the API account can only read the word list) |
| `SEED_DB_PASS` | same | empty | That account's password |
| `API_BASE` | `tests/api.test.js`, `tests/leaderboard.test.js` | `http://localhost/130/groupProject/api` | Address of the running API, for example `http://localhost:8000/api` |

## Project layout

```
index.html, rules.html, contact.html, play.html, login.html, leaderboard.html   the six pages
styles.css, theme.js        shared styling and the light/dark toggle
js/game.js                  game rules: letter evaluation, scoring, validation (no DOM, unit tested)
js/ui.js, js/api.js         the play page: drawing and input, and the calls to the server
js/auth.js                  login, registration and the logged-in navigation
js/leaderboard.js           leaderboard page; js/leaderboard-logic.js is its sorting and time formatting (unit tested)
api/                        PHP endpoints (see docs/api.md); session.php and db.php are shared helpers
db/schema.sql               creates the database, tables and the app account
db/seed_words.php           loads the word dataset (db/data/); seed_demo_players.php adds sample players
docs/                       API documentation and database design
tests/                      automated tests, test plan and screenshots
```

## Word dataset and citation

Two plain-text lists of uppercase five-letter words, loaded into the `words` table by `db/seed_words.php`:

- `db/data/allowed.txt` (8,636 words): every word accepted as a guess. The five-letter entries of the **ENABLE** word list
  (`enable1.txt`), a public-domain Scrabble-style dictionary. Mirror used: https://github.com/dolph/dictionary
- `db/data/answers.txt` (2,327 words): the words a target can be chosen from. The five-letter ENABLE words that also appear
  in `popular.txt` from the same repository (Wiktionary's TV and movie-script frequency lists, licensed CC BY-SA),
  with plurals ending in `s` and six offensive words removed.

The full cleaning rules are in [`db/data/README.md`](db/data/README.md).

## Demo walkthrough

A five-minute path through everything the project does (start the site as in Quick start first):

1. **Registration and login.** Open **Login**, create an account (3-20 letters, numbers or underscores; password 8-72
   characters), then log out and log back in. Wrong passwords and duplicate usernames show a message.
2. **Gameplay.** Open **Play**. Type with the keyboard or click the on-screen keys; guesses must be real five-letter words.
   Tiles show correct, misplaced or absent letters with colors *and* marks, and the keys remember the best state of each letter.
3. **Score calculation.** The points available halve with each guess: 1st guess 1024, 2nd 512, 3rd 256, 4th 128, 5th 64,
   6th 32. A game not solved in six guesses earns 0. The end-of-game summary shows the word, result, points and time.
4. **Persistence.** While logged in, the stats panel shows cumulative score, games played, games won and total time. Reload
   the page, or log out and back in: the numbers are unchanged, because they are calculated from the saved games.
5. **Leaderboard sorting.** Open **Leaderboard**. Click a column header (or Tab to it and press Enter) to sort, and click
   again to reverse. The active column and direction are shown with an arrow. Ties are broken by score, completed games,
   total time, then username. For a fuller table first run `php db/seed_demo_players.php` (demo players, password
   `password123`; `--clear` removes them).

## Credits and references

- The first playable version (v0.25: board, keyboard and letter feedback) was built following the tutorial
  [Build a Wordle Clone using HTML, CSS, & Javascript!](https://www.youtube.com/watch?v=j7OhcuZQ-q8).
- The game logic was then rewritten by the team: `js/game.js` (pure logic: three-pass letter evaluation, scoring,
  validation, game state) and `js/ui.js` (page behavior), with unit tests. The server, database, accounts, saved games,
  statistics and leaderboard are our own work.
- Word lists: ENABLE and `popular.txt` (see the dataset README above for the citation).

## Running the tests

Run from the project folder. Node's built-in test runner is used, so nothing needs installing.

**Game logic (no server needed):**

```
node --test tests/game.test.js
```

**API tests** (accounts, saved games, scoring, abuse cases, leaderboard totals) need the site running as in Quick start
step 4, and must be told its address:

```
API_BASE=http://localhost:8000/api node --test tests/api.test.js tests/leaderboard.test.js
```

(Windows PowerShell: `$env:API_BASE="http://localhost:8000/api"; node --test tests/api.test.js tests/leaderboard.test.js`.
If you serve the project from XAMPP's `htdocs` instead, use that address, for example
`http://localhost/<folder-name>/api`.) These tests create throwaway players in the database and take about 15 seconds,
because the server rejects impossible game durations.

Expected result: **62 tests pass** (14 game logic, 16 API, 32 leaderboard).

The browser checks (keyboard and on-screen input, simulated server failures, keyboard sorting of the leaderboard, layout at phone and desktop widths) were run once and their screenshots are in `tests/screenshots/`. The test plan, the results and the known gaps are in [`tests/test-plan.md`](tests/test-plan.md).

## Version history

10/22/2026 | v.0.1 | 5:00 PM
- This version/update is more QOL (quality of life)
- Added a pointer hover color in the index.html file before clicking any of the 4 buttons: play, rules, contact, leaderboard
- Added a leaderboard.html file, needed one for project
- Added a toggle light and dark mode in every html file on top right (in case the darkness is too much for some users)
- Tweaked and added some classes and new parts in the CSS file to be more flexiable when using the class universally between files
- Made every html file have the same background-color and h1 style (before it was white)
- Added a few emojis to bring our wordle to life or just to stand out a bit

10/30/2026 | v0.1 | 12:00 AM
- Added rules in the rules section and some flare in there as well
- Previously added a few contact informations with photos of both team memebrs
- Added more in the css file that connects to the rules file
- play.html connects to main page, play, and rules (might need to tweak a bit to connect to leaderboard or contact list)


11/28/2026 | v0.25 | 3:00 PM
- Five-letter game board with six rows.
- Dynamically generated game board using JavaScript.
- Dynamically generated on-screen keyboard.
- Physical keyboard input support.
- On-screen keyboard input support.
- Letter entry and Backspace functionality.
- Enter key to submit guesses.
- Light and dark mode toggle.
- Separate JavaScript dictionary file (`words.js`; since replaced by the server word API, `GET /api/words.php`).
- Five-letter word validation.
- Random selection of a hidden target word.
- Correct-answer detection.
- Green, yellow, and gray letter feedback.
- Repeated-letter evaluation using letter counts.

12/5/2026 
- Leaderboard section completed 
- Connected with the MySQL databased 
- displays: player name, score, games played, total time, completed games
- can sort through leaderboards by clicking the heading of each one
- Done QA and is running fine troubleshoot some things and seems right
- Below is the QA testing results:
## QA Testing

The leaderboard was tested to verify that its features work correctly, the interface is usable, and errors are handled appropriately.

| Test | Expected Result | Status |
|---|---|---|
| Empty Leaderboard | Displays a message when no players exist. | Passed |
| API Response | Returns valid JSON data. | Passed |
| Sorting Controls | All five column headings respond to clicks and sort the leaderboard. | Passed |
| Mobile Layout | The leaderboard table remains usable on smaller screens. | Passed |
| Keyboard Accessibility | Sorting buttons can be navigated to and activated using the keyboard. | Passed |
| API Error Handling | Displays an error message when the API is unavailable. | Passed |

### Later QA

The checks that needed registered players and saved games (player information, scores and statistics, total time, and
sorting with real player records) were completed afterwards and are recorded in [`tests/test-plan.md`](tests/test-plan.md),
with the automated tests in `tests/leaderboard.test.js`.
