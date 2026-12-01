package tn.techcert.repository;

import tn.techcert.model.Attempt;
import tn.techcert.model.AttemptStatus;
import tn.techcert.model.GradeResult;
import tn.techcert.model.SubmissionType;

import java.sql.Connection;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;

public class AttemptRepository {

    private static final String SELECT_ATTEMPT =
            "SELECT id, candidate_id, exam_id, exam_version_id, status, started_at, expires_at, "
                    + "submitted_at, submission_type, earned_points, total_points, score_percent, "
                    + "passed, correct_count, wrong_count, unanswered_count, feedback FROM attempts ";

    public long insert(Connection conn, long candidateId, long examId, long examVersionId,
                       Instant startedAt, Instant expiresAt) throws SQLException {
        return JdbcUtil.insertReturningId(conn,
                "INSERT INTO attempts (candidate_id, exam_id, exam_version_id, status, "
                        + "started_at, expires_at) VALUES (?, ?, ?, 'IN_PROGRESS', ?, ?)",
                candidateId, examId, examVersionId, startedAt.toEpochMilli(), expiresAt.toEpochMilli());
    }

    public Optional<Attempt> findById(Connection conn, long id) throws SQLException {
        try (PreparedStatement ps = conn.prepareStatement(SELECT_ATTEMPT + "WHERE id = ?")) {
            ps.setLong(1, id);
            try (ResultSet rs = ps.executeQuery()) {
                return rs.next() ? Optional.of(map(rs)) : Optional.empty();
            }
        }
    }

    public boolean existsForCandidateAndExam(Connection conn, long candidateId, long examId)
            throws SQLException {
        String sql = "SELECT 1 FROM attempts WHERE candidate_id = ? AND exam_id = ?";
        try (PreparedStatement ps = conn.prepareStatement(sql)) {
            ps.setLong(1, candidateId);
            ps.setLong(2, examId);
            try (ResultSet rs = ps.executeQuery()) {
                return rs.next();
            }
        }
    }

    public boolean existsActiveForCandidate(Connection conn, long candidateId) throws SQLException {
        String sql = "SELECT 1 FROM attempts WHERE candidate_id = ? AND status = 'IN_PROGRESS'";
        try (PreparedStatement ps = conn.prepareStatement(sql)) {
            ps.setLong(1, candidateId);
            try (ResultSet rs = ps.executeQuery()) {
                return rs.next();
            }
        }
    }

    /** Active attempts whose time is over, for all candidates. */
    public List<Attempt> findExpiredActive(Connection conn, Instant now) throws SQLException {
        return queryExpired(conn, "WHERE status = 'IN_PROGRESS' AND expires_at <= ?", now, null);
    }

    /** Active attempts whose time is over, for one candidate. */
    public List<Attempt> findExpiredActiveByCandidate(Connection conn, long candidateId, Instant now)
            throws SQLException {
        return queryExpired(conn, "WHERE candidate_id = ? AND status = 'IN_PROGRESS' AND expires_at <= ?",
                now, candidateId);
    }

    private List<Attempt> queryExpired(Connection conn, String where, Instant now, Long candidateId)
            throws SQLException {
        List<Attempt> result = new ArrayList<>();
        try (PreparedStatement ps = conn.prepareStatement(SELECT_ATTEMPT + where)) {
            int i = 1;
            if (candidateId != null) {
                ps.setLong(i++, candidateId);
            }
            ps.setLong(i, now.toEpochMilli());
            try (ResultSet rs = ps.executeQuery()) {
                while (rs.next()) {
                    result.add(map(rs));
                }
            }
        }
        return result;
    }

    /**
     * Marks the attempt as submitted, only if it is still IN_PROGRESS.
     * Returns false when someone else already submitted it.
     */
    public boolean claimSubmission(Connection conn, long id, Instant submittedAt,
                                   SubmissionType type) throws SQLException {
        String sql = "UPDATE attempts SET status = 'SUBMITTED', submitted_at = ?, submission_type = ? "
                + "WHERE id = ? AND status = 'IN_PROGRESS'";
        try (PreparedStatement ps = conn.prepareStatement(sql)) {
            ps.setLong(1, submittedAt.toEpochMilli());
            ps.setString(2, type.name());
            ps.setLong(3, id);
            return ps.executeUpdate() == 1;
        }
    }

    public void saveResult(Connection conn, long id, GradeResult g) throws SQLException {
        String sql = "UPDATE attempts SET earned_points = ?, total_points = ?, score_percent = ?, "
                + "passed = ?, correct_count = ?, wrong_count = ?, unanswered_count = ?, feedback = ? "
                + "WHERE id = ?";
        try (PreparedStatement ps = conn.prepareStatement(sql)) {
            ps.setInt(1, g.earnedPoints());
            ps.setInt(2, g.totalPoints());
            ps.setDouble(3, g.scorePercent());
            ps.setInt(4, g.passed() ? 1 : 0);
            ps.setInt(5, g.correctCount());
            ps.setInt(6, g.wrongCount());
            ps.setInt(7, g.unansweredCount());
            ps.setString(8, g.feedback());
            ps.setLong(9, id);
            ps.executeUpdate();
        }
    }

    private Attempt map(ResultSet rs) throws SQLException {
        String submissionType = rs.getString("submission_type");
        return new Attempt(
                rs.getLong("id"),
                rs.getLong("candidate_id"),
                rs.getLong("exam_id"),
                rs.getLong("exam_version_id"),
                AttemptStatus.valueOf(rs.getString("status")),
                Instant.ofEpochMilli(rs.getLong("started_at")),
                Instant.ofEpochMilli(rs.getLong("expires_at")),
                instantOrNull(rs, "submitted_at"),
                submissionType == null ? null : SubmissionType.valueOf(submissionType),
                intOrNull(rs, "earned_points"),
                intOrNull(rs, "total_points"),
                doubleOrNull(rs, "score_percent"),
                boolOrNull(rs, "passed"),
                intOrNull(rs, "correct_count"),
                intOrNull(rs, "wrong_count"),
                intOrNull(rs, "unanswered_count"),
                rs.getString("feedback"));
    }

    private static Instant instantOrNull(ResultSet rs, String col) throws SQLException {
        long v = rs.getLong(col);
        return rs.wasNull() ? null : Instant.ofEpochMilli(v);
    }

    private static Integer intOrNull(ResultSet rs, String col) throws SQLException {
        int v = rs.getInt(col);
        return rs.wasNull() ? null : v;
    }

    private static Double doubleOrNull(ResultSet rs, String col) throws SQLException {
        double v = rs.getDouble(col);
        return rs.wasNull() ? null : v;
    }

    private static Boolean boolOrNull(ResultSet rs, String col) throws SQLException {
        int v = rs.getInt(col);
        return rs.wasNull() ? null : v == 1;
    }
}
