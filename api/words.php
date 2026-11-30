<?php
// GET /api/words
// Returns the five-letter word dataset as JSON:
//   { "answers": [...], "allowed": [...] }
// "answers" are the words a target may be chosen from; "allowed" is every valid guess (it includes the answers).
require __DIR__ . '/db.php';

if ($_SERVER['REQUEST_METHOD'] !== 'GET') {
    header('Allow: GET');
    send_error('Method not allowed', 405);
}

try {
    $rows = db()->query('SELECT word, is_answer FROM words ORDER BY word')->fetchAll();
} catch (Throwable $e) {
    // Details go to the server log, never to the browser.
    error_log('words.php: ' . $e->getMessage());
    send_error('The word list is unavailable right now. Please try again later.', 500);
}

// Validate and normalize: uppercase, exactly five letters A-Z, no duplicates.
$allowed = [];
$answers = [];
foreach ($rows as $row) {
    $word = strtoupper(trim((string) $row['word']));
    if (!preg_match('/^[A-Z]{5}$/', $word) || isset($allowed[$word])) {
        continue;
    }
    $allowed[$word] = true;
    if ((int) $row['is_answer'] === 1) {
        $answers[] = $word;
    }
}

// A dataset with no words or no answers cannot run a game.
if (count($allowed) === 0 || count($answers) === 0) {
    error_log('words.php: dataset is empty or has no answers');
    send_error('The word list is unavailable right now. Please try again later.', 500);
}

send_json(['answers' => $answers, 'allowed' => array_keys($allowed)]);
