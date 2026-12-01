package tn.techcert.controller;

import jakarta.servlet.annotation.WebServlet;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import tn.techcert.config.Database;
import tn.techcert.exception.DataAccessException;

import java.io.IOException;
import java.util.LinkedHashMap;
import java.util.Map;

/** GET /api/health (and the older /api/hello): reports that the API and the database work. */
@WebServlet(urlPatterns = {"/api/health", "/api/hello"})
@SuppressWarnings("serial")
public class HealthServlet extends JsonServlet {

    @Override
    protected void doGet(HttpServletRequest req, HttpServletResponse resp) throws IOException {
        Map<String, Object> body = new LinkedHashMap<>();
        try {
            body.put("status", "UP");
            body.put("message", "TechCert API is running");
            body.put("sqliteVersion", Database.sqliteVersion());
            writeJson(resp, 200, body);
        } catch (DataAccessException e) {
            log("Health check failed", e);
            body.clear();
            body.put("status", "DOWN");
            body.put("error", "Database unavailable");
            writeJson(resp, 503, body);
        }
    }
}
