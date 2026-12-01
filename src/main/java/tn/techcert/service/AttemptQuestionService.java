package tn.techcert.service;

import tn.techcert.config.Database;
import tn.techcert.dto.AnswerSavedDto;
import tn.techcert.dto.OptionDto;
import tn.techcert.dto.QuestionDto;
import tn.techcert.exception.BadRequestException;
import tn.techcert.exception.ConflictException;
import tn.techcert.exception.NotFoundException;
import tn.techcert.model.Attempt;
import tn.techcert.model.Question;
import tn.techcert.repository.AnswerRepository;
import tn.techcert.repository.AttemptRepository;
import tn.techcert.repository.QuestionRepository;

import java.time.Instant;
import java.util.List;

/** Serves questions and saves answers for an active attempt. */
public class AttemptQuestionService {

    private final AttemptRepository attempts = new AttemptRepository();
    private final QuestionRepository questions = new QuestionRepository();
    private final AnswerRepository answers = new AnswerRepository();
    private final SubmissionService submissions = new SubmissionService();

    public QuestionDto getQuestion(long attemptId, int position) {
        Attempt attempt = submissions.expireIfNeeded(attemptId);
        Instant now = Instant.now();
        requireOpen(attempt, now);

        return Database.read("Cannot read question", conn -> {
            Question q = questions.findByPosition(conn, attempt.examVersionId(), position)
                    .orElseThrow(() -> notFound(position));
            List<OptionDto> options = questions.findChoices(conn, q.id()).stream()
                    .map(OptionDto::from)
                    .toList();
            Long selected = answers.findSelectedOption(conn, attemptId, q.id()).orElse(null);
            int total = questions.countByVersion(conn, attempt.examVersionId());
            return new QuestionDto(attemptId, q.position(), total, q.id(), q.text(),
                    q.points(), options, selected, attempt.remainingSeconds(now));
        });
    }

    public AnswerSavedDto saveAnswer(long attemptId, int position, Long optionId) {
        if (optionId == null || optionId <= 0) {
            throw new BadRequestException("optionId is required");
        }
        // Submit an expired attempt right away so the state is consistent.
        submissions.expireIfNeeded(attemptId);

        // The state check and the write share one transaction: the attempt cannot be
        // submitted in between, so no answer is ever saved after submission.
        return Database.transaction("Cannot save answer", conn -> {
            Instant now = Instant.now();
            Attempt attempt = attempts.findById(conn, attemptId)
                    .orElseThrow(() -> new NotFoundException("Attempt not found: " + attemptId));
            requireOpen(attempt, now);

            Question q = questions.findByPosition(conn, attempt.examVersionId(), position)
                    .orElseThrow(() -> notFound(position));
            if (!questions.optionBelongsToQuestion(conn, optionId, q.id())) {
                throw new BadRequestException("Option " + optionId + " does not belong to question "
                        + position);
            }

            answers.upsert(conn, attemptId, q.id(), optionId, now);
            return new AnswerSavedDto(q.position(), q.id(), optionId, attempt.remainingSeconds(now));
        });
    }

    private void requireOpen(Attempt attempt, Instant now) {
        if (!attempt.isActive()) {
            throw new ConflictException("Attempt is already submitted");
        }
        if (attempt.hasExpiredAt(now)) {
            throw new ConflictException("Attempt time has expired");
        }
    }

    private NotFoundException notFound(int position) {
        return new NotFoundException("Question not found at position " + position);
    }
}
