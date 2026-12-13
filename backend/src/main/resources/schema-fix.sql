-- ================================================================
-- schema-fix.sql v4
-- Fix: drop FK constraint before dropping utilisateur_id column
-- ================================================================

-- ── FIX 1: participants table ────────────────────────────────────
-- Drop old FK constraint on utilisateur_id, then rename/remove column

-- Step 1: Drop the FK constraint on utilisateur_id (if exists)
SET @fk_util = (
    SELECT CONSTRAINT_NAME FROM information_schema.KEY_COLUMN_USAGE
    WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME = 'participants'
    AND COLUMN_NAME = 'utilisateur_id'
    LIMIT 1
);
SET @drop_fk = IF(
    @fk_util IS NOT NULL,
    CONCAT('ALTER TABLE participants DROP FOREIGN KEY ', @fk_util),
    'SELECT 1'
);
PREPARE s FROM @drop_fk; EXECUTE s; DEALLOCATE PREPARE s;

-- Step 2: Drop old index on utilisateur_id (if exists)
SET @idx_util = (
    SELECT INDEX_NAME FROM information_schema.STATISTICS
    WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME = 'participants'
    AND COLUMN_NAME = 'utilisateur_id'
    AND INDEX_NAME != 'PRIMARY'
    LIMIT 1
);
SET @drop_idx = IF(
    @idx_util IS NOT NULL,
    CONCAT('ALTER TABLE participants DROP INDEX ', @idx_util),
    'SELECT 1'
);
PREPARE s2 FROM @drop_idx; EXECUTE s2; DEALLOCATE PREPARE s2;

-- Step 3: Check if both columns exist
SET @has_util = (SELECT COUNT(*) FROM information_schema.COLUMNS
    WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='participants' AND COLUMN_NAME='utilisateur_id');
SET @has_user = (SELECT COUNT(*) FROM information_schema.COLUMNS
    WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='participants' AND COLUMN_NAME='user_id');

-- Step 4: If utilisateur_id exists but user_id doesn't → rename
SET @rename_col = IF(
    @has_util > 0 AND @has_user = 0,
    'ALTER TABLE participants CHANGE utilisateur_id user_id BIGINT NOT NULL',
    'SELECT 1'
);
PREPARE s3 FROM @rename_col; EXECUTE s3; DEALLOCATE PREPARE s3;

-- Step 5: If both exist → copy data then drop old
SET @copy_data = IF(
    @has_util > 0 AND @has_user > 0,
    'UPDATE participants SET user_id = utilisateur_id WHERE user_id IS NULL',
    'SELECT 1'
);
PREPARE s4 FROM @copy_data; EXECUTE s4; DEALLOCATE PREPARE s4;

SET @drop_util = IF(
    @has_util > 0 AND @has_user > 0,
    'ALTER TABLE participants DROP COLUMN utilisateur_id',
    'SELECT 1'
);
PREPARE s5 FROM @drop_util; EXECUTE s5; DEALLOCATE PREPARE s5;

-- ── FIX 2: destination_votes table ──────────────────────────────
-- Drop old FK on destination_id if exists
SET @fk_dest = (
    SELECT CONSTRAINT_NAME FROM information_schema.KEY_COLUMN_USAGE
    WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME = 'destination_votes'
    AND COLUMN_NAME = 'destination_id'
    LIMIT 1
);
SET @drop_fk2 = IF(
    @fk_dest IS NOT NULL,
    CONCAT('ALTER TABLE destination_votes DROP FOREIGN KEY ', @fk_dest),
    'SELECT 1'
);
PREPARE s6 FROM @drop_fk2; EXECUTE s6; DEALLOCATE PREPARE s6;

SET @has_destid = (SELECT COUNT(*) FROM information_schema.COLUMNS
    WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='destination_votes' AND COLUMN_NAME='destination_id');
SET @drop_destid = IF(
    @has_destid > 0,
    'ALTER TABLE destination_votes DROP COLUMN destination_id',
    'SELECT 1'
);
PREPARE s7 FROM @drop_destid; EXECUTE s7; DEALLOCATE PREPARE s7;

-- ── FIX 3: activities — add lat/lng if missing ───────────────────
SET @has_lat = (SELECT COUNT(*) FROM information_schema.COLUMNS
    WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='activities' AND COLUMN_NAME='latitude');
SET @add_lat = IF(@has_lat=0, 'ALTER TABLE activities ADD COLUMN latitude DOUBLE NULL', 'SELECT 1');
PREPARE s8 FROM @add_lat; EXECUTE s8; DEALLOCATE PREPARE s8;

SET @has_lng = (SELECT COUNT(*) FROM information_schema.COLUMNS
    WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='activities' AND COLUMN_NAME='longitude');
SET @add_lng = IF(@has_lng=0, 'ALTER TABLE activities ADD COLUMN longitude DOUBLE NULL', 'SELECT 1');
PREPARE s9 FROM @add_lng; EXECUTE s9; DEALLOCATE PREPARE s9;

-- ── FIX 4: trips — add new columns if missing ───────────────────
SET @has_statut = (SELECT COUNT(*) FROM information_schema.COLUMNS
    WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='trips' AND COLUMN_NAME='statut');
SET @add_statut = IF(@has_statut=0,
    "ALTER TABLE trips ADD COLUMN statut VARCHAR(50) NOT NULL DEFAULT 'PLANNING'",
    'SELECT 1');
PREPARE s10 FROM @add_statut; EXECUTE s10; DEALLOCATE PREPARE s10;

SET @has_djson = (SELECT COUNT(*) FROM information_schema.COLUMNS
    WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='trips' AND COLUMN_NAME='destinations_json');
SET @add_djson = IF(@has_djson=0,
    'ALTER TABLE trips ADD COLUMN destinations_json TEXT NULL',
    'SELECT 1');
PREPARE s11 FROM @add_djson; EXECUTE s11; DEALLOCATE PREPARE s11;

SET @has_dgag = (SELECT COUNT(*) FROM information_schema.COLUMNS
    WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='trips' AND COLUMN_NAME='destination_gagnante');
SET @add_dgag = IF(@has_dgag=0,
    'ALTER TABLE trips ADD COLUMN destination_gagnante VARCHAR(255) NULL',
    'SELECT 1');
PREPARE s12 FROM @add_dgag; EXECUTE s12; DEALLOCATE PREPARE s12;

-- Fix NULL statut on existing rows
UPDATE trips SET statut = 'PLANNING' WHERE statut IS NULL OR statut = '';

SELECT 'schema-fix v4 completed' AS result;
