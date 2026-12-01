package tn.techcert.dto;

import tn.techcert.model.ExamVersion;

/** What a candidate may see before starting an exam. */
public record ExamSummaryDto(long id, String name, String specialty,
                             int durationMinutes, int passingScore) {

    public static ExamSummaryDto from(ExamVersion v) {
        return new ExamSummaryDto(v.examId(), v.name(), v.specialty(),
                v.durationMinutes(), v.passingScore());
    }
}