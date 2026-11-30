<?php
// Health check: confirms Apache is running PHP for this project.
header('Content-Type: application/json');
echo json_encode(['ok' => true, 'php' => PHP_VERSION]);
