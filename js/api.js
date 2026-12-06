// Client for the server API. Keeps all fetch() calls and response checking in one place.

const WORDS_URL = "api/words.php";
const WORD_PATTERN = /^[A-Z]{5}$/;

// Normalizes a list from the server: uppercase, exactly five letters A-Z, no duplicates.
function cleanWordList(list) {
  const seen = new Set();
  const result = [];
  list.forEach(function (item) {
    if (typeof item !== "string") {
      return;
    }
    const word = item.trim().toUpperCase();
    if (WORD_PATTERN.test(word) && !seen.has(word)) {
      seen.add(word);
      result.push(word);
    }
  });
  return result;
}

// Loads the word dataset from the server.
// Resolves to { answers: [...], allowed: Set }. Rejects with an Error whose message is safe to show to the player.
async function fetchWords() {
  let response;
  try {
    response = await fetch(WORDS_URL, { headers: { Accept: "application/json" } });
  } catch (error) {
    throw new Error("Could not reach the server. Check your connection and try again.");
  }

  if (!response.ok) {
    throw new Error("The word list is unavailable right now. Please try again in a moment.");
  }

  let data;
  try {
    data = await response.json();
  } catch (error) {
    throw new Error("The server sent a word list we could not read. Please try again.");
  }

  if (!data || !Array.isArray(data.answers) || !Array.isArray(data.allowed)) {
    throw new Error("The server sent a word list in an unexpected format.");
  }

  const answers = cleanWordList(data.answers);
  const allowed = new Set(cleanWordList(data.allowed));
  // Every answer must also be a valid guess.
  answers.forEach(function (word) {
    allowed.add(word);
  });

  if (answers.length === 0) {
    throw new Error("The server's word list is empty, so a game cannot start.");
  }

  return { answers: answers, allowed: allowed };
}

// ----- Saved games (logged-in players only) -----

const GAME_URLS = {
  start: "api/games/start.php",
  complete: "api/games/complete.php",
};

// Asks the server to open a saved game. Resolves to the game id, or null for guests and on failure
// (the game is then played locally and not saved).
async function startSavedGame() {
  try {
    const result = await authRequest(GAME_URLS.start, "POST", {});
    return result.status === 201 && result.data ? result.data.game_id : null;
  } catch (error) {
    return null;
  }
}

// Sends the finished game. The server recomputes the score; only the facts of the game are sent.
// Resolves to { stats } on success; rejects with a message safe to show the player.
async function completeSavedGame(gameId, won, attempts, durationSeconds) {
  const result = await authRequest(GAME_URLS.complete, "POST", {
    game_id: gameId,
    won: won,
    attempts: attempts,
    duration_seconds: durationSeconds,
  });
  if (result.status === 200 && result.data && result.data.stats) {
    return result.data;
  }
  if (result.status === 401) {
    throw new Error("You were logged out, so this game was not saved.");
  }
  if (result.status === 400) {
    throw new Error("This game's result was not accepted by the server, so it was not saved.");
  }
  if (result.status === 409) {
    throw new Error("This game was already finished or replaced, so it was not saved again.");
  }
  throw new Error("This game could not be saved.");
}

// Returns the logged-in player's account ({ user, stats }) or null for guests and on failure.
async function fetchAccount() {
  try {
    const result = await authRequest("api/me.php", "GET");
    return result.status === 200 && result.data && result.data.user ? result.data : null;
  } catch (error) {
    return null;
  }
}
