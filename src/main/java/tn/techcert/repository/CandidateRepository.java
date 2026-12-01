package tn.techcert.repository;

import tn.techcert.model.Candidate;

import java.sql.Connection;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.util.Optional;

public class CandidateRepository {

    public long insert(Connection conn, String fullName) throws SQLException {
        return JdbcUtil.insertReturningId(conn, "INSERT INTO candidates (full_name) VALUES (?)", fullName);
    }

    public Optional<Candidate> findById(Connection conn, long id) throws SQLException {
        String sql = "SELECT id, full_name FROM candidates WHERE id = ?";
        try (PreparedStatement ps = conn.prepareStatement(sql)) {
            ps.setLong(1, id);
            try (ResultSet rs = ps.executeQuery()) {
                return rs.next()
                        ? Optional.of(new Candidate(rs.getLong("id"), rs.getString("full_name")))
                        : Optional.empty();
            }
        }
    }
}
