# TechCert — Final Technical Overview

## 1. Backend Architecture
- **Stack:** Java 17, Jakarta Servlet API `6.0.0` (`@WebServlet`, `@WebFilter`, `@WebListener`), Jackson `2.18.2` (`JavaTimeModule`, `FAIL_ON_UNKNOWN_PROPERTIES = true`, ISO-8601 UTC timestamps), SQLite JDBC `3.47.1.0`, packaged as `target/techcert-api.war` and deployed on Apache Tomcat `10.1.62`.
- **Layered Structure (`src/main/java/tn/techcert/`):**
  - `controller/`: `HealthServlet`, `ExamServlet`, `AttemptServlet`, `AdminExamServlet`, `JsonServlet` (base exception-to-JSON handler), and `AdminApiKeyFilter` (`@WebFilter("/api/admin/*")`).
  - `service/`: `ExamService`, `AttemptService`, `AttemptQuestionService`, `SubmissionService`, `AdminExamService`.
  - `repository/`: `ExamRepository`, `AttemptRepository`, `QuestionRepository`, `AnswerRepository`, `CandidateRepository` (all using `PreparedStatement`).
  - `dto/`, `model/`, `exception/`, `config/`.

## 2. API Endpoints Summary
- **Health:** `GET /api/health`, `GET /api/hello`
- **Exams:** `GET /api/exams`, `GET /api/exams/{id}`
- **Candidate Attempts:**
  - `POST /api/attempts`
  - `GET /api/attempts/{id}`
  - `GET /api/attempts/{id}/questions/{position}`
  - `PUT /api/attempts/{id}/questions/{position}/answer`
  - `POST /api/attempts/{id}/submit`
  - `GET /api/attempts/{id}/result`
- **Admin (protected by `X-API-Key`):**
  - `PUT /api/admin/exams/{id}`
  - `GET /api/admin/exams/{id}/versions`

Full contracts, schemas, and examples are in [API_DOCUMENTATION.md](file:///D:/techcertif-api/docs/API_DOCUMENTATION.md) and [openapi.yaml](file:///D:/techcertif-api/docs/openapi.yaml).

## 3. Main Business Rules
- **One attempt per candidate per exam:** Enforced in `AttemptService.start` and `UNIQUE (candidate_id, exam_id)`.
- **One active attempt across exams:** Enforced in `AttemptService.start` and partial unique index `ux_attempts_one_active`. Overdue attempts are expired first via `expireOverdue()`.
- **Exam version pinning:** `attempts.exam_version_id` pins the latest version at start; admin updates create `version_number + 1` without affecting existing attempts.
- **Answer persistence:** `AnswerRepository.upsert` (`ON CONFLICT DO UPDATE`) allows changing answers while `IN_PROGRESS` and unexpired.
- **Submission & grading:** Atomic `claimSubmission` (`WHERE status = 'IN_PROGRESS'`) prevents double submission. `scorePercent` is rounded to 2 decimals; `passed` uses exact integer cross-multiplication against `passingScore`.
- **Answer key protection:** `OptionDto` and `ResultDto` never expose `is_correct`.

## 4. Database & Persistence
- **Engine:** SQLite (`%USERPROFILE%\techcert\techcert.db` by default, or `TECHCERT_DB_PATH`).
- **Configuration:** `WAL` journal mode, `foreign_keys = ON`, `busy_timeout = 5000ms` (`Database.java`).
- **Initialization:** `AppContextListener` runs `SchemaInitializer` (`schema.sql`) and `DataSeeder` (2 exams, 10 questions, 40 options, 2 candidates) on startup when empty.

## 5. Security Mechanisms & Limitations
- **Admin authentication:** `AdminApiKeyFilter` validates `X-API-Key` against `TECHCERT_ADMIN_API_KEY` using constant-time `MessageDigest.isEqual`; fails closed (`401`) when unset.
- **SQL injection:** All repositories use parameterized `PreparedStatement` queries.
- **Limitations:** Candidate endpoints (`/api/attempts/*`) have no authentication or candidate ownership tokens in the MVP; no CORS filter is configured (mitigated in dev by Vite proxy).

## 6. Automated Testing Strategy & Results
- **Suite:** 26 `pytest` integration tests in `tests/api/` running against isolated `CATALINA_BASE` Tomcat 10.1.62 instances deploying `target/techcert-api.war` with temporary SQLite DBs (`TECHCERT_DB_PATH`), `TECHCERT_ADMIN_API_KEY`, and `TECHCERT_TEST_ATTEMPT_SECONDS=2`.
- **Command:** `python -m pytest tests/api -v --tb=short`
- **Results:** **26 passed, 0 failed, 0 skipped** (in `28.28s` after synchronizing with `origin/main`).

## 7. Resolved Defects & Remaining Limitations

### Resolved Defects (Synchronized with `origin/main`)
1. **[MEDIUM — RESOLVED]** `position` integer overflow (`AttemptServlet.java` / `JsonServlet.parseInt` rejects `4294967297` with `400`).
2. **[LOW — RESOLVED]** Expiration inconsistency (`AttemptQuestionService.java` calls `SubmissionService.expireIfNeeded` before `requireOpen`).
3. **[LOW — RESOLVED]** Unsupported HTTP methods (`405`) and container `404`s now return JSON `ErrorResponse` via `ErrorServlet.java` + `web.xml`.
4. **[LOW — RESOLVED]** Multi-segment `/api/exams/{id}/...` routes now return `404 Unknown path`.

### Remaining Limitations
- **[DESIGN] No candidate authentication/ownership check:** Candidate endpoints accept numeric `candidateId`/`attemptId` without session or token verification. A secure implementation would add candidate authentication (e.g., signed JWT or opaque attempt-scoped bearer token checked in a servlet filter), which is left out of the MVP to preserve existing API and frontend contracts.
- **[DESIGN] No CORS filter:** Mitigated in development by the Vite dev proxy (`/api` → Tomcat).
