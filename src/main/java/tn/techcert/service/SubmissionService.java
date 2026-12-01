package tn.techcert.service;

import tn.techcert.config.Database;
import tn.techcert.dto.ResultDto;
import tn.techcert.exception.BadRequestException;
import tn.techcert.exception.ConflictException;
import tn.techcert.exception.DataAccessException;
import tn.techcert.exception.NotFoundException;
import tn.techcert.model.Attempt;
import tn.techcert.model.ExamVersion;
import tn.techcert.model.GradeResult;
import tn.techcert.model.SubmissionType;
import tn.techcert.repository.AnswerRepository;
import tn.techcert.repository.AttemptRepository;
import tn.techcert.repository.ExamRepository;

import java.time.Instant;
import java.util.List;
import java.util.logging.Level;
import java.util.logging.Logger;

/** Manual and automatic submission, grading, and results. */
public class SubmissionService {

    private static final Logger LOG = Logger.getLogger(SubmissionService.class.getName());

    private final AttemptRepository attempts = new AttemptRepository();
    private final ExamRepository exams = new ExamRepository();
    private final AnswerRepository answers = new AnswerRepository();

    /** Manual submission. Needs confirm = true. */
    public ResultDto submit(long attemptId, Boolean confirm) {
        Attempt attempt = load(attemptId);

        // Time is over: the system submits, no confirmation needed.
        if (attempt.isActive() && attempt.hasExpiredAt(Instant.now())) {
            finalizeAttempt(attemptId, SubmissionType.AUTO, attempt.expiresAt());
            return ResultDto.from(load(attemptId));
        }
        if (!attempt.isActive()) {
            throw new ConflictException("Attempt is already submitted");
        }
        if (!Boolean.TRUE.equals(confirm)) {
            throw new BadRequestException("Confirmation required: send {\"confirm\": true}");
        }
        if (!finalizeAttempt(attemptId, SubmissionType.MANUAL, null)) {
            throw new ConflictException("Attempt is already submitted");
        }
        return ResultDto.from(load(attemptId));
    }

    public ResultDto getResult(long attemptId) {
        Attempt attempt = expireIfNeeded(attemptId);
        if (attempt.isActive()) {
            throw new ConflictException("Attempt is not submitted yet");
        }
        return ResultDto.from(attempt);
    }

    /** Submits the attempt automatically if its time is over. Returns its up-to-date state. */
    public Attempt expireIfNeeded(long attemptId) {
        Attempt attempt = load(attemptId);
        if (attempt.isActive() && attempt.hasExpiredAt(Instant.now())) {
            finalizeAttempt(attemptId, SubmissionType.AUTO, attempt.expiresAt());
            return load(attemptId);
        }
        return attempt;
    }

    /** Submits every expired attempt. Returns how many were submitted. */
    public int expireOverdue() {
        List<Attempt> overdue = Database.read("Cannot find expired attempts",
                conn -> attempts.findExpiredActive(conn, Instant.now()));
        return finalizeAll(overdue);
    }

    /** Submits the expired attempts of one candidate, so they cannot block a new attempt. */
    public int expireOverdueForCandidate(long candidateId) {
        List<Attempt> overdue = Database.read("Cannot find expired attempts",
                conn -> attempts.findExpiredActiveByCandidate(conn, candidateId, Instant.now()));
        return finalizeAll(overdue);
    }

    private int finalizeAll(List<Attempt> overdue) {
        int count = 0;
        for (Attempt a : overdue) {
            try {
                if (finalizeAttempt(a.id(), SubmissionType.AUTO, a.expiresAt())) {
                    count++;
                }
            } catch (DataAccessException e) {
                // One failing attempt must not stop the others.
                LOG.log(Level.WARNING, "Auto-submit failed for attempt " + a.id(), e);
            }
        }
        return count;
    }

    private Attempt load(long attemptId) {
        return Database.read("Cannot read attempt " + attemptId,
                conn -> attempts.findById(conn, attemptId))
                .orElseThrow(() -> new NotFoundException("Attempt not found: " + attemptId));
    }

    /**
     * One transaction: claim the attempt, grade it, save the result.
     * Returns false when another request already submitted it.
     *
     * @param submittedAt official submission time (the expiry time for AUTO), or null to use
     *                    the moment the transaction holds the lock, so no saved answer can be
     *                    newer than the submission
     */
    private boolean finalizeAttempt(long attemptId, SubmissionType type, Instant submittedAt) {
        return Database.transaction("Cannot submit attempt " + attemptId, conn -> {
            Instant at = submittedAt != null ? submittedAt : Instant.now();
            // The claim is a write: it blocks a concurrent double submission.
            if (!attempts.claimSubmission(conn, attemptId, at, type)) {
                return false;
            }
            Attempt attempt = attempts.findById(conn, attemptId).orElseThrow();
            ExamVersion version = exams.findVersionById(conn, attempt.examVersionId()).orElseThrow();
            GradeResult grade = Grader.grade(
                    answers.findGradingRows(conn, attemptId, version.id()), version.passingScore());
            attempts.saveResult(conn, attemptId, grade);
            return true;
        });
    }
}
