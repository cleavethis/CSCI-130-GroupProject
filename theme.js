// Light/dark mode toggle, shared by every page.
// The choice is remembered in localStorage so it carries across pages.
(function () {
  const button = document.getElementById("toggleModeButton");
  if (!button) {
    return;
  }

  function readSaved() {
    try {
      return localStorage.getItem("theme");
    } catch (e) {
      return null;
    }
  }

  function save(value) {
    try {
      localStorage.setItem("theme", value);
    } catch (e) {
      // Storage can be blocked; the toggle still works for this page.
    }
  }

  function applyLabel() {
    if (document.body.classList.contains("light-mode")) {
      button.textContent = "Switch to Dark Mode 🌙";
    } else {
      button.textContent = "Switch to Light Mode ☀️";
    }
  }

  if (readSaved() === "light") {
    document.body.classList.add("light-mode");
  }
  applyLabel();

  button.addEventListener("click", function () {
    document.body.classList.toggle("light-mode");
    save(document.body.classList.contains("light-mode") ? "light" : "dark");
    applyLabel();
  });
})();
