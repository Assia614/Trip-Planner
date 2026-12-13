package com.pfe.semaine1.config;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;

/**
 * SchemaFixRunner — runs once after Spring context starts.
 * Fixes any remaining DB schema issues safely.
 */
@Slf4j
@Component
@RequiredArgsConstructor
public class SchemaFixRunner implements ApplicationRunner {

    private final JdbcTemplate jdbc;

    @Override
    public void run(ApplicationArguments args) {
        try {
            fixDestinationVotes();
            fixActivities();
            fixTrips();
            log.info("✅ Schema fix completed");
        } catch (Exception e) {
            log.warn("Schema fix skipped: {}", e.getMessage());
        }
    }

    private void fixDestinationVotes() {
        if (!colExists("destination_votes", "destination_id")) return;
        String fk = getFk("destination_votes", "destination_id");
        if (fk != null) exec("ALTER TABLE destination_votes DROP FOREIGN KEY `" + fk + "`");
        String idx = getIdx("destination_votes", "destination_id");
        if (idx != null) exec("ALTER TABLE destination_votes DROP INDEX `" + idx + "`");
        exec("ALTER TABLE destination_votes DROP COLUMN destination_id");
        log.info("Dropped destination_votes.destination_id");
    }

    private void fixActivities() {
        if (!colExists("activities", "latitude"))
            exec("ALTER TABLE activities ADD COLUMN latitude DOUBLE NULL");
        if (!colExists("activities", "longitude"))
            exec("ALTER TABLE activities ADD COLUMN longitude DOUBLE NULL");
    }

    private void fixTrips() {
        if (!colExists("trips", "statut"))
            exec("ALTER TABLE trips ADD COLUMN statut VARCHAR(50) NOT NULL DEFAULT 'PLANNING'");
        if (!colExists("trips", "destinations_json"))
            exec("ALTER TABLE trips ADD COLUMN destinations_json TEXT NULL");
        if (!colExists("trips", "destination_gagnante"))
            exec("ALTER TABLE trips ADD COLUMN destination_gagnante VARCHAR(255) NULL");
        exec("UPDATE trips SET statut = 'PLANNING' WHERE statut IS NULL OR statut = ''");
    }

    private boolean colExists(String table, String col) {
        try {
            Integer n = jdbc.queryForObject(
                "SELECT COUNT(*) FROM information_schema.COLUMNS " +
                "WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME=? AND COLUMN_NAME=?",
                Integer.class, table, col);
            return n != null && n > 0;
        } catch (Exception e) { return false; }
    }

    private String getFk(String table, String col) {
        try {
            return jdbc.queryForObject(
                "SELECT CONSTRAINT_NAME FROM information_schema.KEY_COLUMN_USAGE " +
                "WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME=? AND COLUMN_NAME=? " +
                "AND REFERENCED_TABLE_NAME IS NOT NULL LIMIT 1",
                String.class, table, col);
        } catch (Exception e) { return null; }
    }

    private String getIdx(String table, String col) {
        try {
            return jdbc.queryForObject(
                "SELECT INDEX_NAME FROM information_schema.STATISTICS " +
                "WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME=? " +
                "AND COLUMN_NAME=? AND INDEX_NAME!='PRIMARY' LIMIT 1",
                String.class, table, col);
        } catch (Exception e) { return null; }
    }

    private void exec(String sql) {
        try { jdbc.execute(sql); }
        catch (Exception e) {
            log.warn("SQL skipped: {}", e.getMessage());
        }
    }
}
