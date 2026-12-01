package tn.techcert.repository;

import tn.techcert.model.Option;
import tn.techcert.model.OptionChoice;
import tn.techcert.model.Question;

import java.sql.Connection;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;

public class QuestionRepository {

    private static final String SELECT_QUESTION =
            "SELECT id, exam_version_id, position, text, points FROM questions ";

    public long insertQuestion(Connection conn, long examVersionId, int position,
                               String text, int points) throws SQLException {
        return JdbcUtil.insertReturningId(conn,
                "INSERT INTO questions (exam_version_id, position, text, points) VALUES (?, ?, ?, ?)",
                examVersionId, position, text, points);
    }

    public long insertOption(Connection conn, long questionId, int position,
                             String text, boolean correct) throws SQLException {
        return JdbcUtil.insertReturningId(conn,
                "INSERT INTO options (question_id, position, text, is_correct) VALUES (?, ?, ?, ?)",
                questionId, position, text, correct ? 1 : 0);
    }

    public List<Question> findByVersion(Connection conn, long examVersionId) throws SQLException {
        String sql = SELECT_QUESTION + "WHERE exam_version_id = ? ORDER BY position";
        List<Question> result = new ArrayList<>();
        try (PreparedStatement ps = conn.prepareStatement(sql)) {
            ps.setLong(1, examVersionId);
            try (ResultSet rs = ps.executeQuery()) {
                while (rs.next()) {
                    result.add(mapQuestion(rs));
                }
            }
        }
        return result;
    }

    public Optional<Question> findByPosition(Connection conn, long examVersionId, int position)
            throws SQLException {
        String sql = SELECT_QUESTION + "WHERE exam_version_id = ? AND position = ?";
        try (PreparedStatement ps = conn.prepareStatement(sql)) {
            ps.setLong(1, examVersionId);
            ps.setInt(2, position);
            try (ResultSet rs = ps.executeQuery()) {
                return rs.next() ? Optional.of(mapQuestion(rs)) : Optional.empty();
            }
        }
    }

    public int countByVersion(Connection conn, long examVersionId) throws SQLException {
        String sql = "SELECT COUNT(*) FROM questions WHERE exam_version_id = ?";
        try (PreparedStatement ps = conn.prepareStatement(sql)) {
            ps.setLong(1, examVersionId);
            try (ResultSet rs = ps.executeQuery()) {
                return rs.next() ? rs.getInt(1) : 0;
            }
        }
    }

    /** Options of one question without the answer key (is_correct is not even read). */
    public List<OptionChoice> findChoices(Connection conn, long questionId) throws SQLException {
        String sql = "SELECT id, position, text FROM options WHERE question_id = ? ORDER BY position";
        List<OptionChoice> result = new ArrayList<>();
        try (PreparedStatement ps = conn.prepareStatement(sql)) {
            ps.setLong(1, questionId);
            try (ResultSet rs = ps.executeQuery()) {
                while (rs.next()) {
                    result.add(new OptionChoice(rs.getLong("id"), rs.getInt("position"),
                            rs.getString("text")));
                }
            }
        }
        return result;
    }

    public boolean optionBelongsToQuestion(Connection conn, long optionId, long questionId)
            throws SQLException {
        String sql = "SELECT 1 FROM options WHERE id = ? AND question_id = ?";
        try (PreparedStatement ps = conn.prepareStatement(sql)) {
            ps.setLong(1, optionId);
            ps.setLong(2, questionId);
            try (ResultSet rs = ps.executeQuery()) {
                return rs.next();
            }
        }
    }

    /** All options of an exam version, including the answer key. For server use only (copying). */
    public List<Option> findOptionsByVersion(Connection conn, long examVersionId) throws SQLException {
        String sql = "SELECT o.id, o.question_id, o.position, o.text, o.is_correct "
                + "FROM options o JOIN questions q ON q.id = o.question_id "
                + "WHERE q.exam_version_id = ? ORDER BY q.position, o.position";
        List<Option> result = new ArrayList<>();
        try (PreparedStatement ps = conn.prepareStatement(sql)) {
            ps.setLong(1, examVersionId);
            try (ResultSet rs = ps.executeQuery()) {
                while (rs.next()) {
                    result.add(new Option(
                            rs.getLong("id"),
                            rs.getLong("question_id"),
                            rs.getInt("position"),
                            rs.getString("text"),
                            rs.getInt("is_correct") == 1));
                }
            }
        }
        return result;
    }

    private Question mapQuestion(ResultSet rs) throws SQLException {
        return new Question(
                rs.getLong("id"),
                rs.getLong("exam_version_id"),
                rs.getInt("position"),
                rs.getString("text"),
                rs.getInt("points"));
    }
}
