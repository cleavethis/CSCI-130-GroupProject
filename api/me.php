<?php
// GET /api/me
// Returns the current user and cumulative statistics, or 401 when logged out.
// Statistics are calculated from the games table so they can never disagree with game history.
require __DIR__ . '/session.php';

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

    $stats = $pdo->prepare(
        "SELECT COUNT(*) AS games_played,
                COALESCE(SUM(status IN ('won','lost')), 0) AS completed_games,
                COALESCE(SUM(status = 'won'), 0) AS games_won,
                COALESCE(SUM(CASE WHEN status IN ('won','lost') THEN score END), 0) AS score,
                COALESCE(SUM(CASE WHEN status IN ('won','lost') THEN duration_seconds END), 0) AS total_time
         FROM games WHERE user_id = ?"
    );
    $stats->execute([$userId]);
    $row = $stats->fetch();
} catch (Throwable $e) {
    error_log('me.php: ' . $e->getMessage());
    send_error('Could not load your account right now. Please try again later.', 500);
}

send_json([
    'user' => ['user_id' => (int) $user['user_id'], 'username' => $user['username']],
    'stats' => [
        'score' => (int) $row['score'],
        'games_played' => (int) $row['games_played'],
        'completed_games' => (int) $row['completed_games'],
        'games_won' => (int) $row['games_won'],
        'total_time' => (int) $row['total_time'],
    ],
]);
