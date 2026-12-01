package tn.techcert.service;

import tn.techcert.model.GradeResult;
import tn.techcert.model.GradedQuestion;

import java.util.List;

/** Pure grading rules, no database access. */
final class Grader {

    private Grader() {
    }

    /**
     * Score (%) = earned points / total points x 100, rounded to 2 decimals.
     * The pass check uses integers only, so rounding can never change the outcome.
     */
    static GradeResult grade(List<GradedQuestion> questions, int passingScore) {
        int total = 0;
        int earned = 0;
        int correct = 0;
        int wrong = 0;
        int unanswered = 0;
        for (GradedQuestion q : questions) {
            total += q.points();
            if (!q.answered()) {
                unanswered++;
            } else if (q.correct()) {
                earned += q.points();
                correct++;
            } else {
                wrong++;
            }
        }

        double score = total == 0 ? 0 : Math.round(earned * 10000.0 / total) / 100.0;
        boolean passed = total > 0 && (long) earned * 100 >= (long) passingScore * total;
        String feedback = passed
                ? "Congratulations, you passed the exam."
                : "You did not reach the passing score of " + passingScore + "%.";
        return new GradeResult(earned, total, score, passed, correct, wrong, unanswered, feedback);
    }
}
