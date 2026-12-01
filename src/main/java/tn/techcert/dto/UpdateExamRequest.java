package tn.techcert.dto;

/** Fields are optional. Only the ones sent are changed. */
public record UpdateExamRequest(String name, String specialty,
                                Integer durationMinutes, Integer passingScore) {
}