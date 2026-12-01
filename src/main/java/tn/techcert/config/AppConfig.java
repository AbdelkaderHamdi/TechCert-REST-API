package tn.techcert.config;

import java.nio.file.Path;
import java.nio.file.Paths;

/** Reads settings from environment variables. No secrets in source code. */
public final class AppConfig {

    private static final String ENV_DB_PATH = "TECHCERT_DB_PATH";
    private static final String ENV_TEST_SECONDS = "TECHCERT_TEST_ATTEMPT_SECONDS";
    private static final String ENV_ADMIN_KEY = "TECHCERT_ADMIN_API_KEY";

    private AppConfig() {
    }

    /** SQLite file path. Default: %USERPROFILE%\techcert\techcert.db */
    public static Path dbPath() {
        String value = System.getenv(ENV_DB_PATH);
        if (value != null && !value.isBlank()) {
            return Paths.get(value.trim());
        }
        return Paths.get(System.getProperty("user.home"), "techcert", "techcert.db");
    }

    /**
     * TEST ONLY. When set, attempts last this many seconds instead of the exam duration.
     * Returns 0 when not set.
     */
    public static long testAttemptSeconds() {
        String value = System.getenv(ENV_TEST_SECONDS);
        if (value == null || value.isBlank()) {
            return 0;
        }
        try {
            return Math.max(0, Long.parseLong(value.trim()));
        } catch (NumberFormatException e) {
            return 0;
        }
    }

    /** Admin API key, or null when not configured. */
    public static String adminApiKey() {
        String value = System.getenv(ENV_ADMIN_KEY);
        return (value == null || value.isBlank()) ? null : value.trim();
    }
}