package tn.techcert.dto;

import tn.techcert.model.ExamVersion;

import java.time.Instant;

/** Admin view of one exam version. */
public record ExamVersionDto(long examId, long versionId, int versionNumber, String name,
                             String specialty, int durationMinutes, int passingScore,
                             int questionCount, Instant createdAt) {

    public static ExamVersionDto from(ExamVersion v, int questionCount) {
        return new ExamVersionDto(v.examId(), v.id(), v.versionNumber(), v.name(), v.specialty(),
                v.durationMinutes(), v.passingScore(), questionCount, v.createdAt());
    }
}