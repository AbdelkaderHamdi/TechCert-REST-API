package tn.techcert.service;

import tn.techcert.config.AppConfig;
import tn.techcert.config.Database;
import tn.techcert.dto.AttemptDto;
import tn.techcert.exception.BadRequestException;
import tn.techcert.exception.ConflictException;
import tn.techcert.exception.DataAccessException;
import tn.techcert.exception.NotFoundException;
import tn.techcert.model.Attempt;
import tn.techcert.model.ExamVersion;
import tn.techcert.repository.AttemptRepository;
import tn.techcert.repository.CandidateRepository;
import tn.techcert.repository.ExamRepository;

import java.time.Duration;
import java.time.Instant;

public class AttemptService {

    private final AttemptRepository attempts = new AttemptRepository();
    private final CandidateRepository candidates = new CandidateRepository();
    private final ExamRepository exams = new ExamRepository();
    private final SubmissionService submissions = new SubmissionService();

    public AttemptDto start(Long candidateId, Long examId) {
        if (candidateId == null || candidateId <= 0) {
            throw new BadRequestException("candidateId is required");
        }
        if (examId == null || examId <= 0) {
            throw new BadRequestException("examId is required");
        }

        // An expired attempt of this candidate must not block a new one.
        submissions.expireOverdueForCandidate(candidateId);

        try {
            return Database.transaction("Cannot start attempt", conn -> {
                candidates.findById(conn, candidateId)
                        .orElseThrow(() -> new NotFoundException("Candidate not found: " + candidateId));
                ExamVersion version = exams.findLatestVersion(conn, examId)
                        .orElseThrow(() -> new NotFoundException("Exam not found: " + examId));

                if (attempts.existsForCandidateAndExam(conn, candidateId, examId)) {
                    throw new ConflictException("Candidate already has an attempt for this exam");
                }
                if (attempts.existsActiveForCandidate(conn, candidateId)) {
                    throw new ConflictException("Candidate already has an active attempt");
                }

                Instant now = Instant.now();
                long testSeconds = AppConfig.testAttemptSeconds();
                Instant expires = testSeconds > 0
                        ? now.plusSeconds(testSeconds)
                        : now.plus(Duration.ofMinutes(version.durationMinutes()));
                long id = attempts.insert(conn, candidateId, examId, version.id(), now, expires);
                Attempt created = attempts.findById(conn, id).orElseThrow();
                return AttemptDto.from(created, now);
            });
        } catch (DataAccessException e) {
            // Safety net: the database constraints stop any race the checks above missed.
            if (e.isConstraintViolation()) {
                throw new ConflictException("Attempt rules violated: one attempt per exam, one active attempt");
            }
            throw e;
        }
    }

    public AttemptDto get(long attemptId) {
        Attempt attempt = submissions.expireIfNeeded(attemptId);
        return AttemptDto.from(attempt, Instant.now());
    }
}
