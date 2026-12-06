# Wordle Web App

A group project for CSCI 130 (Fall 2026): our own version of Wordle with accounts, saved games, per-player statistics and a sortable leaderboard.

- **Client:** HTML, CSS and JavaScript Wordle interface and game logic
- **Server:** PHP API for the word dataset, authentication, statistics and the leaderboard
- **Database:** MySQL/MariaDB with users, game sessions and persistent player statistics
- **Pages:** Home, Rules, Creator, Play, Login/Register and Leaderboard
- **Core rule:** six guesses for each five-letter target word

## Documentation

- [API documentation](docs/api.md): every endpoint with method, access, request, response and status codes
- [Database design](docs/database.md): ER diagram, tables, how statistics are calculated, duplicate protection (the SQL is in [`db/schema.sql`](db/schema.sql))
- [Word dataset sources, licenses and cleaning rules](db/data/README.md)

## Credits and references

- The first playable version (v0.25: board, keyboard and letter feedback) was built following the tutorial
  [Build a Wordle Clone using HTML, CSS, & Javascript!](https://www.youtube.com/watch?v=j7OhcuZQ-q8).
- The game logic was then rewritten by the team: `js/game.js` (pure logic: three-pass letter evaluation, scoring,
  validation, game state) and `js/ui.js` (page behavior), with unit tests. The server, database, accounts, saved games,
  statistics and leaderboard are our own work.
- Word lists: ENABLE and `popular.txt` (see the dataset README above for the citation).

## Setup (XAMPP / LAMP)

Prerequisites: XAMPP (Apache, PHP 8+, MariaDB/MySQL).

1. Start the servers: `sudo /opt/lampp/lampp start`
2. Serve the project by linking it into htdocs (adjust the path to your clone):
   `sudo ln -s /path/to/CSCI-130-GroupProject /opt/lampp/htdocs/130/groupProject`
3. Copy `api/config.example.php` to `api/config.php` and fill in the settings (`api/config.php` is gitignored, so real credentials are never committed). The file holds PHP constants, not environment variables:
   - `DB_HOST`, `DB_NAME`, `DB_USER`, `DB_PASS`: where the database is and the account the API uses (the defaults match the account that `db/schema.sql` creates)
   - `MAX_DURATION`: the longest game length in seconds that the server accepts when a game is completed (default 3600)
4. Open http://localhost/130/groupProject/ and check http://localhost/130/groupProject/api/ping.php returns `{"ok":true,...}`.

## Database setup

1. Create the database, tables and the `wordle_app` account (XAMPP's MySQL root has no password):
   `/opt/lampp/bin/mysql -u root < db/schema.sql`
2. Load the word lists into the `words` table:
   `/opt/lampp/bin/php db/seed_words.php`
3. Make sure `api/config.php` (copied from `api/config.example.php`) matches the account in `db/schema.sql`.
4. Check http://localhost/130/groupProject/api/words.php returns JSON with `answers` and `allowed` lists.

Word list sources, licenses and cleaning rules are in `db/data/README.md`.

Optional: add demo players and games so the leaderboard has data (`--clear` removes them again):
`/opt/lampp/bin/php db/seed_demo_players.php`

## Running the tests

Game logic tests (scoring, letter evaluation, input validation, game states) use Node's built-in runner, so nothing needs installing:

`node --test tests/game.test.js`

Run it from the project root. (Plain `node --test` runs every test file, including the API ones below, which need the server.)

API tests (accounts, saved games, scoring, abuse cases) need Apache and MySQL running with the database set up:

`node --test tests/api.test.js`

Leaderboard tests (sorting by every column in both directions, numeric time sorting, tie-breaking, and the API totals) are in `tests/leaderboard.test.js`. The sorting tests need nothing; the API part needs Apache and MySQL and takes about 8 seconds:

`node --test tests/leaderboard.test.js`

The browser checks (keyboard and on-screen input, simulated server failures, keyboard sorting of the leaderboard, layout at phone and desktop widths) were run once and their screenshots are in `tests/screenshots/`. The test plan, the results and the known gaps are in [`tests/test-plan.md`](tests/test-plan.md). API documentation is in [`docs/api.md`](docs/api.md).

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

### Pending QA Tests

The following tests require registered player accounts and saved game results:

- Verify that player information displays correctly.
- Verify player scores and game statistics.
- Verify total completion time.
- Verify sorting using actual player records.
