-- ============================================================
--  FULL DATABASE SCRIPT — Trip Planner PFE
--  Exécutez ce script complet dans MySQL Workbench
--  Il supprime tout et recrée proprement toutes les tables
-- ============================================================

-- 1. Créer et sélectionner la base de données
DROP DATABASE IF EXISTS tripplanner;
CREATE DATABASE tripplanner CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE tripplanner;

-- ============================================================
-- TABLE : users
-- ============================================================
CREATE TABLE users (
    id           BIGINT          NOT NULL AUTO_INCREMENT,
    nom          VARCHAR(255)    NOT NULL,
    prenom       VARCHAR(255)    NOT NULL,
    email        VARCHAR(255)    NOT NULL UNIQUE,
    mot_de_passe VARCHAR(255)    NOT NULL,
    role         VARCHAR(50)     NOT NULL DEFAULT 'USER',
    PRIMARY KEY (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ============================================================
-- TABLE : trips
-- ============================================================
CREATE TABLE trips (
    id                    BIGINT          NOT NULL AUTO_INCREMENT,
    titre                 VARCHAR(255)    NOT NULL,
    destination           VARCHAR(255)    NOT NULL,
    destinations_json     TEXT            NULL,         -- JSON array for 2-3 destinations
    statut                VARCHAR(50)     NOT NULL DEFAULT 'PLANNING', -- PLANNING | VOTING | DESTINATION_SELECTED
    destination_gagnante  VARCHAR(255)    NULL,         -- set after voting ends
    date_debut            DATE            NULL,
    date_fin              DATE            NULL,
    description           TEXT            NULL,
    budget_estime         DOUBLE          NULL,
    organisateur_id       BIGINT          NOT NULL,
    PRIMARY KEY (id),
    CONSTRAINT fk_trip_organisateur FOREIGN KEY (organisateur_id) REFERENCES users (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ============================================================
-- TABLE : activities
-- ============================================================
CREATE TABLE activities (
    id           BIGINT          NOT NULL AUTO_INCREMENT,
    titre        VARCHAR(255)    NOT NULL,
    description  TEXT            NULL,
    date         DATE            NULL,
    heure        VARCHAR(10)     NULL,
    lieu         VARCHAR(255)    NULL,
    cout_estime  DOUBLE          NULL,
    latitude     DOUBLE          NULL,    -- for map
    longitude    DOUBLE          NULL,    -- for map
    trip_id      BIGINT          NOT NULL,
    proposeur_id BIGINT          NULL,
    PRIMARY KEY (id),
    CONSTRAINT fk_activity_trip      FOREIGN KEY (trip_id)      REFERENCES trips (id),
    CONSTRAINT fk_activity_proposeur FOREIGN KEY (proposeur_id) REFERENCES users (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ============================================================
-- TABLE : participants
-- ============================================================
CREATE TABLE participants (
    id              BIGINT      NOT NULL AUTO_INCREMENT,
    trip_id         BIGINT      NOT NULL,
    utilisateur_id  BIGINT      NOT NULL,    -- mapped to User.user in Java
    statut          VARCHAR(20) NOT NULL DEFAULT 'PENDING',  -- PENDING | ACCEPTED | REFUSED
    PRIMARY KEY (id),
    CONSTRAINT fk_participant_trip  FOREIGN KEY (trip_id)        REFERENCES trips (id),
    CONSTRAINT fk_participant_user  FOREIGN KEY (utilisateur_id) REFERENCES users (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ============================================================
-- TABLE : votes  (activity votes 👍 / 👎)
-- ============================================================
CREATE TABLE votes (
    id          BIGINT      NOT NULL AUTO_INCREMENT,
    user_id     BIGINT      NOT NULL,
    activity_id BIGINT      NOT NULL,
    positive    TINYINT(1)  NOT NULL,   -- 1 = 👍, 0 = 👎
    voted_at    DATETIME    NOT NULL,
    PRIMARY KEY (id),
    UNIQUE KEY uk_vote_user_activity (user_id, activity_id),
    CONSTRAINT fk_vote_user     FOREIGN KEY (user_id)     REFERENCES users      (id),
    CONSTRAINT fk_vote_activity FOREIGN KEY (activity_id) REFERENCES activities (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ============================================================
-- TABLE : destination_votes  (which destination each user chose)
-- ============================================================
CREATE TABLE destination_votes (
    id                   BIGINT       NOT NULL AUTO_INCREMENT,
    user_id              BIGINT       NOT NULL,
    trip_id              BIGINT       NOT NULL,
    destination_choisie  VARCHAR(255) NOT NULL,   -- destination name as text
    voted_at             DATETIME     NOT NULL,
    PRIMARY KEY (id),
    UNIQUE KEY uk_dest_vote_user_trip (user_id, trip_id),
    CONSTRAINT fk_dv_user FOREIGN KEY (user_id) REFERENCES users (id),
    CONSTRAINT fk_dv_trip FOREIGN KEY (trip_id) REFERENCES trips (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ============================================================
-- TABLE : message
-- (Hibernate uses class name 'Message' → table 'message')
-- ============================================================
CREATE TABLE message (
    id           BIGINT       NOT NULL AUTO_INCREMENT,
    contenu      TEXT         NULL,
    date_envoi   DATETIME     NULL,
    piece_jointe VARCHAR(255) NULL,
    trip_id      BIGINT       NULL,
    expediteur_id BIGINT      NULL,
    PRIMARY KEY (id),
    CONSTRAINT fk_message_trip       FOREIGN KEY (trip_id)       REFERENCES trips (id),
    CONSTRAINT fk_message_expediteur FOREIGN KEY (expediteur_id) REFERENCES users (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ============================================================
-- TABLE : budgets
-- ============================================================
CREATE TABLE budgets (
    id               BIGINT  NOT NULL AUTO_INCREMENT,
    montant_total    DOUBLE  NULL,
    transport        DOUBLE  NULL,
    hebergement      DOUBLE  NULL,
    activites        DOUBLE  NULL,
    nourriture       DOUBLE  NULL,
    depense_actuelle DOUBLE  NULL DEFAULT 0,
    trip_id          BIGINT  NOT NULL UNIQUE,
    PRIMARY KEY (id),
    CONSTRAINT fk_budget_trip FOREIGN KEY (trip_id) REFERENCES trips (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ============================================================
-- TABLE : notifications
-- ============================================================
CREATE TABLE notifications (
    id           BIGINT       NOT NULL AUTO_INCREMENT,
    recipient_id BIGINT       NOT NULL,
    type         VARCHAR(100) NOT NULL,
    titre        VARCHAR(255) NOT NULL,
    message      TEXT         NOT NULL,
    lu           TINYINT(1)   NOT NULL DEFAULT 0,
    trip_id      BIGINT       NULL,
    created_at   DATETIME     NOT NULL,
    PRIMARY KEY (id),
    CONSTRAINT fk_notif_recipient FOREIGN KEY (recipient_id) REFERENCES users (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ============================================================
-- Vérification finale
-- ============================================================
SELECT
    TABLE_NAME      AS `Table`,
    TABLE_ROWS      AS `Lignes (approx)`,
    CREATE_TIME     AS `Créée le`
FROM information_schema.TABLES
WHERE TABLE_SCHEMA = 'tripplanner'
ORDER BY TABLE_NAME;
