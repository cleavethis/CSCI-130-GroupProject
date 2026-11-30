<?php
// Shared helpers for the API endpoints: database connection and JSON replies.

// Sends a JSON reply with the given HTTP status and stops the script.
function send_json($data, int $status = 200): void
{
    http_response_code($status);
    header('Content-Type: application/json');
    header('Cache-Control: no-cache');
    echo json_encode($data);
    exit;
}

// Sends {"error": message} with the given status and stops the script.
function send_error(string $message, int $status): void
{
    send_json(['error' => $message], $status);
}

// Returns a PDO connection using the credentials in api/config.php.
// Throws if the config file is missing or the database cannot be reached.
function db(): PDO
{
    static $pdo = null;
    if ($pdo !== null) {
        return $pdo;
    }
    $configPath = __DIR__ . '/config.php';
    if (!is_file($configPath)) {
        throw new RuntimeException('api/config.php is missing (copy api/config.example.php)');
    }
    require_once $configPath;
    $pdo = new PDO('mysql:host=' . DB_HOST . ';dbname=' . DB_NAME . ';charset=utf8mb4', DB_USER, DB_PASS, [
        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
        PDO::ATTR_EMULATE_PREPARES => false,
    ]);
    return $pdo;
}
