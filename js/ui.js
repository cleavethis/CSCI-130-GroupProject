// Draws the game and handles input. The rules live in game.js; the server calls live in api.js.

const KEY_ROWS = [
  ["Q", "W", "E", "R", "T", "Y", "U", "I", "O", "P"],
  ["A", "S", "D", "F", "G", "H", "J", "K", "L"],
  ["ENTER", "Z", "X", "C", "V", "B", "N", "M", "BACKSPACE"],
];

const INVALID_MESSAGES = {
  too_short: "Not enough letters. Enter five letters.",
  invalid_chars: "Guesses can only use the letters A to Z.",
  not_in_list: "Not in the word list.",
};

// A key shows the best state seen for its letter: correct beats present beats absent.
const STATE_RANK = { absent: 1, present: 2, correct: 3 };

// Spoken descriptions, so state is available to screen readers and never relies on color.
const STATE_TEXT = {
  correct: "correct",
  present: "in the word, wrong place",
  absent: "not in the word",
};

const boardElement = document.getElementById("board");
const keyboardElement = document.getElementById("keyboard");
const messageElement = document.getElementById("message");
const announcerElement = document.getElementById("announcer");
const retryButton = document.getElementById("retryButton");
const newGameButton = document.getElementById("newGameButton");
const timerElement = document.getElementById("timer");
const scoreInfoElement = document.getElementById("scoreInfo");
const scoreAvailableElement = document.getElementById("scoreAvailable");
const summaryElement = document.getElementById("summary");
const statsElement = document.getElementById("stats");
const saveStatusElement = document.getElementById("saveStatus");

let words = null; // { answers, allowed } from the server
let game = null; // the Game in progress
let currentGuess = ""; // letters typed in the active row
let ready = false; // false while words are loading or failed to load
let keyButtons = {}; // letter -> on-screen key button
let keyStates = {}; // letter -> best state seen so far
let timerStart = 0; // performance.now() when the board became playable
let timerId = null; // setInterval handle for the on-screen clock
let statsVersion = 0;
let account = null; // { user, stats } for a logged-in player, null for guests
let savedGame = null; // promise of the server game id for the game in progress (resolves null if unsaved)

// Shows the logged-in player's four required statistics; guests see nothing.
function renderStats(stats) {
  if (!stats) {
    statsElement.hidden = true;
    return;
  }
  document.getElementById("statScore").textContent = stats.score;
  document.getElementById("statPlayed").textContent = stats.games_played;
  document.getElementById("statWon").textContent = stats.games_won;
  document.getElementById("statCompleted").textContent = stats.completed_games;
  document.getElementById("statTime").textContent = formatDuration(stats.total_time);
  statsElement.hidden = false;
}

function showMessage(text) {
  messageElement.textContent = text;
}

function buildBoard() {
  for (let i = 0; i < MAX_GUESSES * WORD_LENGTH; i++) {
    const tile = document.createElement("div");
    tile.classList.add("tile");
    tile.setAttribute("role", "img");
    tile.setAttribute("aria-label", "empty");
    boardElement.appendChild(tile);
  }
}

function buildKeyboard() {
  KEY_ROWS.forEach(function (row) {
    const rowElement = document.createElement("div");
    rowElement.classList.add("keyboard-row");
    row.forEach(function (key) {
      const button = document.createElement("button");
      button.type = "button";
      button.textContent = key === "BACKSPACE" ? "\u232B" : key;
      button.classList.add("key");
      if (key.length > 1) {
        button.classList.add("key-wide");
        button.setAttribute("aria-label", key === "BACKSPACE" ? "Backspace" : "Enter");
      }
      if (key.length === 1) {
        keyButtons[key] = button;
      }
      button.addEventListener("click", function (event) {
        handleKey(key);
        // After a mouse click, hand focus back so a later physical Enter submits the guess
        // instead of pressing this key again. Keyboard activation (detail 0) keeps focus.
        if (event.detail > 0) {
          button.blur();
        }
      });
      rowElement.appendChild(button);
    });
    keyboardElement.appendChild(rowElement);
  });
}

