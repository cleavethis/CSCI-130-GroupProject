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
