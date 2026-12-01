package tn.techcert.dto;

import tn.techcert.model.OptionChoice;

/** Option as the candidate sees it. There is no "correct" field on purpose. */
public record OptionDto(long id, int position, String text) {

    public static OptionDto from(OptionChoice o) {
        return new OptionDto(o.id(), o.position(), o.text());
    }
}