function tileAt(row, col) {
  return boardElement.children[row * WORD_LENGTH + col];
}

// Puts a letter (or nothing) in a tile and keeps its spoken label in step.
function setTileLetter(row, col, letter) {
  const tile = tileAt(row, col);
  tile.textContent = letter;
  tile.setAttribute("aria-label", letter === "" ? "empty" : letter);
}

function clearBoard() {
  Array.from(boardElement.children).forEach(function (tile) {
    tile.textContent = "";
    tile.className = "tile";
    tile.setAttribute("aria-label", "empty");
  });
}

function paintRow(row, guess, result) {
  const spoken = [];
  for (let col = 0; col < WORD_LENGTH; col++) {
    const tile = tileAt(row, col);
    tile.classList.add(result[col]);
    tile.setAttribute("aria-label", guess[col] + ", " + STATE_TEXT[result[col]]);
    spoken.push(guess[col] + " " + STATE_TEXT[result[col]]);
  }
  announcerElement.textContent = "Row " + (row + 1) + ": " + spoken.join(", ") + ".";
}

function clearKeyColors() {
  keyStates = {};
  Object.keys(keyButtons).forEach(function (letter) {
    keyButtons[letter].className = "key";
    keyButtons[letter].removeAttribute("aria-label");
  });
  announcerElement.textContent = "";
}

// Updates the on-screen keys after a guess, never downgrading a letter's best state.
function paintKeys(guess, result) {
  for (let i = 0; i < WORD_LENGTH; i++) {
    const letter = guess[i];
    const state = result[i];
    if (!keyStates[letter] || STATE_RANK[state] > STATE_RANK[keyStates[letter]]) {
      keyStates[letter] = state;
      keyButtons[letter].className = "key " + state;
      keyButtons[letter].setAttribute("aria-label", letter + ", " + STATE_TEXT[state]);
    }
  }
}

// The game clock. It starts when a playable board is ready and stops when the game ends.
function elapsedSeconds() {
  return Math.round((performance.now() - timerStart) / 1000);
}

function startTimer() {
  stopTimer();
  timerStart = performance.now();
  timerElement.textContent = formatDuration(0);
  timerId = setInterval(function () {
    timerElement.textContent = formatDuration(elapsedSeconds());
  }, 250);
}

function stopTimer() {
  if (timerId !== null) {
    clearInterval(timerId);
    timerId = null;
  }
}

function showScoreAvailable() {
  scoreAvailableElement.textContent = scoreForAttempt(game.attempts + 1);
}

// Starts a fresh game with a randomly chosen answer. Every answer is equally likely;
// repeats across games are allowed.
function startGame() {
  const target = words.answers[Math.floor(Math.random() * words.answers.length)];
  game = new Game(target, words.allowed);
  currentGuess = "";
  clearBoard();
  clearKeyColors();
  summaryElement.hidden = true;
  scoreInfoElement.hidden = false;
  showScoreAvailable();
  newGameButton.disabled = false;
  showMessage("Guess the five-letter word!");
  startTimer();
  saveStatusElement.textContent = "";
  // Logged-in players get a saved game on the server; guests play locally without saving.
  savedGame = account ? startSavedGame() : null;
  if (savedGame) {
    savedGame.then(refreshStats);
  }
}

// Reloads the player's stats from the server so the panel matches the saved games.
async function refreshStats() {
  const version = ++statsVersion;
  const fresh = await fetchAccount();
  if (fresh && version === statsVersion) {
    account = fresh;
    renderStats(fresh.stats);
  }
}

// Handles one key from either keyboard: "A".."Z", "BACKSPACE" or "ENTER".
function handleKey(key) {
  if (!ready || !game || game.over) {
    return;
  }

  if (key === "BACKSPACE") {
    if (currentGuess.length > 0) {
      currentGuess = currentGuess.slice(0, -1);
      setTileLetter(game.attempts, currentGuess.length, "");
    }
  } else if (key === "ENTER") {
    submitCurrentGuess();
  } else if (currentGuess.length < WORD_LENGTH) {
    setTileLetter(game.attempts, currentGuess.length, key);
    currentGuess += key;
  }
}

