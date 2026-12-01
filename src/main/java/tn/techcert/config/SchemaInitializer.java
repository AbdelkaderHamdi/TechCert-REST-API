package tn.techcert.config;

import java.io.IOException;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.sql.Connection;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Statement;
import java.util.ArrayList;
import java.util.List;

/** Runs db/schema.sql in one transaction. Safe to run on every startup. */
public final class SchemaInitializer {

    private static final String SCHEMA_RESOURCE = "/db/schema.sql";

    private SchemaInitializer() {
    }

    /** Returns the number of tables in the database after initialization. */
    public static int initialize() throws SQLException, IOException {
        List<String> statements = loadStatements();
        Database.enableWal();

        try (Connection conn = Database.getConnection()) {
            conn.setAutoCommit(false);
            try (Statement st = conn.createStatement()) {
                for (String sql : statements) {
                    st.execute(sql);
                }
                conn.commit();
            } catch (SQLException e) {
                conn.rollback();
                throw e;
            }
            return countTables(conn);
        }
    }

    private static List<String> loadStatements() throws IOException {
        try (InputStream in = SchemaInitializer.class.getResourceAsStream(SCHEMA_RESOURCE)) {
            if (in == null) {
                throw new IOException("Missing resource: " + SCHEMA_RESOURCE);
            }
            String content = new String(in.readAllBytes(), StandardCharsets.UTF_8);

            StringBuilder cleaned = new StringBuilder();
            for (String line : content.split("\\R")) {
                if (!line.trim().startsWith("--")) {
                    cleaned.append(line).append('\n');
                }
            }

            List<String> statements = new ArrayList<>();
            for (String part : cleaned.toString().split(";")) {
                String sql = part.trim();
                if (!sql.isEmpty()) {
                    statements.add(sql);
                }
            }
            return statements;
        }
    }

    private static int countTables(Connection conn) throws SQLException {
        String sql = "SELECT COUNT(*) FROM sqlite_master "
                + "WHERE type = 'table' AND name NOT LIKE 'sqlite_%'";
        try (Statement st = conn.createStatement();
             ResultSet rs = st.executeQuery(sql)) {
            return rs.next() ? rs.getInt(1) : 0;
        }
    }
}