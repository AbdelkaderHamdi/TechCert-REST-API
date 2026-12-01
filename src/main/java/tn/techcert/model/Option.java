package tn.techcert.model;

/** "correct" is the answer key. Never copy it into a candidate DTO. */
public record Option(long id, long questionId, int position, String text, boolean correct) {
}