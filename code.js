/* 
Wanted to add a toggle button to switch between light and dark mode
in case someone prefers one over the other 
*/
const toggleModeButton = document.getElementById('toggleModeButton');
toggleModeButton.addEventListener('click', function () {
    document.body.classList.toggle('light-mode');

    if (document.body.classList.contains('light-mode')) {
        toggleModeButton.textContent = 'Switch to Dark Mode 🌙';
    } else {
        toggleModeButton.textContent = 'Switch to Light Mode ☀️';
    }
});

const board = document.getElementById("board");
const keyboard = document.getElementById("keyboard");
const keys = [
    ["Q", "W", "E", "R", "T", "Y", "U", "I", "O", "P"],
    ["A", "S", "D", "F", "G", "H", "J", "K", "L"],
    ["ENTER", "Z", "X", "C", "V", "B", "N", "M", "BACKSPACE"]
]

keys.forEach(function(row) {
    var rowDiv = document.createElement("div");
    rowDiv.classList.add("keyboard-row");
    row.forEach(function(key) {
        var button = document.createElement("button");
        button.textContent = key;
        button.classList.add("key");

        rowDiv.appendChild(button);
    });
    keyboard.appendChild(rowDiv);
});

for (var x = 0; x < 30; x++) {
    var divHold = document.createElement("div");
    divHold.classList.add("title");
    board.appendChild(divHold); 
}


