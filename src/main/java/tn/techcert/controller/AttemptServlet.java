package tn.techcert.controller;

import jakarta.servlet.annotation.WebServlet;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import tn.techcert.dto.SaveAnswerRequest;
import tn.techcert.dto.StartAttemptRequest;
import tn.techcert.dto.SubmitRequest;
import tn.techcert.exception.NotFoundException;
import tn.techcert.service.AttemptQuestionService;
import tn.techcert.service.AttemptService;
import tn.techcert.service.SubmissionService;

import java.io.IOException;

/**
 * POST /api/attempts
 * GET  /api/attempts/{id}
 * GET  /api/attempts/{id}/questions/{position}
 * PUT  /api/attempts/{id}/questions/{position}/answer
 * POST /api/attempts/{id}/submit
 * GET  /api/attempts/{id}/result
 */
@WebServlet("/api/attempts/*")
@SuppressWarnings("serial")
public class AttemptServlet extends JsonServlet {

    private final AttemptService attemptService = new AttemptService();
    private final AttemptQuestionService questionService = new AttemptQuestionService();
    private final SubmissionService submissionService = new SubmissionService();

    @Override
    protected void doPost(HttpServletRequest req, HttpServletResponse resp) throws IOException {
        String[] s = segments(req);
        if (s.length == 0) {
            StartAttemptRequest body = readBody(req, StartAttemptRequest.class);
            writeJson(resp, 201, attemptService.start(body.candidateId(), body.examId()));
        } else if (s.length == 2 && s[1].equals("submit")) {
            SubmitRequest body = readBody(req, SubmitRequest.class);
            writeJson(resp, 200, submissionService.submit(parseLong(s[0]), body.confirm()));
        } else {
            throw new NotFoundException("Unknown path");
        }
    }

    @Override
    protected void doGet(HttpServletRequest req, HttpServletResponse resp) throws IOException {
        String[] s = segments(req);
        if (s.length == 1) {
            writeJson(resp, 200, attemptService.get(parseLong(s[0])));
        } else if (s.length == 3 && s[1].equals("questions")) {
            writeJson(resp, 200, questionService.getQuestion(parseLong(s[0]), parseInt(s[2])));
        } else if (s.length == 2 && s[1].equals("result")) {
            writeJson(resp, 200, submissionService.getResult(parseLong(s[0])));
        } else {
            throw new NotFoundException("Unknown path");
        }
    }

    @Override
    protected void doPut(HttpServletRequest req, HttpServletResponse resp) throws IOException {
        String[] s = segments(req);
        if (s.length == 4 && s[1].equals("questions") && s[3].equals("answer")) {
            SaveAnswerRequest body = readBody(req, SaveAnswerRequest.class);
            writeJson(resp, 200,
                    questionService.saveAnswer(parseLong(s[0]), parseInt(s[2]), body.optionId()));
        } else {
            throw new NotFoundException("Unknown path");
        }
    }
}
