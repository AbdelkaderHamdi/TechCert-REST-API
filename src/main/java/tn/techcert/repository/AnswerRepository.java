package tn.techcert.repository;

import tn.techcert.model.GradedQuestion;

import java.sql.Connection;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;

public class AnswerRepository {

    /** Inserts the answer, or replaces the previous one for the same question. */
    public void upsert(Connection conn, long attemptId, long questionId, long optionId,
                       Instant answeredAt) throws SQLException {
        String sql = "INSERT INTO answers (attempt_id, question_id, option_id, answered_at) "
                + "VALUES (?, ?, ?, ?) "
                + "ON CONFLICT (attempt_id, question_id) "
                + "DO UPDATE SET option_id = excluded.option_id, answered_at = excluded.answered_at";
        try (PreparedStatement ps = conn.prepareStatement(sql)) {
            ps.setLong(1, attemptId);
            ps.setLong(2, questionId);
            ps.setLong(3, optionId);
            ps.setLong(4, answeredAt.toEpochMilli());
            ps.executeUpdate();
        }
    }

    public Optional<Long> findSelectedOption(Connection conn, long attemptId, long questionId)
            throws SQLException {
        String sql = "SELECT option_id FROM answers WHERE attempt_id = ? AND question_id = ?";
        try (PreparedStatement ps = conn.prepareStatement(sql)) {
            ps.setLong(1, attemptId);
            ps.setLong(2, questionId);
            try (ResultSet rs = ps.executeQuery()) {
                return rs.next() ? Optional.of(rs.getLong(1)) : Optional.empty();
            }
        }
    }

    /**
     * Grading input in one query: every question of the version with the candidate's answer
     * (if any) and whether it is correct. The answer key stays inside the database.
     */
    public List<GradedQuestion> findGradingRows(Connection conn, long attemptId, long examVersionId)
            throws SQLException {
        String sql = "SELECT q.points, a.option_id, o.is_correct "
                + "FROM questions q "
                + "LEFT JOIN answers a ON a.question_id = q.id AND a.attempt_id = ? "
                + "LEFT JOIN options o ON o.id = a.option_id "
                + "WHERE q.exam_version_id = ? ORDER BY q.position";
        List<GradedQuestion> result = new ArrayList<>();
        try (PreparedStatement ps = conn.prepareStatement(sql)) {
            ps.setLong(1, attemptId);
            ps.setLong(2, examVersionId);
            try (ResultSet rs = ps.executeQuery()) {
                while (rs.next()) {
                    int points = rs.getInt("points");
                    rs.getLong("option_id");
                    boolean answered = !rs.wasNull();
                    boolean correct = answered && rs.getInt("is_correct") == 1;
                    result.add(new GradedQuestion(points, answered, correct));
                }
            }
        }
        return result;
    }
}
