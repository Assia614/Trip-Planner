-- ============================================================
-- MANUAL_DB_FIX.sql
-- Exécutez ce script UNE SEULE FOIS dans MySQL Workbench
-- sur la base 'tripplanner' pour corriger les erreurs
-- ============================================================

USE tripplanner;

-- 1. Supprimer la colonne destination_id de destination_votes
--    (cause l'erreur "Field doesn't have a default value" au vote)
SET FOREIGN_KEY_CHECKS = 0;

ALTER TABLE destination_votes 
    DROP COLUMN IF EXISTS destination_id;

-- 2. Ajouter les colonnes manquantes sur trips
ALTER TABLE trips 
    ADD COLUMN IF NOT EXISTS statut VARCHAR(50) NOT NULL DEFAULT 'PLANNING',
    ADD COLUMN IF NOT EXISTS destinations_json TEXT NULL,
    ADD COLUMN IF NOT EXISTS destination_gagnante VARCHAR(255) NULL;

UPDATE trips SET statut = 'PLANNING' WHERE statut IS NULL OR statut = '';

-- 3. Ajouter lat/lng sur activities
ALTER TABLE activities
    ADD COLUMN IF NOT EXISTS latitude DOUBLE NULL,
    ADD COLUMN IF NOT EXISTS longitude DOUBLE NULL;

SET FOREIGN_KEY_CHECKS = 1;

SELECT 'Fix appliqué avec succès ✅' AS resultat;
