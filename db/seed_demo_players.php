<?php
// Adds demo players and finished games so the leaderboard has something to show.
// Run from the command line after db/schema.sql:
//   /opt/lampp/bin/php db/seed_demo_players.php          add (or rebuild) the demo players
//   /opt/lampp/bin/php db/seed_demo_players.php --clear  remove them again
// Demo usernames start with "demo_" and every demo account uses the password "password123".
// Connects as a database admin; override with SEED_DB_HOST, SEED_DB_USER, SEED_DB_PASS.

if (PHP_SAPI !== 'cli') {
    http_response_code(403);
    exit("Run this script from the command line.\n");
}

$pdo = new PDO(
    'mysql:host=' . (getenv('SEED_DB_HOST') ?: 'localhost') . ';dbname=wordle;charset=utf8mb4',
    getenv('SEED_DB_USER') ?: 'root',
    getenv('SEED_DB_PASS') ?: '',
    [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION]
);

$pdo->exec("DELETE FROM users WHERE username LIKE 'demo\\_%'");
if (in_array('--clear', $argv, true)) {
    echo "Demo players removed.\n";
    exit(0);
}

// username => list of [status, attempts, seconds]. Scores are 1024 >> (attempts - 1) for wins, 0 otherwise.
$players = [
    'demo_ada'     => [['won', 1, 20], ['won', 2, 41], ['won', 3, 70], ['lost', 6, 150]],
    'demo_ben'     => [['won', 2, 60], ['won', 2, 55], ['lost', 6, 180]],
    'demo_cara'    => [['won', 3, 90], ['won', 4, 100], ['won', 5, 130], ['won', 6, 170], ['abandoned', null, null]],
    'demo_dev'     => [['won', 1, 15]],
    'demo_eli'     => [['lost', 6, 200], ['lost', 6, 210]],
    'demo_fay'     => [['abandoned', null, null], ['abandoned', null, null]],
    'demo_gus'     => [],
    // Same score and completed games as demo_ben, but a longer total time: exercises the tie-breakers.
    'demo_hana'    => [['won', 2, 70], ['won', 2, 65], ['lost', 6, 200]],
    // Same score, completed games and time as demo_ben: only the username breaks this tie.
    'demo_ivy'     => [['won', 2, 60], ['won', 2, 55], ['lost', 6, 180]],
];

$user = $pdo->prepare('INSERT INTO users (username, password_hash) VALUES (?, ?)');
$game = $pdo->prepare(
    "INSERT INTO games (user_id, started_at, completed_at, status, attempts_used, score, duration_seconds)
     VALUES (?, NOW() - INTERVAL ? MINUTE, IF(? = 'abandoned', NULL, NOW() - INTERVAL ? MINUTE), ?, ?, ?, ?)"
);
$hash = password_hash('password123', PASSWORD_DEFAULT);

foreach ($players as $name => $games) {
    $user->execute([$name, $hash]);
    $userId = (int) $pdo->lastInsertId();
    foreach ($games as $i => [$status, $attempts, $seconds]) {
        $score = $status === 'won' ? 1024 >> ($attempts - 1) : 0;
        $minutesAgo = 600 - $i * 10;
        $game->execute([$userId, $minutesAgo, $status, $minutesAgo - 1, $status, $attempts, $score, $seconds]);
    }
}
echo 'Added ' . count($players) . " demo players (password: password123).\n";
