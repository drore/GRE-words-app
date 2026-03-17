-- Initialize database schema
-- This file runs automatically when MySQL container starts for the first time

USE gre_words;

-- Tables are created by the application on first run
-- This file can be used for any initial data or configuration

-- Set timezone
SET time_zone = '+00:00';

-- Set character set
ALTER DATABASE gre_words CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- Grant privileges (already done by environment variables, but just in case)
-- GRANT ALL PRIVILEGES ON gre_words.* TO 'greuser'@'%';
-- FLUSH PRIVILEGES;
