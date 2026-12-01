package tn.techcert.model;

/** One question of an attempt, reduced to what grading needs. */
public record GradedQuestion(int points, boolean answered, boolean correct) {
}
