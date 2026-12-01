package tn.techcert.dto;

import tn.techcert.model.Attempt;
import tn.techcert.model.AttemptStatus;

import java.time.Instant;

/** Attempt state for the candidate. Contains no answer key. */
public record AttemptDto(
        long id,
        long candidateId,
        long examId,
        long examVersionId,
        AttemptStatus status,
        Instant startedAt,
        Instant expiresAt,
        long remainingSeconds,
        Instant serverTime) {

    public static AttemptDto from(Attempt a, Instant now) {
        return new AttemptDto(a.id(), a.candidateId(), a.examId(), a.examVersionId(), a.status(),
                a.startedAt(), a.expiresAt(), a.remainingSeconds(now), now);
    }
}
