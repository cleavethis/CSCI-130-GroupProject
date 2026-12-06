<?php
// Cumulative statistics for one player, calculated from the games table so they can never
// disagree with game history. Abandoned and in-progress games count toward games played only.
require_once __DIR__ . '/db.php';

function user_stats(PDO $pdo, int $userId): array
{
    $stmt = $pdo->prepare(
        "SELECT COUNT(*) AS games_played,
                COALESCE(SUM(status IN ('won','lost')), 0) AS completed_games,
                COALESCE(SUM(status = 'won'), 0) AS games_won,
                COALESCE(SUM(CASE WHEN status IN ('won','lost') THEN score END), 0) AS score,
                COALESCE(SUM(CASE WHEN status IN ('won','lost') THEN duration_seconds END), 0) AS total_time
         FROM games WHERE user_id = ?"
    );
    $stmt->execute([$userId]);
    $row = $stmt->fetch();
    return [
        'score' => (int) $row['score'],
        'games_played' => (int) $row['games_played'],
        'completed_games' => (int) $row['completed_games'],
        'games_won' => (int) $row['games_won'],
        'total_time' => (int) $row['total_time'],
    ];
}
