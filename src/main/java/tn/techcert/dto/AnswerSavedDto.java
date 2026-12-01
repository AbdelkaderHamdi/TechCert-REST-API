package tn.techcert.dto;

public record AnswerSavedDto(int position, long questionId, long optionId, long remainingSeconds) {
}