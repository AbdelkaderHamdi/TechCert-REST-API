package tn.techcert.config;

import jakarta.servlet.ServletContext;
import jakarta.servlet.ServletContextEvent;
import jakarta.servlet.ServletContextListener;
import jakarta.servlet.annotation.WebListener;
import tn.techcert.service.SubmissionService;

import java.util.concurrent.Executors;
import java.util.concurrent.ScheduledExecutorService;
import java.util.concurrent.TimeUnit;

/** Prepares the database and runs the expiry check while the application is up. */
@WebListener
public class AppContextListener implements ServletContextListener {

    private static final int MIN_RECOMMENDED_KEY_LENGTH = 16;
    private static final int EXPIRY_CHECK_SECONDS = 10;

    private ScheduledExecutorService scheduler;

    @Override
    public void contextInitialized(ServletContextEvent event) {
        ServletContext ctx = event.getServletContext();
        try {
            int tables = SchemaInitializer.initialize();
            ctx.log("TechCert database ready: " + tables + " tables");
            ctx.log("TechCert seed data: " + DataSeeder.seedIfEmpty());
        } catch (Exception e) {
            // Fail the deployment so the problem is visible.
            throw new IllegalStateException("Database initialization failed", e);
        }

        warnAboutConfiguration(ctx);
        startExpiryCheck(ctx);
    }

    @Override
    public void contextDestroyed(ServletContextEvent event) {
        if (scheduler != null) {
            scheduler.shutdownNow();
        }
    }

    private void warnAboutConfiguration(ServletContext ctx) {
        String key = AppConfig.adminApiKey();
        if (key == null) {
            ctx.log("WARNING: TECHCERT_ADMIN_API_KEY is not set: every admin call will return 401");
        } else if (key.length() < MIN_RECOMMENDED_KEY_LENGTH) {
            ctx.log("WARNING: the admin API key is shorter than " + MIN_RECOMMENDED_KEY_LENGTH
                    + " characters, use a long random value");
        }
        if (AppConfig.testAttemptSeconds() > 0) {
            ctx.log("WARNING: TECHCERT_TEST_ATTEMPT_SECONDS is set (" + AppConfig.testAttemptSeconds()
                    + "s). Attempts do NOT last the exam duration. Unset it outside tests");
        }
    }

    /** Submits attempts whose time is over, even when the candidate never calls the API again. */
    private void startExpiryCheck(ServletContext ctx) {
        SubmissionService submissions = new SubmissionService();
        scheduler = Executors.newSingleThreadScheduledExecutor(r -> {
            Thread t = new Thread(r, "techcert-expiry-check");
            t.setDaemon(true);
            return t;
        });
        scheduler.scheduleWithFixedDelay(() -> {
            try {
                int n = submissions.expireOverdue();
                if (n > 0) {
                    ctx.log("TechCert auto-submitted " + n + " expired attempt(s)");
                }
            } catch (RuntimeException e) {
                ctx.log("TechCert expiry check failed", e);
            }
        }, 5, EXPIRY_CHECK_SECONDS, TimeUnit.SECONDS);
        ctx.log("TechCert expiry check started (every " + EXPIRY_CHECK_SECONDS + " seconds)");
    }
}
