package tn.techcert.repository;

import java.sql.Connection;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.sql.SQLException;

/** Small helpers shared by the repositories. */
final class JdbcUtil {

    private JdbcUtil() {
    }

    /**
     * Runs an INSERT and returns the new id, using SQLite's RETURNING clause.
     * Same behavior on every driver version, in a single statement.
     */
    static long insertReturningId(Connection conn, String insertSql, Object... params)
            throws SQLException {
        try (PreparedStatement ps = conn.prepareStatement(insertSql + " RETURNING id")) {
            for (int i = 0; i < params.length; i++) {
                ps.setObject(i + 1, params[i]);
            }
            try (ResultSet rs = ps.executeQuery()) {
                if (!rs.next()) {
                    throw new SQLException("INSERT returned no id");
                }
                return rs.getLong(1);
            }
        }
    }
}
