package tn.techcert.config;

import tn.techcert.repository.CandidateRepository;
import tn.techcert.repository.ExamRepository;
import tn.techcert.repository.QuestionRepository;

import java.sql.Connection;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Statement;
import java.util.List;

/** Preloads sample exams, questions and candidates when the database is empty. */
public final class DataSeeder {

    private static final int DURATION_MINUTES = 30;
    private static final int PASSING_SCORE = 80;

    private static final ExamRepository EXAMS = new ExamRepository();
    private static final QuestionRepository QUESTIONS = new QuestionRepository();
    private static final CandidateRepository CANDIDATES = new CandidateRepository();

    /** options: the answer texts. correctIndex: 0-based index of the right one. */
    private record Q(String text, int points, int correctIndex, List<String> options) {
    }

    private record ExamSeed(String name, String specialty, List<Q> questions) {
    }

    private static final List<ExamSeed> SEEDS = List.of(
            new ExamSeed("Java Fundamentals", "Java", List.of(
                    new Q("Which keyword prevents a class from being subclassed?", 1, 0,
                            List.of("final", "static", "abstract", "private")),
                    new Q("What is the default value of an int field in a class?", 1, 1,
                            List.of("null", "0", "1", "undefined")),
                    new Q("Which collection does not allow duplicate elements?", 2, 2,
                            List.of("List", "ArrayList", "Set", "LinkedList")),
                    new Q("Which statement about String in Java is true?", 2, 3,
                            List.of("Strings are mutable", "Strings are primitive types",
                                    "Strings cannot be compared", "Strings are immutable")),
                    new Q("Which is the correct signature of the Java entry point?", 3, 0,
                            List.of("public static void main(String[] args)",
                                    "public void main(String args)",
                                    "static int main(String[] args)",
                                    "public static main(String[] args)"))
            )),
            new ExamSeed("SQL Fundamentals", "Databases", List.of(
                    new Q("Which clause filters rows before grouping?", 1, 0,
                            List.of("WHERE", "HAVING", "ORDER BY", "LIMIT")),
                    new Q("Which keyword removes duplicate rows from a result?", 1, 2,
                            List.of("UNIQUE", "SINGLE", "DISTINCT", "DIFFERENT")),
                    new Q("Which JOIN returns only rows that match in both tables?", 2, 1,
                            List.of("LEFT JOIN", "INNER JOIN", "FULL JOIN", "CROSS JOIN")),
                    new Q("What does a PRIMARY KEY guarantee?", 2, 3,
                            List.of("Faster inserts", "Values can be NULL",
                                    "Values can repeat", "Each row is uniquely identified")),
                    new Q("Which clause filters groups after GROUP BY?", 3, 1,
                            List.of("WHERE", "HAVING", "FILTER", "WHEN"))
            ))
    );

    private DataSeeder() {
    }

    /** Seeds if needed and returns a one-line summary of table counts. */
    public static String seedIfEmpty() {
        return Database.transaction("Cannot seed the database", conn -> {
            if (count(conn, "exams") == 0) {
                seed(conn);
            }
            return "exams=" + count(conn, "exams")
                    + ", versions=" + count(conn, "exam_versions")
                    + ", questions=" + count(conn, "questions")
                    + ", options=" + count(conn, "options")
                    + ", candidates=" + count(conn, "candidates");
        });
    }

    private static void seed(Connection conn) throws SQLException {
        for (ExamSeed exam : SEEDS) {
            long examId = EXAMS.insertExam(conn);
            long versionId = EXAMS.insertVersion(conn, examId, 1, exam.name(), exam.specialty(),
                    DURATION_MINUTES, PASSING_SCORE);

            for (int qi = 0; qi < exam.questions().size(); qi++) {
                Q q = exam.questions().get(qi);
                long questionId = QUESTIONS.insertQuestion(conn, versionId, qi + 1, q.text(), q.points());
                for (int oi = 0; oi < q.options().size(); oi++) {
                    QUESTIONS.insertOption(conn, questionId, oi + 1, q.options().get(oi),
                            oi == q.correctIndex());
                }
            }
        }
        CANDIDATES.insert(conn, "Test Candidate One");
        CANDIDATES.insert(conn, "Test Candidate Two");
    }

    /** Table names here are constants, never user input. */
    private static int count(Connection conn, String table) throws SQLException {
        try (Statement st = conn.createStatement();
             ResultSet rs = st.executeQuery("SELECT COUNT(*) FROM " + table)) {
            return rs.next() ? rs.getInt(1) : 0;
        }
    }
}