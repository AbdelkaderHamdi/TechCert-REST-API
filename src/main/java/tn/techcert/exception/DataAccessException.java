package tn.techcert.exception;

import java.sql.SQLException;

/** Wraps SQLException so services do not leak JDBC details. Becomes HTTP 500 (or 503 when busy). */
public class DataAccessException extends RuntimeException {

    private static final long serialVersionUID = 1L;

    public DataAccessException(String message, Throwable cause) {
        super(message, cause);
    }

    /** True when a UNIQUE / FOREIGN KEY / CHECK constraint was violated. */
    public boolean isConstraintViolation() {
        SQLException sql = sqlCause();
        return sql != null && sql.getMessage() != null && sql.getMessage().contains("SQLITE_CONSTRAINT");
    }

    /** True when SQLite could not get the lock in time (temporary condition). */
    public boolean isBusy() {
        SQLException sql = sqlCause();
        if (sql == null || sql.getMessage() == null) {
            return false;
        }
        String m = sql.getMessage();
        return m.contains("SQLITE_BUSY") || m.contains("SQLITE_LOCKED") || m.contains("database is locked");
    }

    private SQLException sqlCause() {
        for (Throwable t = getCause(); t != null; t = t.getCause()) {
            if (t instanceof SQLException sql) {
                return sql;
            }
        }
        return null;
    }
}
