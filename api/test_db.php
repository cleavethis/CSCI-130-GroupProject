<?php
require_once __DIR__ . '/db.php';

try {
    $pdo = getDatabaseConnection();

    echo json_encode([
        'ok' => true,
        'message' => 'Database connection successful!'
    ]);
} catch (Throwable $e) {
    http_response_code(500);

    echo json_encode([
        'ok' => false,
        'message' => 'Database connection failed.'
    ]);
}