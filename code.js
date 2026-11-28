/* 
Wanted to add a toggle button to switch between light and dark mode
in case someone prefers one over the other 
*/
const toggleModeButton = document.getElementById("toggleModeButton");
toggleModeButton.addEventListener("click", function () {
  document.body.classList.toggle("light-mode");

  if (document.body.classList.contains("light-mode")) {
    toggleModeButton.textContent = "Switch to Dark Mode 🌙";
  } else {
    toggleModeButton.textContent = "Switch to Light Mode ☀️";
  }
});

// Variables to keep track of the current game
let currentRow = 0;
let currentCol = 0;
let maxRows = 6;
let maxCols = 5;
let gameOver = false; 
console.log(wordList);

let answer = wordList[Math.floor(Math.random() * wordList.length)];
console.log("Today's answer:", answer);

const board = document.getElementById("board");
const keyboard = document.getElementById("keyboard");
const keys = [
  ["Q", "W", "E", "R", "T", "Y", "U", "I", "O", "P"],
  ["A", "S", "D", "F", "G", "H", "J", "K", "L"],
  ["ENTER", "Z", "X", "C", "V", "B", "N", "M", "BACKSPACE"],
];

keys.forEach(function (row) {
  var rowDiv = document.createElement("div");
  rowDiv.classList.add("keyboard-row");
  row.forEach(function (key) {
    var button = document.createElement("button");
    button.textContent = key;
    button.classList.add("key");
    button.addEventListener("click", function () {
      //Keyboard Generating Keys on screen using the mouse to click on keys
      if (key.length === 1) {
        addLetter(key);
      } else if (key === "BACKSPACE") {
        removeLetter();
      } else if (key === "ENTER") {
        submitGuess();
      }
    });

    rowDiv.appendChild(button);
  });
  keyboard.appendChild(rowDiv);
});

for (var x = 0; x < 30; x++) {
  var divHold = document.createElement("div");
  divHold.classList.add("title");
  board.appendChild(divHold);
}

// Physical keyboard input, typing it out
document.addEventListener("keydown", function (event) {
  if (/^[a-zA-Z]$/.test(event.key)) {
    addLetter(event.key.toUpperCase());
  } else if (event.key === "Backspace") {
    removeLetter();
  } else if (event.key === "Enter") {
    submitGuess();
  }
});

// Function to add a letter to the board
function addLetter(letter) {
  if (gameOver) {
    return;
  }
  if (currentCol < maxCols) {
    const titleIndex = currentRow * maxCols + currentCol;
    board.children[titleIndex].textContent = letter;
    currentCol++;
  }
}
// For the backspace in-case of typo
function removeLetter() {
  if (currentCol > 0) {
    currentCol--;

    const tileIndex = currentRow * maxCols + currentCol;

    board.children[tileIndex].textContent = "";
  }
}
// Function to submit the player's guess
function submitGuess() {
  if (currentCol !== maxCols) {
    console.log("Please enter five letters!");
    return;
  }

  // Get the five-letter word from the current row
  let guess = "";

  for (let i = 0; i < maxCols; i++) {
    let tileIndex = currentRow * maxCols + i;
    guess += board.children[tileIndex].textContent;
  }

  // Check whether the guess exists in our dictionary
  if (!wordList.includes(guess)) {
    console.log("Not a valid word!");
    return;
  }
  // Check if the guess matches the answer
  if (guess === answer) {
    console.log("Congratulations! You guessed the word!");
    return;
  }

  console.log("Valid guess:", guess);

  let results = checkGuess(guess);

  for (let i = 0; i < maxCols; i++) {
    let titleIndex = currentRow * maxCols + i;
    board.children[titleIndex].classList.add(results[i]);
  }

  // Move to the next row
  currentRow++;
  currentCol = 0;
}

// Check the letters in the player's guess
function checkGuess(guess) {
    let result = [];

    // Keep track of how many times each letter appears
    let remainingLetters = {};

    // First pass: Count the letters in the answer
    for (let i = 0; i < maxCols; i++) {
        let letter = answer[i];

        if (remainingLetters[letter]) {
            remainingLetters[letter]++;
        }
        else {
            remainingLetters[letter] = 1;
        }
    }

    // Second pass: Find all correct letters (green)
    for (let i = 0; i < maxCols; i++) {
        if (guess[i] === answer[i]) {
            result[i] = "correct";
            remainingLetters[guess[i]]--;
        }
    }

    // Third pass: Find misplaced (yellow) and absent (gray) letters
    for (let i = 0; i < maxCols; i++) {
        if (result[i] === "correct") {
            continue;
        }

        let letter = guess[i];

        if (remainingLetters[letter] > 0) {
            result[i] = "present";
            remainingLetters[letter]--;
        }
        else {
            result[i] = "absent";
        }
    }

    return result;
}

