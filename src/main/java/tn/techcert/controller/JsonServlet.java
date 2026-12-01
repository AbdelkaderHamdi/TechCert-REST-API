package tn.techcert.controller;

import com.fasterxml.jackson.core.JsonProcessingException;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServlet;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import tn.techcert.config.JsonConfig;
import tn.techcert.dto.ErrorResponse;
import tn.techcert.exception.ApiException;
import tn.techcert.exception.BadRequestException;
import tn.techcert.exception.DataAccessException;

import java.io.IOException;

/** Base servlet: JSON input and output, and one place that turns exceptions into JSON errors. */
@SuppressWarnings("serial") // servlets are never serialized
public abstract class JsonServlet extends HttpServlet {

    private static final int MAX_BODY_BYTES = 16 * 1024;

    @Override
    protected void service(HttpServletRequest req, HttpServletResponse resp)
            throws ServletException, IOException {
        try {
            super.service(req, resp);
        } catch (ApiException e) {
            writeError(resp, e.getStatus(), e.getMessage());
        } catch (DataAccessException e) {
            if (e.isBusy()) {
                resp.setHeader("Retry-After", "1");
                writeError(resp, 503, "Service temporarily busy, please retry");
            } else {
                log("Database error", e);
                writeError(resp, 500, "Internal server error");
            }
        } catch (RuntimeException e) {
            log("Unexpected error", e);
            writeError(resp, 500, "Internal server error");
        }
    }

    private void writeError(HttpServletResponse resp, int status, String message) throws IOException {
        if (!resp.isCommitted()) {
            writeJson(resp, status, new ErrorResponse(status, message));
        }
    }

    protected void writeJson(HttpServletResponse resp, int status, Object body) throws IOException {
        resp.setStatus(status);
        resp.setContentType("application/json");
        resp.setCharacterEncoding("UTF-8");
        // Timers and results must never be cached by a browser or proxy.
        resp.setHeader("Cache-Control", "no-store");
        resp.setHeader("X-Content-Type-Options", "nosniff");
        JsonConfig.mapper().writeValue(resp.getWriter(), body);
    }

    /** Reads and validates a JSON body (max 16 KB). */
    protected <T> T readBody(HttpServletRequest req, Class<T> type) throws IOException {
        if (req.getContentLengthLong() > MAX_BODY_BYTES) {
            throw new ApiException(413, "Request body too large");
        }
        byte[] data = req.getInputStream().readNBytes(MAX_BODY_BYTES + 1);
        if (data.length > MAX_BODY_BYTES) {
            throw new ApiException(413, "Request body too large");
        }
        if (data.length == 0) {
            throw new BadRequestException("Request body is required");
        }
        try {
            T body = JsonConfig.mapper().readValue(data, type);
            if (body == null) {
                throw new BadRequestException("Request body is required");
            }
            return body;
        } catch (JsonProcessingException e) {
            throw new BadRequestException("Invalid JSON body");
        }
    }

    /** Path after the servlet mapping, split into segments. "/5/result" gives ["5", "result"]. */
    protected String[] segments(HttpServletRequest req) {
        String path = req.getPathInfo();
        if (path == null || path.equals("/")) {
            return new String[0];
        }
        return path.substring(1).split("/");
    }

    protected long parseLong(String value) {
        try {
            return Long.parseLong(value);
        } catch (NumberFormatException e) {
            throw new BadRequestException("Invalid number: " + value);
        }
    }

    /** Strict int parsing: a value outside the int range is rejected, never truncated. */
    protected int parseInt(String value) {
        try {
            return Integer.parseInt(value);
        } catch (NumberFormatException e) {
            throw new BadRequestException("Invalid number: " + value);
        }
    }
}
