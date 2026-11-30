<?php
// Loads db/data/allowed.txt and db/data/answers.txt into the `words` table.
// Run from the command line after db/schema.sql:
//   /opt/lampp/bin/php db/seed_words.php
// It connects as a database admin (the app account has only SELECT on `words`).
// Override with env vars if needed: SEED_DB_HOST, SEED_DB_USER, SEED_DB_PASS.
// Re-running is safe: the table is rebuilt in one transaction.

if (PHP_SAPI !== 'cli') {
    http_response_code(403);
    exit("Run this script from the command line.\n");
}

$host = getenv('SEED_DB_HOST') ?: 'localhost';
$user = getenv('SEED_DB_USER') ?: 'root';
$pass = getenv('SEED_DB_PASS') ?: '';

// Reads a word file, uppercases each line, and keeps only exactly five letters A-Z. Duplicates collapse.
function loadWords(string $path, int &$rejected): array
{
    $lines = file($path, FILE_IGNORE_NEW_LINES);
    if ($lines === false) {
        fwrite(STDERR, "Cannot read $path\n");
        exit(1);
    }
    $words = [];
    foreach ($lines as $line) {
        $word = strtoupper(trim($line));
        if ($word === '') {
            continue;
        }
        if (!preg_match('/^[A-Z]{5}$/', $word)) {
            $rejected++;
            continue;
        }
        $words[$word] = true;
    }
    return $words;
}

$rejected = 0;
$allowed = loadWords(__DIR__ . '/data/allowed.txt', $rejected);
$answers = loadWords(__DIR__ . '/data/answers.txt', $rejected);

// Every answer must also be a valid guess.
foreach ($answers as $word => $_) {
    $allowed[$word] = true;
}
ksort($allowed);

try {
    $pdo = new PDO("mysql:host=$host;dbname=wordle;charset=utf8mb4", $user, $pass, [
        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
    ]);
    $pdo->beginTransaction();
    $pdo->exec('DELETE FROM words');
    $insert = $pdo->prepare('INSERT INTO words (word, is_answer) VALUES (?, ?)');
    foreach ($allowed as $word => $_) {
        $insert->execute([$word, isset($answers[$word]) ? 1 : 0]);
    }
    $pdo->commit();
} catch (PDOException $e) {
    if (isset($pdo) && $pdo->inTransaction()) {
        $pdo->rollBack();
    }
    fwrite(STDERR, 'Seeding failed: ' . $e->getMessage() . "\n");
    exit(1);
}

printf("Seeded %d words (%d answers). Rejected %d malformed lines.\n", count($allowed), count($answers), $rejected);
