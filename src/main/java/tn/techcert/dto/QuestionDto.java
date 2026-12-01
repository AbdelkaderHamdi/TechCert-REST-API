package tn.techcert.dto;

import java.util.List;

public record QuestionDto(
        long attemptId,
        int position,
        int totalQuestions,
        long questionId,
        String text,
        int points,
        List<OptionDto> options,
        Long selectedOptionId,
        long remainingSeconds) {
}