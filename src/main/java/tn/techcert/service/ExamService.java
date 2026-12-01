package tn.techcert.service;

import tn.techcert.config.Database;
import tn.techcert.dto.ExamSummaryDto;
import tn.techcert.exception.NotFoundException;
import tn.techcert.repository.ExamRepository;

import java.util.List;

public class ExamService {

    private final ExamRepository examRepository = new ExamRepository();

    /** Latest version of every exam. */
    public List<ExamSummaryDto> listExams() {
        return Database.read("Cannot list exams", conn ->
                examRepository.findLatestVersions(conn).stream()
                        .map(ExamSummaryDto::from)
                        .toList());
    }

    public ExamSummaryDto getExam(long examId) {
        return Database.read("Cannot read exam " + examId, conn ->
                examRepository.findLatestVersion(conn, examId)
                        .map(ExamSummaryDto::from)
                        .orElseThrow(() -> new NotFoundException("Exam not found: " + examId)));
    }
}
