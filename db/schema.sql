-- Wordle database schema.
-- Run as a MySQL/MariaDB admin (XAMPP root has no password):
--   /opt/lampp/bin/mysql -u root < db/schema.sql
-- Re-running is safe: tables are created only if missing, and the app account is re-created.
-- To start over completely, run `DROP DATABASE wordle;` first.

CREATE DATABASE IF NOT EXISTS wordle
    CHARACTER SET utf8mb4
    COLLATE utf8mb4_unicode_ci;

USE wordle;

-- Registered players. Passwords are stored only as password_hash() output.
CREATE TABLE IF NOT EXISTS users (
    user_id        INT UNSIGNED NOT NULL AUTO_INCREMENT,
    username       VARCHAR(20)  NOT NULL,
    password_hash  VARCHAR(255) NOT NULL,
    created_at     TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (user_id),
    UNIQUE KEY uq_users_username (username)
) ENGINE=InnoDB;

-- One row per game started by a logged-in player.
-- Statistics are calculated from these rows, so game history and totals can never disagree.
CREATE TABLE IF NOT EXISTS games (
    game_id           INT UNSIGNED NOT NULL AUTO_INCREMENT,
    user_id           INT UNSIGNED NOT NULL,
    started_at        DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
    completed_at      DATETIME     NULL,
    status            ENUM('in_progress', 'won', 'lost', 'abandoned') NOT NULL DEFAULT 'in_progress',
    attempts_used     TINYINT UNSIGNED NULL,
    score             INT UNSIGNED NOT NULL DEFAULT 0,
    duration_seconds  INT UNSIGNED NULL,
    PRIMARY KEY (game_id),
    KEY idx_games_user_status (user_id, status),
    CONSTRAINT fk_games_user FOREIGN KEY (user_id) REFERENCES users (user_id) ON DELETE CASCADE,
    CONSTRAINT chk_games_attempts CHECK (attempts_used IS NULL OR attempts_used BETWEEN 1 AND 6)
) ENGINE=InnoDB;

-- The word dataset served by GET /api/words.
-- is_answer = 1 marks words a target may be chosen from; every row is a valid guess.
CREATE TABLE IF NOT EXISTS words (
    word       CHAR(5) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
    is_answer  TINYINT(1) NOT NULL DEFAULT 0,
    PRIMARY KEY (word),
    CONSTRAINT chk_words_format CHECK (word REGEXP '^[A-Z]{5}$')
) ENGINE=InnoDB;

-- Least-privilege account used by the PHP API (matches api/config.example.php).
-- Change this password for any real deployment.
DROP USER IF EXISTS 'wordle_app'@'localhost';
CREATE USER 'wordle_app'@'localhost' IDENTIFIED BY 'wordle130';
GRANT SELECT ON wordle.words TO 'wordle_app'@'localhost';
GRANT SELECT, INSERT, UPDATE ON wordle.users TO 'wordle_app'@'localhost';
GRANT SELECT, INSERT, UPDATE ON wordle.games TO 'wordle_app'@'localhost';
FLUSH PRIVILEGES;
