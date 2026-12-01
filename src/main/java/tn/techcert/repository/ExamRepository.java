package tn.techcert.repository;

import tn.techcert.model.ExamVersion;

import java.sql.Connection;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;

public class ExamRepository {

    private static final String SELECT_VERSION =
            "SELECT id, exam_id, version_number, name, specialty, duration_minutes, "
                    + "passing_score, created_at FROM exam_versions v ";

    private static final String LATEST_FILTER =
            "(v.version_number = (SELECT MAX(version_number) FROM exam_versions "
                    + "WHERE exam_id = v.exam_id))";

    public long insertExam(Connection conn) throws SQLException {
        return JdbcUtil.insertReturningId(conn, "INSERT INTO exams DEFAULT VALUES");
    }

    public long insertVersion(Connection conn, long examId, int versionNumber, String name,
                              String specialty, int durationMinutes, int passingScore) throws SQLException {
        return JdbcUtil.insertReturningId(conn,
                "INSERT INTO exam_versions "
                        + "(exam_id, version_number, name, specialty, duration_minutes, passing_score) "
                        + "VALUES (?, ?, ?, ?, ?, ?)",
                examId, versionNumber, name, specialty, durationMinutes, passingScore);
    }

    /** Latest version of every exam. */
    public List<ExamVersion> findLatestVersions(Connection conn) throws SQLException {
        String sql = SELECT_VERSION + "WHERE " + LATEST_FILTER + " ORDER BY name";
        List<ExamVersion> result = new ArrayList<>();
        try (PreparedStatement ps = conn.prepareStatement(sql);
             ResultSet rs = ps.executeQuery()) {
            while (rs.next()) {
                result.add(map(rs));
            }
        }
        return result;
    }

    public Optional<ExamVersion> findLatestVersion(Connection conn, long examId) throws SQLException {
        String sql = SELECT_VERSION + "WHERE v.exam_id = ? AND " + LATEST_FILTER;
        try (PreparedStatement ps = conn.prepareStatement(sql)) {
            ps.setLong(1, examId);
            try (ResultSet rs = ps.executeQuery()) {
                return rs.next() ? Optional.of(map(rs)) : Optional.empty();
            }
        }
    }

    public Optional<ExamVersion> findVersionById(Connection conn, long versionId) throws SQLException {
        String sql = SELECT_VERSION + "WHERE v.id = ?";
        try (PreparedStatement ps = conn.prepareStatement(sql)) {
            ps.setLong(1, versionId);
            try (ResultSet rs = ps.executeQuery()) {
                return rs.next() ? Optional.of(map(rs)) : Optional.empty();
            }
        }
    }

    /** All versions of one exam, oldest first. */
    public List<ExamVersion> findVersions(Connection conn, long examId) throws SQLException {
        String sql = SELECT_VERSION + "WHERE v.exam_id = ? ORDER BY v.version_number";
        List<ExamVersion> result = new ArrayList<>();
        try (PreparedStatement ps = conn.prepareStatement(sql)) {
            ps.setLong(1, examId);
            try (ResultSet rs = ps.executeQuery()) {
                while (rs.next()) {
                    result.add(map(rs));
                }
            }
        }
        return result;
    }

    private ExamVersion map(ResultSet rs) throws SQLException {
        return new ExamVersion(
                rs.getLong("id"),
                rs.getLong("exam_id"),
                rs.getInt("version_number"),
                rs.getString("name"),
                rs.getString("specialty"),
                rs.getInt("duration_minutes"),
                rs.getInt("passing_score"),
                Instant.ofEpochMilli(rs.getLong("created_at")));
    }
}