package tn.techcert.model;

public record Question(long id, long examVersionId, int position, String text, int points) {
}