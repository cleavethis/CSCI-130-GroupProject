// Temporary player data for testing
/*
const players = [
    {
        username: "Alex",
        score: 2500,
        gamesPlayed: 10,
        totalTime: 1200,
        completedGames: 8
    },
    {
        username: "Jordan",
        score: 3200,
        gamesPlayed: 12,
        totalTime: 1500,
        completedGames: 10
    },
    {
        username: "Taylor",
        score: 1800,
        gamesPlayed: 7,
        totalTime: 900,
        completedGames: 6
    }
];
*/

// formatTime() and sortRows() live in js/leaderboard-logic.js (loaded first, unit tested)

// Default sorting
let currentSort = "score";
let sortDirection = "desc";
let players = [];

// Fetch leaderboard data from the server
async function loadLeaderboard() {
    const message = document.getElementById("leaderboardMessage");

    try {
        const response = await fetch("api/leaderboard.php");

        if (!response.ok) {
            throw new Error("Unable to load leaderboard.");
        }

        players = await response.json();

        displayPlayers(players);

    } catch (error) {
        message.textContent = "Could not load leaderboard data.";
        console.error(error);
    }
}

//display the players on the leaderboard
function displayPlayers(playerList) {
    const leaderboardBody = document.getElementById("leaderboardBody");
    const message = document.getElementById("leaderboardMessage");

    leaderboardBody.innerHTML = "";

    if (playerList.length === 0) {
        message.textContent = "No leaderboard data available.";
        return;
    }

    message.textContent = "";

    playerList.forEach(player => {
        const row = document.createElement("tr");

        // textContent (not innerHTML) so a username can never inject markup
        [
            player.username,
            player.score,
            player.gamesPlayed,
            formatTime(player.totalTime),
            player.completedGames
        ].forEach(value => {
            const cell = document.createElement("td");
            cell.textContent = value;
            row.appendChild(cell);
        });

        leaderboardBody.appendChild(row);
    });
}
// Sort players based on the selected column and direction
function sortPlayers(sortBy) {
    if (currentSort === sortBy) {
        sortDirection = sortDirection === "asc" ? "desc" : "asc";
    } else {
        currentSort = sortBy;
        sortDirection = sortBy === "username" ? "asc" : "desc";
    }

    const sortedPlayers = sortRows(players, currentSort, sortDirection);

    updateSortIndicators();

    displayPlayers(sortedPlayers);
}
// Show the active column (arrow text) and expose it to screen readers (aria-sort)
function updateSortIndicators() {
    const labels = {
        username: "Player",
        score: "Score",
        gamesPlayed: "Games Played",
        totalTime: "Total Time",
        completedGames: "Completed Games"
    };

    document.querySelectorAll("[data-sort]").forEach(button => {
        const column = button.dataset.sort;
        const header = button.closest("th");
        button.textContent = labels[column];

        if (column === currentSort) {
            button.textContent += sortDirection === "asc" ? " ▲" : " ▼";
            header.setAttribute("aria-sort", sortDirection === "asc" ? "ascending" : "descending");
        } else {
            header.removeAttribute("aria-sort");
        }
    });
}

// Connect sorting buttons
document.querySelectorAll("[data-sort]").forEach(button => {
    button.addEventListener("click", () => {
        sortPlayers(button.dataset.sort);
    });
});

// Display leaderboard using default sorting rules
updateSortIndicators();
loadLeaderboard();