package tn.techcert.controller;

import jakarta.servlet.RequestDispatcher;
import jakarta.servlet.annotation.WebServlet;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import tn.techcert.dto.ErrorResponse;

import java.io.IOException;

/**
 * Turns container errors (unknown URL, unsupported HTTP method, ...) into the same JSON
 * format as every other error. Wired through the error-page entries in web.xml.
 */
@WebServlet("/_error")
@SuppressWarnings("serial")
public class ErrorServlet extends JsonServlet {

    @Override
    protected void service(HttpServletRequest req, HttpServletResponse resp) throws IOException {
        Object code = req.getAttribute(RequestDispatcher.ERROR_STATUS_CODE);
        int status = code instanceof Integer i ? i : 404; // called directly: nothing to show

        String message = switch (status) {
            case 400 -> "Bad request";
            case 404 -> "Resource not found";
            case 405 -> "Method not allowed";
            default -> "Internal server error";
        };
        writeJson(resp, status, new ErrorResponse(status, message));
    }
}
