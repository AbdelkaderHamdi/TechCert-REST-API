package tn.techcert.controller;

import jakarta.servlet.Filter;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.ServletRequest;
import jakarta.servlet.ServletResponse;
import jakarta.servlet.annotation.WebFilter;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import tn.techcert.config.AppConfig;
import tn.techcert.config.JsonConfig;
import tn.techcert.dto.ErrorResponse;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;

/** Protects every /api/admin/* endpoint with the X-API-Key header. */
@WebFilter("/api/admin/*")
public class AdminApiKeyFilter implements Filter {

    @Override
    public void doFilter(ServletRequest request, ServletResponse response, FilterChain chain)
            throws IOException, ServletException {
        HttpServletRequest req = (HttpServletRequest) request;
        HttpServletResponse resp = (HttpServletResponse) response;

        String expected = AppConfig.adminApiKey();
        String given = req.getHeader("X-API-Key");

        if (expected == null || given == null || !sameKey(expected, given)) {
            resp.setStatus(HttpServletResponse.SC_UNAUTHORIZED);
            resp.setContentType("application/json");
            resp.setCharacterEncoding("UTF-8");
            resp.setHeader("Cache-Control", "no-store");
            resp.setHeader("WWW-Authenticate", "ApiKey realm=\"techcert-admin\"");
            JsonConfig.mapper().writeValue(resp.getWriter(),
                    new ErrorResponse(401, "Missing or invalid API key"));
            return;
        }
        chain.doFilter(request, response);
    }

    /** Constant-time comparison. Hashing first hides even the length of the real key. */
    private static boolean sameKey(String expected, String given) {
        return MessageDigest.isEqual(sha256(expected), sha256(given));
    }

    private static byte[] sha256(String value) {
        try {
            return MessageDigest.getInstance("SHA-256").digest(value.getBytes(StandardCharsets.UTF_8));
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException("SHA-256 is required by the Java platform", e);
        }
    }
}
