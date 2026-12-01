package tn.techcert.model;

/** An answer option as a candidate may see it. It has no answer key on purpose. */
public record OptionChoice(long id, int position, String text) {
}