function submitCurrentGuess() {
  const row = game.attempts;
  const guess = currentGuess;
  const outcome = game.submit(guess);

  if (outcome.outcome === "invalid") {
    showMessage(INVALID_MESSAGES[outcome.reason]);
    return;
  }

  paintRow(row, guess, outcome.result);
  paintKeys(guess, outcome.result);
  currentGuess = "";

  if (outcome.outcome === "won") {
    showMessage("You got it in " + outcome.attempt + (outcome.attempt === 1 ? " try!" : " tries!"));
    finishGame(true, outcome);
  } else if (outcome.outcome === "lost") {
    showMessage("Out of tries. The word was " + game.reveal() + ".");
    finishGame(false, outcome);
  } else {
    showScoreAvailable();
    showMessage("Guess " + (outcome.attempt + 1) + " of " + MAX_GUESSES + ".");
  }
}

// Stops the clock, shows the summary, and announces the result so later code
// (saving the game for logged-in players) can listen for it.
function finishGame(won, outcome) {
  stopTimer();
  const seconds = elapsedSeconds();
  timerElement.textContent = formatDuration(seconds);
  scoreInfoElement.hidden = true;

  document.getElementById("summaryHeading").textContent = won ? "You won!" : "Game over";
  document.getElementById("summaryWord").textContent = game.reveal();
  document.getElementById("summaryResult").textContent = won
    ? "Solved in " + outcome.attempt + (outcome.attempt === 1 ? " try" : " tries")
    : "Not solved in " + MAX_GUESSES + " tries";
  document.getElementById("summaryPoints").textContent = outcome.score;
  document.getElementById("summaryTime").textContent = formatDuration(seconds);
  summaryElement.hidden = false;

  document.dispatchEvent(new CustomEvent("game:complete", {
    detail: { won: won, attempts: outcome.attempt, score: outcome.score, durationSeconds: seconds },
  }));
  saveFinishedGame(won, outcome.attempt, seconds);
}

// Sends the result of a saved game to the server and refreshes the stats from its answer.
async function saveFinishedGame(won, attempts, seconds) {
  if (!savedGame) {
    return;
  }
  const pending = savedGame;
  savedGame = null; // cleared first so a quick "New game" is not affected by this save
  const gameId = await pending;
  if (gameId === null) {
    saveStatusElement.textContent = "This game could not be saved, so it will not count toward your stats.";
    return;
  }
  try {
    const data = await completeSavedGame(gameId, won, attempts, seconds);
    statsVersion++;
    account.stats = data.stats;
    renderStats(data.stats);
    saveStatusElement.textContent =
      "Game saved. Cumulative score " + data.stats.score + ", games played " + data.stats.games_played + ".";
  } catch (error) {
    saveStatusElement.textContent = error.message;
  }
}

// Physical keyboard.
document.addEventListener("keydown", function (event) {
  if (event.ctrlKey || event.metaKey || event.altKey) {
    return;
  }
  if (/^[a-zA-Z]$/.test(event.key)) {
    handleKey(event.key.toUpperCase());
  } else if (event.key === "Backspace") {
    handleKey("BACKSPACE");
  } else if (event.key === "Enter") {
    // If a button has keyboard focus (for example Retry), Enter should activate that button.
    if (event.target.closest && event.target.closest("button")) {
      return;
    }
    handleKey("ENTER");
  }
});

// Loads the word lists from the server, then starts a game.
// On failure the page shows the error and a Retry button instead of a broken board.
async function loadWords() {
  retryButton.hidden = true;
  showMessage("Loading words...");

  try {
    words = await fetchWords();
    account = await fetchAccount();
    renderStats(account && account.stats);
    ready = true;
    startGame();
  } catch (error) {
    ready = false;
    newGameButton.disabled = true;
    showMessage(error.message);
    retryButton.hidden = false;
  }
}

newGameButton.addEventListener("click", function () {
  if (ready) {
    startGame();
  }
  // Release focus so a later Enter submits a guess instead of starting another game.
  newGameButton.blur();
});

retryButton.addEventListener("click", loadWords);
buildBoard();
buildKeyboard();
loadWords();
