package tn.techcert.model;

import java.time.Instant;

public record ExamVersion(
        long id,
        long examId,
        int versionNumber,
        String name,
        String specialty,
        int durationMinutes,
        int passingScore,
        Instant createdAt) {
}