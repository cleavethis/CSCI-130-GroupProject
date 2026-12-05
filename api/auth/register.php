<?php
// POST /api/auth/register  { "username": "...", "password": "..." }
// 201 on success (and logs the new user in), 400 for invalid input, 409 if the username is taken.
require __DIR__ . '/../session.php';

require_method('POST');
[$username, $password] = credentials_from(read_json_body());

$errors = [];
if (!preg_match('/^[A-Za-z0-9_]{3,20}$/', $username)) {
    $errors['username'] = 'Username must be 3-20 characters: letters, numbers or underscore.';
}
if (strlen($password) < 8 || strlen($password) > 72) {
    // bcrypt only uses the first 72 bytes, so longer passwords are refused rather than silently cut.
    $errors['password'] = 'Password must be 8-72 characters.';
}
if ($errors) {
    send_json(['error' => 'Please fix the highlighted fields.', 'fields' => $errors], 400);
}

try {
    $pdo = db();
    $insert = $pdo->prepare('INSERT INTO users (username, password_hash) VALUES (?, ?)');
    $insert->execute([$username, password_hash($password, PASSWORD_DEFAULT)]);
    $userId = (int) $pdo->lastInsertId();
} catch (PDOException $e) {
    if ($e->getCode() === '23000') { // unique constraint on username
        send_json(['error' => 'That username is already taken.', 'fields' => ['username' => 'That username is already taken.']], 409);
    }
    error_log('register.php: ' . $e->getMessage());
    send_error('Could not create the account right now. Please try again later.', 500);
} catch (Throwable $e) {
    error_log('register.php: ' . $e->getMessage());
    send_error('Could not create the account right now. Please try again later.', 500);
}

log_in_user($userId);
send_json(['user' => ['user_id' => $userId, 'username' => $username]], 201);
