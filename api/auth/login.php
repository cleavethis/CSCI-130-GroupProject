<?php
// POST /api/auth/login  { "username": "...", "password": "..." }
// 200 with the user on success; 401 with one generic message for any bad credentials.
require __DIR__ . '/../session.php';

require_method('POST');
[$username, $password] = credentials_from(read_json_body());

if ($username === '' || $password === '') {
    send_error('Enter your username and password.', 400);
}

try {
    $stmt = db()->prepare('SELECT user_id, username, password_hash FROM users WHERE username = ?');
    $stmt->execute([$username]);
    $user = $stmt->fetch();
} catch (Throwable $e) {
    error_log('login.php: ' . $e->getMessage());
    send_error('Could not log in right now. Please try again later.', 500);
}

// Always run one verification (against a throwaway hash for unknown users) so response time
// does not reveal whether the username exists.
$dummyHash = '$2y$10$f0gBOQyOPQOmBy1ZI.4RSOXrZzbXQCM7r8lMQNHbjB9c8eajPm/QC';
$ok = password_verify($password, $user['password_hash'] ?? $dummyHash);

if (!$user || !$ok) {
    send_error('Incorrect username or password.', 401);
}

if (password_needs_rehash($user['password_hash'], PASSWORD_DEFAULT)) {
    try {
        $up = db()->prepare('UPDATE users SET password_hash = ? WHERE user_id = ?');
        $up->execute([password_hash($password, PASSWORD_DEFAULT), $user['user_id']]);
    } catch (Throwable $e) {
        error_log('login.php rehash: ' . $e->getMessage());
    }
}

log_in_user((int) $user['user_id']);
send_json(['user' => ['user_id' => (int) $user['user_id'], 'username' => $user['username']]]);
