package tn.techcert.config;

import org.sqlite.SQLiteConfig;
import tn.techcert.exception.DataAccessException;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.sql.Connection;
import java.sql.DriverManager;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Statement;

/**
 * Creates SQLite connections and runs units of work.
 * Transactions start with BEGIN IMMEDIATE: the write lock is taken up front, so
 * "check then insert" sequences cannot interleave and the busy timeout applies.
 */
public final class Database {

    /** A piece of JDBC work that runs on one connection. */
    @FunctionalInterface
    public interface SqlWork<T> {
        T apply(Connection conn) throws SQLException;
    }

    private static final Object DIR_LOCK = new Object();
    private static volatile boolean dirReady;

    static {
        try {
            Class.forName("org.sqlite.JDBC");
        } catch (ClassNotFoundException e) {
            throw new ExceptionInInitializerError(e);
        }
    }

    private Database() {
    }

    /** Opens a connection. The caller must close it. */
    public static Connection getConnection() throws SQLException {
        Path path = AppConfig.dbPath().toAbsolutePath();
        ensureFolder(path);

        SQLiteConfig config = new SQLiteConfig();
        config.enforceForeignKeys(true);
        config.setBusyTimeout(5000);
        config.setSynchronous(SQLiteConfig.SynchronousMode.NORMAL);
        config.setTransactionMode(SQLiteConfig.TransactionMode.IMMEDIATE);

        return DriverManager.getConnection("jdbc:sqlite:" + path, config.toProperties());
    }

    /** Runs read-only work on a short-lived connection. */
    public static <T> T read(String errorMessage, SqlWork<T> work) {
        try (Connection conn = getConnection()) {
            return work.apply(conn);
        } catch (SQLException e) {
            throw new DataAccessException(errorMessage, e);
        }
    }

    /** Runs work in one transaction: commit on success, rollback on any exception. */
    public static <T> T transaction(String errorMessage, SqlWork<T> work) {
        try (Connection conn = getConnection()) {
            conn.setAutoCommit(false);
            try {
                T result = work.apply(conn);
                conn.commit();
                return result;
            } catch (SQLException | RuntimeException e) {
                try {
                    conn.rollback();
                } catch (SQLException rollbackError) {
                    e.addSuppressed(rollbackError);
                }
                throw e;
            }
        } catch (SQLException e) {
            throw new DataAccessException(errorMessage, e);
        }
    }

    /** WAL is stored in the database file, so it is set once at startup, not on every connection. */
    public static void enableWal() throws SQLException {
        try (Connection conn = getConnection(); Statement st = conn.createStatement()) {
            st.execute("PRAGMA journal_mode = WAL");
        }
    }

    /** Simple check that the database works. */
    public static String sqliteVersion() {
        return read("Cannot query SQLite version", conn -> {
            try (Statement st = conn.createStatement();
                 ResultSet rs = st.executeQuery("SELECT sqlite_version()")) {
                return rs.next() ? rs.getString(1) : "unknown";
            }
        });
    }

    private static void ensureFolder(Path dbFile) throws SQLException {
        if (dirReady) {
            return;
        }
        synchronized (DIR_LOCK) {
            if (!dirReady) {
                try {
                    Files.createDirectories(dbFile.getParent());
                } catch (IOException e) {
                    throw new SQLException("Cannot create database folder: " + dbFile.getParent(), e);
                }
                dirReady = true;
            }
        }
    }
}
