<?php
// Shared helpers for authentication endpoints: request parsing, sessions and access control.
require_once __DIR__ . '/db.php';

// Rejects the request unless it uses the given HTTP method.
function require_method(string $method): void
{
    if ($_SERVER['REQUEST_METHOD'] !== $method) {
        header('Allow: ' . $method);
        send_error('Method not allowed', 405);
    }
}

// Reads the JSON request body as an array. Requiring a JSON content type also blocks
// cross-site form posts, because browsers cannot send application/json from a plain <form>.
function read_json_body(): array
{
    $type = $_SERVER['CONTENT_TYPE'] ?? '';
    if (stripos($type, 'application/json') !== 0) {
        send_error('Content-Type must be application/json', 415);
    }
    $data = json_decode((string) file_get_contents('php://input'), true);
    if (!is_array($data)) {
        send_error('Request body must be a JSON object', 400);
    }
    return $data;
}

// Starts the PHP session with a hardened cookie (HttpOnly, SameSite=Lax, Secure over HTTPS).
function start_session(): void
{
    if (session_status() === PHP_SESSION_ACTIVE) {
        return;
    }
    $https = !empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off';
    session_name('wordle_session');
    session_set_cookie_params([
        'lifetime' => 0,
        'path' => '/',
        'secure' => $https,
        'httponly' => true,
        'samesite' => 'Lax',
    ]);
    session_start();
}

// Returns the logged-in user's id, or null for guests.
function current_user_id(): ?int
{
    start_session();
    return isset($_SESSION['user_id']) ? (int) $_SESSION['user_id'] : null;
}

// Returns the logged-in user's id, or replies 401 and stops for guests.
function require_auth(): int
{
    $id = current_user_id();
    if ($id === null) {
        send_error('You must be logged in.', 401);
    }
    return $id;
}

// Logs a user in: a fresh session id prevents session fixation.
function log_in_user(int $userId): void
{
    start_session();
    session_regenerate_id(true);
    $_SESSION['user_id'] = $userId;
}

// Ends the session and clears its cookie.
function log_out_user(): void
{
    start_session();
    $_SESSION = [];
    if (ini_get('session.use_cookies')) {
        $p = session_get_cookie_params();
        setcookie(session_name(), '', [
            'expires' => time() - 3600,
            'path' => $p['path'],
            'secure' => $p['secure'],
            'httponly' => $p['httponly'],
            'samesite' => 'Lax',
        ]);
    }
    session_destroy();
}

// Returns the username and password from a JSON body as strings (empty if missing or not strings).
function credentials_from(array $body): array
{
    $username = isset($body['username']) && is_string($body['username']) ? trim($body['username']) : '';
    $password = isset($body['password']) && is_string($body['password']) ? $body['password'] : '';
    return [$username, $password];
}
