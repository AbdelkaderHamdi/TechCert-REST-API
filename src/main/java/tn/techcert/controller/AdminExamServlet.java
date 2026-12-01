package tn.techcert.controller;

import jakarta.servlet.annotation.WebServlet;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import tn.techcert.dto.UpdateExamRequest;
import tn.techcert.exception.NotFoundException;
import tn.techcert.service.AdminExamService;

import java.io.IOException;

/**
 * PUT /api/admin/exams/{id}           creates a new version
 * GET /api/admin/exams/{id}/versions  lists versions
 * The API key is checked by AdminApiKeyFilter.
 */
@WebServlet("/api/admin/exams/*")
@SuppressWarnings("serial")
public class AdminExamServlet extends JsonServlet {

    private final AdminExamService adminService = new AdminExamService();

    @Override
    protected void doPut(HttpServletRequest req, HttpServletResponse resp) throws IOException {
        String[] s = segments(req);
        if (s.length != 1) {
            throw new NotFoundException("Unknown path");
        }
        UpdateExamRequest body = readBody(req, UpdateExamRequest.class);
        writeJson(resp, 201, adminService.update(parseLong(s[0]), body));
    }

    @Override
    protected void doGet(HttpServletRequest req, HttpServletResponse resp) throws IOException {
        String[] s = segments(req);
        if (s.length == 2 && s[1].equals("versions")) {
            writeJson(resp, 200, adminService.listVersions(parseLong(s[0])));
        } else {
            throw new NotFoundException("Unknown path");
        }
    }
}
