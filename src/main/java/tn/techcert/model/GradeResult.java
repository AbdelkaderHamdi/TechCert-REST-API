package tn.techcert.model;

/** Outcome of grading one attempt. */
public record GradeResult(
        int earnedPoints,
        int totalPoints,
        double scorePercent,
        boolean passed,
        int correctCount,
        int wrongCount,
        int unansweredCount,
        String feedback) {
}
