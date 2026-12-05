<?php
// POST /api/auth/logout
// Ends the session. Requires a logged-in user (401 otherwise).
require __DIR__ . '/../session.php';

require_method('POST');
require_auth();
log_out_user();
send_json(['ok' => true]);
