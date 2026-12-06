<?php
// POST /api/games/complete  { "game_id": 1, "won": true, "attempts": 3, "duration_seconds": 95 }
//   400 invalid values · 401 not logged in · 404 no such game for this player · 409 already finished
require __DIR__ . '/../session.php';
require __DIR__ . '/../stats.php';

const MAX_ATTEMPTS = 6;
const BASE_SCORE = 1024;
const MIN_SECONDS_PER_ATTEMPT = 1;
const CLOCK_SLACK_SECONDS = 10;

require_method('POST');
$userId = require_auth();
$body = read_json_body();

$gameId = $body['game_id'] ?? null;
$won = $body['won'] ?? null;
$attempts = $body['attempts'] ?? null;
$duration = $body['duration_seconds'] ?? null;

if (!is_int($gameId) || $gameId < 1 || !is_bool($won) || !is_int($attempts) || !is_int($duration)) {
    send_error('Invalid game result.', 400);
}
if ($attempts < 1 || $attempts > MAX_ATTEMPTS || (!$won && $attempts !== MAX_ATTEMPTS)) {
    send_error('Invalid number of attempts.', 400);
}

$configPath = __DIR__ . '/../config.php';
if (!is_file($configPath)) {
    error_log('games/complete.php: api/config.php is missing');
    send_error('Could not save the game right now.', 500);
}
require_once $configPath;
if ($duration < 0 || $duration > MAX_DURATION || $duration < $attempts * MIN_SECONDS_PER_ATTEMPT) {
    send_error('Invalid game duration.', 400);
}

$score = $won ? BASE_SCORE >> ($attempts - 1) : 0;

try {
    $pdo = db();
    $pdo->beginTransaction();
    $find = $pdo->prepare(
        'SELECT status, TIMESTAMPDIFF(SECOND, started_at, NOW()) AS elapsed
         FROM games WHERE game_id = ? AND user_id = ? FOR UPDATE'
    );
    $find->execute([$gameId, $userId]);
    $game = $find->fetch();
    if (!$game) {
        $pdo->rollBack();
        send_error('Game not found.', 404);
    }
    if ($duration > (int) $game['elapsed'] + CLOCK_SLACK_SECONDS) {
        $pdo->rollBack();
        send_error('Invalid game duration.', 400);
    }
    $update = $pdo->prepare(
        "UPDATE games SET status = ?, attempts_used = ?, score = ?, duration_seconds = ?, completed_at = NOW()
         WHERE game_id = ? AND user_id = ? AND status = 'in_progress'"
    );
    $update->execute([$won ? 'won' : 'lost', $attempts, $score, $duration, $gameId, $userId]);
    if ($update->rowCount() !== 1) {
        $pdo->rollBack();
        send_error('This game has already been finished.', 409);
    }
    $pdo->commit();
    $stats = user_stats($pdo, $userId);
} catch (Throwable $e) {
    if (isset($pdo) && $pdo->inTransaction()) {
        $pdo->rollBack();
    }
    error_log('games/complete.php: ' . $e->getMessage());
    send_error('Could not save the game right now.', 500);
}

send_json(['game' => ['game_id' => $gameId, 'won' => $won, 'attempts' => $attempts, 'score' => $score], 'stats' => $stats]);
