package tn.techcert.service;

import tn.techcert.config.Database;
import tn.techcert.dto.ExamVersionDto;
import tn.techcert.dto.UpdateExamRequest;
import tn.techcert.exception.BadRequestException;
import tn.techcert.exception.ConflictException;
import tn.techcert.exception.DataAccessException;
import tn.techcert.exception.NotFoundException;
import tn.techcert.model.ExamVersion;
import tn.techcert.model.Option;
import tn.techcert.model.Question;
import tn.techcert.repository.ExamRepository;
import tn.techcert.repository.QuestionRepository;

import java.sql.Connection;
import java.sql.SQLException;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

/** Admin operations on exams. Every change creates a new version. */
public class AdminExamService {

    private static final int MAX_TEXT_LENGTH = 200;

    private final ExamRepository exams = new ExamRepository();
    private final QuestionRepository questions = new QuestionRepository();

    public ExamVersionDto update(long examId, UpdateExamRequest req) {
        String name = clean(req.name(), "name");
        String specialty = clean(req.specialty(), "specialty");
        if (req.durationMinutes() != null
                && (req.durationMinutes() < 1 || req.durationMinutes() > 600)) {
            throw new BadRequestException("durationMinutes must be between 1 and 600");
        }
        if (req.passingScore() != null
                && (req.passingScore() < 1 || req.passingScore() > 100)) {
            throw new BadRequestException("passingScore must be between 1 and 100");
        }

        try {
            return Database.transaction("Cannot update exam " + examId, conn -> {
                ExamVersion latest = exams.findLatestVersion(conn, examId)
                        .orElseThrow(() -> new NotFoundException("Exam not found: " + examId));

                String newName = name != null ? name : latest.name();
                String newSpecialty = specialty != null ? specialty : latest.specialty();
                int newDuration = req.durationMinutes() != null
                        ? req.durationMinutes() : latest.durationMinutes();
                int newPassing = req.passingScore() != null
                        ? req.passingScore() : latest.passingScore();

                if (newName.equals(latest.name()) && newSpecialty.equals(latest.specialty())
                        && newDuration == latest.durationMinutes()
                        && newPassing == latest.passingScore()) {
                    throw new BadRequestException("No changes: send at least one different value");
                }

                long newVersionId = exams.insertVersion(conn, examId, latest.versionNumber() + 1,
                        newName, newSpecialty, newDuration, newPassing);
                int copied = copyQuestions(conn, latest.id(), newVersionId);

                ExamVersion created = exams.findVersionById(conn, newVersionId).orElseThrow();
                return ExamVersionDto.from(created, copied);
            });
        } catch (DataAccessException e) {
            if (e.isConstraintViolation()) {
                throw new ConflictException("Exam was modified at the same time, please retry");
            }
            throw e;
        }
    }

    public List<ExamVersionDto> listVersions(long examId) {
        return Database.read("Cannot list versions of exam " + examId, conn -> {
            List<ExamVersion> versions = exams.findVersions(conn, examId);
            if (versions.isEmpty()) {
                throw new NotFoundException("Exam not found: " + examId);
            }
            // Plain loop: the lambda form cannot throw SQLException.
            List<ExamVersionDto> result = new ArrayList<>();
            for (ExamVersion v : versions) {
                result.add(ExamVersionDto.from(v, questions.countByVersion(conn, v.id())));
            }
            return result;
        });
    }

    /** Copies questions and options (with the answer key) to the new version. */
    private int copyQuestions(Connection conn, long fromVersionId, long toVersionId)
            throws SQLException {
        List<Question> oldQuestions = questions.findByVersion(conn, fromVersionId);
        Map<Long, List<Option>> optionsByQuestion = questions.findOptionsByVersion(conn, fromVersionId)
                .stream()
                .collect(Collectors.groupingBy(Option::questionId));

        for (Question q : oldQuestions) {
            long newQuestionId = questions.insertQuestion(conn, toVersionId, q.position(),
                    q.text(), q.points());
            for (Option o : optionsByQuestion.getOrDefault(q.id(), List.of())) {
                questions.insertOption(conn, newQuestionId, o.position(), o.text(), o.correct());
            }
        }
        return oldQuestions.size();
    }

    private String clean(String value, String field) {
        if (value == null) {
            return null;
        }
        String trimmed = value.trim();
        if (trimmed.isEmpty() || trimmed.length() > MAX_TEXT_LENGTH) {
            throw new BadRequestException(field + " must be 1 to " + MAX_TEXT_LENGTH + " characters");
        }
        return trimmed;
    }
}
