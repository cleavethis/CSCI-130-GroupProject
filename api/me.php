<?php
// GET /api/me
// Returns the current user and cumulative statistics, or 401 when logged out.
// Statistics come from user_stats() (api/stats.php), calculated from the games table.
require __DIR__ . '/session.php';
require __DIR__ . '/stats.php';

require_method('GET');
$userId = require_auth();

try {
    $pdo = db();
    $stmt = $pdo->prepare('SELECT user_id, username FROM users WHERE user_id = ?');
    $stmt->execute([$userId]);
    $user = $stmt->fetch();
    if (!$user) { // account was removed while the session was still alive
        log_out_user();
        send_error('You must be logged in.', 401);
    }

    $stats = user_stats($pdo, $userId);
} catch (Throwable $e) {
    error_log('me.php: ' . $e->getMessage());
    send_error('Could not load your account right now. Please try again later.', 500);
}

send_json([
    'user' => ['user_id' => (int) $user['user_id'], 'username' => $user['username']],
    'stats' => $stats,
]);
