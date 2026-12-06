<?php
require_once __DIR__ . '/db.php';

try {
    $sql = "
        SELECT
            u.username,
            COALESCE(SUM(g.score), 0) AS score,
            COUNT(g.game_id) AS gamesPlayed,
            COALESCE(SUM(
                CASE
                    WHEN g.status IN ('won', 'lost')
                    THEN g.duration_seconds
                    ELSE 0
                END
            ), 0) AS totalTime,
            SUM(
                CASE
                    WHEN g.status IN ('won', 'lost')
                    THEN 1
                    ELSE 0
                END
            ) AS completedGames
        FROM users u
        LEFT JOIN games g ON u.user_id = g.user_id
        GROUP BY u.user_id, u.username
        ORDER BY
            score DESC,
            completedGames DESC,
            totalTime ASC,
            u.username ASC
    ";

    $stmt = db()->query($sql);
    $players = array_map(fn($p) => [
        'username' => $p['username'],
        'score' => (int) $p['score'],
        'gamesPlayed' => (int) $p['gamesPlayed'],
        'totalTime' => (int) $p['totalTime'],
        'completedGames' => (int) $p['completedGames'],
    ], $stmt->fetchAll());

    send_json($players);

} catch (Throwable $e) {
    send_error('Unable to retrieve leaderboard.', 500);
}