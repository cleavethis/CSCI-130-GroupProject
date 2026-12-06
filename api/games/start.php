<?php
// POST /api/games/start  (logged-in players only; send {} as the JSON body)
// Marks any older unfinished games as abandoned, opens a new in_progress game and returns its id (201).
require __DIR__ . '/../session.php';

require_method('POST');
$userId = require_auth();
read_json_body();

try {
    $pdo = db();
    $pdo->exec('SET TRANSACTION ISOLATION LEVEL READ COMMITTED');
    $pdo->beginTransaction();
    $pdo->prepare('SELECT user_id FROM users WHERE user_id = ? FOR UPDATE')->execute([$userId]);
    // A player has at most one live game: earlier ones were walked away from (no score, no time).
    $pdo->prepare("UPDATE games SET status = 'abandoned' WHERE user_id = ? AND status = 'in_progress'")
        ->execute([$userId]);
    $pdo->prepare("INSERT INTO games (user_id) VALUES (?)")->execute([$userId]);
    $gameId = (int) $pdo->lastInsertId();
    $pdo->commit();
} catch (Throwable $e) {
    if (isset($pdo) && $pdo->inTransaction()) {
        $pdo->rollBack();
    }
    error_log('games/start.php: ' . $e->getMessage());
    send_error('Could not start a saved game right now.', 500);
}

send_json(['game_id' => $gameId], 201);
