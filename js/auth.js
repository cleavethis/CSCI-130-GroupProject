// Account state for every page, plus the login/registration form on login.html.
// All server calls go through api(); the password is only ever sent to the server, never stored.

const AUTH_URLS = {
  login: "api/auth/login.php",
  register: "api/auth/register.php",
  logout: "api/auth/logout.php",
  me: "api/me.php",
};

// Sends a JSON request. Resolves to { status, data }; rejects with a message safe to show the player.
async function authRequest(url, method, body) {
  let response;
  try {
    response = await fetch(url, {
      method: method,
      headers: { Accept: "application/json", "Content-Type": "application/json" },
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch (error) {
    throw new Error("Could not reach the server. Check your connection and try again.");
  }
  let data = null;
  try {
    data = await response.json();
  } catch (error) {
    data = null;
  }
  return { status: response.status, data: data };
}

// Returns the logged-in user ({ user_id, username }) or null for guests.
// Throws only when the server cannot be reached or answers unexpectedly.
async function fetchCurrentUser() {
  const result = await authRequest(AUTH_URLS.me, "GET");
  if (result.status === 401) {
    return null;
  }
  if (result.status !== 200 || !result.data || !result.data.user) {
    throw new Error("Could not check your login status.");
  }
  return result.data.user;
}

// Shows the logged-in state in the header nav: the Login link becomes "Logout (username)".
function renderNav(user) {
  const link = document.querySelector('.site-nav a[href="login.html"]');
  if (!link) {
    return;
  }
  const item = link.parentElement;
  if (!user) {
    link.textContent = "Login";
    const old = item.querySelector("button.nav-logout");
    if (old) {
      old.remove();
    }
    return;
  }
  link.textContent = user.username;
  link.title = "Signed in as " + user.username;
  if (!item.querySelector("button.nav-logout")) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "nav-logout";
    button.textContent = "Log out";
    button.addEventListener("click", function () {
      doLogout().catch(function () {});
    });
    item.appendChild(button);
  }
}

// Logs out, then returns to the login page.
async function doLogout() {
  await authRequest(AUTH_URLS.logout, "POST");
  window.location.href = "login.html";
}

// ----- login.html form -----

function setupAuthForm() {
  const form = document.getElementById("authForm");
  if (!form) {
    return;
  }
  const username = document.getElementById("username");
  const password = document.getElementById("password");
  const status = document.getElementById("authStatus");
  const loginButton = document.getElementById("loginButton");
  const registerButton = document.getElementById("registerButton");
  const fieldErrors = {
    username: document.getElementById("usernameError"),
    password: document.getElementById("passwordError"),
  };

  function clearErrors() {
    status.textContent = "";
    status.className = "";
    Object.keys(fieldErrors).forEach(function (name) {
      fieldErrors[name].textContent = "";
      form.elements[name].removeAttribute("aria-invalid");
    });
  }

  function showError(message, fields) {
    status.textContent = message;
    status.className = "form-error";
    Object.keys(fields || {}).forEach(function (name) {
      if (fieldErrors[name]) {
        fieldErrors[name].textContent = fields[name];
        form.elements[name].setAttribute("aria-invalid", "true");
      }
    });
  }

  // Same rules as the server (which re-checks everything); this only gives faster feedback.
  function validateRegistration() {
    const fields = {};
    if (!/^[A-Za-z0-9_]{3,20}$/.test(username.value.trim())) {
      fields.username = "Username must be 3-20 characters: letters, numbers or underscore.";
    }
    if (password.value.length < 8 || password.value.length > 72) {
      fields.password = "Password must be 8-72 characters.";
    }
    return fields;
  }

  function setBusy(busy) {
    loginButton.disabled = busy;
    registerButton.disabled = busy;
  }

  async function submit(kind) {
    clearErrors();
    if (kind === "register") {
      const fields = validateRegistration();
      if (Object.keys(fields).length > 0) {
        showError("Please fix the problems below.", fields);
        return;
      }
    } else if (username.value.trim() === "" || password.value === "") {
      showError("Enter your username and password.", {});
      return;
    }

    setBusy(true);
    status.textContent = kind === "register" ? "Creating your account..." : "Logging in...";
    try {
      const result = await authRequest(AUTH_URLS[kind], "POST", {
        username: username.value.trim(),
        password: password.value,
      });
      if (result.status === 200 || result.status === 201) {
        password.value = "";
        showLoggedIn(result.data.user);
        renderNav(result.data.user);
        return;
      }
      const message = (result.data && result.data.error) || "Something went wrong. Please try again.";
      showError(message, result.data && result.data.fields);
    } catch (error) {
      showError(error.message, {});
    } finally {
      setBusy(false);
    }
  }

  form.addEventListener("submit", function (event) {
    event.preventDefault();
    submit("login");
  });
  registerButton.addEventListener("click", function () {
    submit("register");
  });
}

// Replaces the form with a "you are logged in" message.
function showLoggedIn(user) {
  const form = document.getElementById("authForm");
  const panel = document.getElementById("loggedInPanel");
  if (!form || !panel) {
    return;
  }
  form.hidden = true;
  panel.hidden = false;
  document.getElementById("loggedInName").textContent = user.username;
  document.getElementById("logoutButton").onclick = function () {
    doLogout().catch(function (error) {
      alert(error.message);
    });
  };
  document.getElementById("pageIntro").hidden = true;
  panel.focus();
}

document.addEventListener("DOMContentLoaded", async function () {
  setupAuthForm();
  try {
    const user = await fetchCurrentUser();
    renderNav(user);
    if (user) {
      showLoggedIn(user);
    }
  } catch (error) {
    // The nav simply stays in its logged-out form; guests can still play.
  }
});
