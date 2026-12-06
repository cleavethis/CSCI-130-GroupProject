// Pure leaderboard logic (no DOM), so it can be unit tested with Node: node --test
// js/leaderboard.js uses these functions to build and sort the table.

// Seconds -> HH:MM:SS (sorting always uses the numeric seconds, never this text).
function formatTime(totalSeconds) {
    const hours = Math.floor(totalSeconds / 3600);
    const minutes = Math.floor((totalSeconds % 3600) / 60);
    const seconds = totalSeconds % 60;

    return (
        String(hours).padStart(2, "0") + ":" +
        String(minutes).padStart(2, "0") + ":" +
        String(seconds).padStart(2, "0")
    );
}

// Deterministic tie-breakers, the same order the server uses by default:
// score high to low, completed games high to low, total time low to high, then username.
function compareByTieBreakers(a, b) {
    return (
        b.score - a.score ||
        b.completedGames - a.completedGames ||
        a.totalTime - b.totalTime ||
        a.username.localeCompare(b.username)
    );
}

// Returns a new array sorted by `column` ("username", "score", "gamesPlayed",
// "totalTime" or "completedGames") in `direction` ("asc" or "desc").
// Rows that tie on the chosen column fall back to the tie-breakers above.
function sortRows(rows, column, direction) {
    return [...rows].sort((a, b) => {
        let result;

        if (column === "username") {
            result = a.username.localeCompare(b.username);
        } else {
            result = Number(a[column]) - Number(b[column]);
        }

        if (direction === "desc") {
            result *= -1;
        }

        return result || compareByTieBreakers(a, b);
    });
}

if (typeof module !== "undefined" && module.exports) {
    module.exports = { formatTime, compareByTieBreakers, sortRows };
}
