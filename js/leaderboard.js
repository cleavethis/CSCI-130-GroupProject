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

        row.innerHTML = `
            <td>${player.username}</td>
            <td>${player.score}</td>
            <td>${player.gamesPlayed}</td>
            <td>${formatTime(player.totalTime)}</td>
            <td>${player.completedGames}</td>
        `;

        leaderboardBody.appendChild(row);
    });
}
// Tracks how fast they completed the game, and how many games they completed. The leaderboard will be sorted by score by default, but users can sort by any of the other columns as well.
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
// Sort players based on the selected column and direction
function sortPlayers(sortBy) {
    if (currentSort === sortBy) {
        sortDirection = sortDirection === "asc" ? "desc" : "asc";
    } else {
        currentSort = sortBy;
        sortDirection = sortBy === "username" ? "asc" : "desc";
    }

    const sortedPlayers = [...players].sort((a, b) => {
        let result;

        if (typeof a[sortBy] === "string") {
            result = a[sortBy].localeCompare(b[sortBy]);
        } else {
            result = Number(a[sortBy]) - Number(b[sortBy]);
        }

        if (sortDirection === "desc") {
            result *= -1;
        }

        return result ||
            b.score - a.score ||
            b.completedGames - a.completedGames ||
            a.totalTime - b.totalTime ||
            a.username.localeCompare(b.username);
    });

    // Update sorting indicators
    document.querySelectorAll("[data-sort]").forEach(button => {
        const labels = {
            username: "Player",
            score: "Score",
            gamesPlayed: "Games Played",
            totalTime: "Total Time",
            completedGames: "Completed Games"
        };

        const column = button.dataset.sort;
        button.textContent = labels[column];

        if (column === currentSort) {
            button.textContent += sortDirection === "asc" ? " ▲" : " ▼";
        }
    });

    displayPlayers(sortedPlayers);
}
// Connect sorting buttons
document.querySelectorAll("[data-sort]").forEach(button => {
    button.addEventListener("click", () => {
        sortPlayers(button.dataset.sort);
    });
});

// Display leaderboard using default sorting rules
loadLeaderboard();