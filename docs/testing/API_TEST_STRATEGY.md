# TechCert Backend API Test Strategy

## 1. Test Framework & Dependencies

- **Framework:** `pytest` (Python `8.3.4`, pre-installed in the environment) using Python's standard library (`urllib.request`, `json`, `sqlite3`, `socket`, `subprocess`, `tempfile`, `shutil`).
- **Why `pytest` over JUnit/Maven Surefire:**
  - `mvn` (Maven CLI) is not installed on this workstation, and `pom.xml` contains no test dependencies (`junit-jupiter`, `rest-assured`, etc.).
  - Adding test dependencies to `pom.xml` without Maven cannot be executed locally, and strict Phase 4 rules prohibit modifying production build/source files unless necessary.
  - Testing over HTTP against the actual `target/techcert-api.war` deployed on Apache Tomcat `10.1.62` exercises the real Servlet routing, `AdminApiKeyFilter`, Jackson `ObjectMapper` configuration, and SQLite persistence end-to-end.

## 2. Test Environment & Database Isolation

To guarantee **repeatable runs** without corrupting the live database (`%USERPROFILE%\techcert\techcert.db`) or the live Tomcat instance on port `8080`, the test harness (`tests/api/conftest.py`) launches an **isolated Tomcat `CATALINA_BASE`** in a temporary directory:

1. **Main Isolated Instance (`api_client`):**
   - Copies `conf/` from `C:\apache-tomcat-10.1.62\conf` and binds `server.xml` to a dynamically allocated free localhost port (with shutdown port disabled).
   - Deploys `D:\techcertif-api\target\techcert-api.war`.
   - Sets `TECHCERT_DB_PATH` to a fresh temporary SQLite file (`techcert-main.db`), automatically initialized by `SchemaInitializer` and `DataSeeder`.
   - Sets a test-only `TECHCERT_ADMIN_API_KEY` (`test-admin-key-isolated`) so both unauthorized (`401`) and authorized (`200`/`201`) admin tests run safely.

2. **Expiration Isolated Instance (`expiry_api_client`):**
   - Launches a second short-lived Tomcat `CATALINA_BASE` on another free port with:
     - Fresh `TECHCERT_DB_PATH` (`techcert-expiry.db`)
     - `TECHCERT_TEST_ATTEMPT_SECONDS=2`
   - Allows deterministic testing of timer expiration (`expiresAt`), `AttemptQuestionService` `409` expiry behavior, `SubmissionService` `AUTO` submission, and `GET /result` lazy expiration in ~2 seconds.

3. **External Target Override (Optional):**
   - Setting `TECHCERT_API_BASE_URL` targets an already-running instance instead of spawning an isolated `CATALINA_BASE` (note: authorized admin and `TECHCERT_TEST_ATTEMPT_SECONDS` tests require those env vars on the target).

## 3. Test Organization (`tests/api/`)

| File | Coverage Area |
|---|---|
| `tests/api/conftest.py` | Isolated `CATALINA_BASE` Tomcat lifecycle, HTTP client helper (captures status + body), DB isolation |
| `tests/api/test_health_and_exams.py` | `/health`, `/hello`, `/exams`, `/exams/{id}`, invalid/nonexistent IDs, extra path segments |
| `tests/api/test_attempt_lifecycle.py` | Full candidate flow: start, get attempt, get questions, save/update answers, submit, get result, persistence |
| `tests/api/test_business_rules.py` | 1 attempt/candidate/exam, 1 active attempt across exams, `confirm` check, double submit, post-submit 409s, grading & pass/fail thresholds, exam version pinning |
| `tests/api/test_validation_and_errors.py` | Missing/invalid fields, unknown JSON fields, malformed JSON, invalid positions, invalid/cross-question `optionId`, unknown routes, unsupported HTTP methods (`405`) |
| `tests/api/test_security.py` | Admin `X-API-Key` missing/wrong/valid (`401` vs `200`/`201`), SQLi probes, no `is_correct` leakage, candidate ownership limitation documentation |
| `tests/api/test_expiration.py` | `TECHCERT_TEST_ATTEMPT_SECONDS=2` expiry across `GET /questions`, `PUT /answer`, `POST /submit`, `GET /attempts/{id}`, `GET /result` |
| `tests/api/test_regressions.py` | Regression test for Phase 2 `position` 64-bit-to-32-bit integer overflow (`4294967297`) |

## 4. How to Run

From `D:\techcertif-api`:

```powershell
python -m pytest tests/api -v
```

To generate a concise summary with failure details:

```powershell
python -m pytest tests/api -v --tb=short
```

## 5. Tests Requiring Special Configuration

- **Admin positive tests (`PUT /api/admin/exams/{id}`, `GET /api/admin/exams/{id}/versions`)**: Require `TECHCERT_ADMIN_API_KEY` to be set in the Tomcat process environment (handled automatically by the isolated `CATALINA_BASE` fixture).
- **Expiration tests (`test_expiration.py`)**: Require `TECHCERT_TEST_ATTEMPT_SECONDS=2` in the Tomcat process environment (handled automatically by `expiry_api_client`).
