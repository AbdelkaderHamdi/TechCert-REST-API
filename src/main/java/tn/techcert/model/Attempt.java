package tn.techcert.model;

import java.time.Duration;
import java.time.Instant;

public record Attempt(
        long id,
        long candidateId,
        long examId,
        long examVersionId,
        AttemptStatus status,
        Instant startedAt,
        Instant expiresAt,
        Instant submittedAt,
        SubmissionType submissionType,
        Integer earnedPoints,
        Integer totalPoints,
        Double scorePercent,
        Boolean passed,
        Integer correctCount,
        Integer wrongCount,
        Integer unansweredCount,
        String feedback) {

    public boolean isActive() {
        return status == AttemptStatus.IN_PROGRESS;
    }

    public boolean hasExpiredAt(Instant now) {
        return !now.isBefore(expiresAt);
    }

    /** Seconds left, never negative. Zero once the attempt is submitted. */
    public long remainingSeconds(Instant now) {
        return isActive() ? Math.max(0, Duration.between(now, expiresAt).getSeconds()) : 0;
    }
}
