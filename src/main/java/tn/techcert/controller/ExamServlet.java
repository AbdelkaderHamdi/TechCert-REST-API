package tn.techcert.controller;

import jakarta.servlet.annotation.WebServlet;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import tn.techcert.exception.NotFoundException;
import tn.techcert.service.ExamService;

import java.io.IOException;

/**
 * GET /api/exams        lists the latest version of every exam
 * GET /api/exams/{id}   one exam
 */
@WebServlet("/api/exams/*")
@SuppressWarnings("serial")
public class ExamServlet extends JsonServlet {

    private final ExamService examService = new ExamService();

    @Override
    protected void doGet(HttpServletRequest req, HttpServletResponse resp) throws IOException {
        String[] s = segments(req);
        if (s.length == 0) {
            writeJson(resp, 200, examService.listExams());
        } else if (s.length == 1) {
            writeJson(resp, 200, examService.getExam(parseLong(s[0])));
        } else {
            throw new NotFoundException("Unknown path");
        }
    }
}
