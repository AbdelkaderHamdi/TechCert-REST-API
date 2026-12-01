package tn.techcert.dto;

import tn.techcert.model.Attempt;
import tn.techcert.model.AttemptStatus;
import tn.techcert.model.SubmissionType;

import java.time.Instant;

/** Result shown to the candidate. It never contains the correct answers. */
public record ResultDto(
        long attemptId,
        long examId,
        AttemptStatus status,
        SubmissionType submissionType,
        Instant submittedAt,
        double scorePercent,
        String result,
        int earnedPoints,
        int totalPoints,
        int correctCount,
        int wrongCount,
        int unansweredCount,
        String feedback) {

    public static ResultDto from(Attempt a) {
        return new ResultDto(
                a.id(),
                a.examId(),
                a.status(),
                a.submissionType(),
                a.submittedAt(),
                a.scorePercent(),
                a.passed() ? "PASS" : "FAIL",
                a.earnedPoints(),
                a.totalPoints(),
                a.correctCount(),
                a.wrongCount(),
                a.unansweredCount(),
                a.feedback());
    }
}