# TechCert API Documentation

**Version:** 1.0  
**Base URL:** `http://localhost:8080/techcert-api/api`  
**Backend Stack:** Java 17 Servlets (`jakarta.servlet-api` 6.0.0), Jackson 2.18.2, SQLite (`WAL` mode, foreign keys enforced)

---

## 1. General Conventions

### Content-Type & JSON Serialization
- All JSON endpoints expect `Content-Type: application/json` for request bodies and return `application/json; charset=UTF-8`.
- **Strict deserialization:** Jackson is configured with `DeserializationFeature.FAIL_ON_UNKNOWN_PROPERTIES = true` (`JsonConfig.java`). Sending any unrecognized JSON property returns `400 Bad Request` (`{"status":400,"message":"Invalid JSON body"}`).
- **Timestamps:** Serialized as ISO-8601 UTC strings (`SerializationFeature.WRITE_DATES_AS_TIMESTAMPS = false`), e.g. `"2026-12-03T15:31:44.346Z"`.
- **Standard Error Format (`ErrorResponse`):**
  ```json
  {
    "status": 400,
    "message": "candidateId is required"
  }
  ```

### Environment Variables
| Variable | Default | Purpose |
|---|---|---|
| `TECHCERT_DB_PATH` | `%USERPROFILE%\techcert\techcert.db` | SQLite database file path |
| `TECHCERT_ADMIN_API_KEY` | `null` (unset) | Shared secret for `X-API-Key` on `/api/admin/*`. When unset, all admin requests fail closed with `401`. |
| `TECHCERT_TEST_ATTEMPT_SECONDS` | `0` (disabled) | Test override for attempt duration in seconds instead of exam `durationMinutes`. |

### Seeded Data (`DataSeeder`)
When the database is empty on startup:
- **Exams:**
  - `id: 1` — *Java Fundamentals* (`Java`, `30` min, `80%` passing score, 5 questions, 9 total points)
  - `id: 2` — *SQL Fundamentals* (`Databases`, `30` min, `80%` passing score, 5 questions, 9 total points)
- **Candidates:**
  - `id: 1` — `Test Candidate One`
  - `id: 2` — `Test Candidate Two`

---

## 2. Complete Endpoint Documentation

### 2.1 Health Check (`GET /api/health`, `GET /api/hello`)
- **HTTP Method & Route:** `GET /api/health` (alias: `GET /api/hello`)
- **Purpose:** Verify that the TechCert API servlet container is running.
- **Authentication:** None
- **Headers:** None required
- **Path / Body Parameters:** None
- **Success Response (`200 OK`):**
  ```json
  {
    "status": "UP",
    "message": "TechCert API is running",
    "sqliteVersion": "3.47.1"
  }
  ```
- **Error Responses:** `503 Service Unavailable` (`{"status":"DOWN","error":"Database unavailable"}`) on DB failure; unsupported HTTP methods return `405 Method Not Allowed` (`ErrorResponse` JSON via `ErrorServlet`).

---

### 2.2 List Exams (`GET /api/exams`)
- **HTTP Method & Route:** `GET /api/exams`
- **Purpose:** Retrieve the latest version of every available exam, ordered alphabetically by `name`.
- **Authentication:** None
- **Headers:** None required
- **Path / Body Parameters:** None
- **Success Response (`200 OK`):** Array of `ExamSummaryDto`:
  ```json
  [
    {
      "id": 1,
      "name": "Java Fundamentals",
      "specialty": "Java",
      "durationMinutes": 30,
      "passingScore": 80
    },
    {
      "id": 2,
      "name": "SQL Fundamentals",
      "specialty": "Databases",
      "durationMinutes": 30,
      "passingScore": 80
    }
  ]
  ```
- **Error Responses:**
  - `500 Internal Server Error` (`ErrorResponse`) on database failure.

---

### 2.3 Get Exam Details (`GET /api/exams/{id}`)
- **HTTP Method & Route:** `GET /api/exams/{id}`
- **Purpose:** Retrieve summary details for the latest version of a specific exam.
- **Authentication:** None
- **Path Parameters:**
  - `id` (`long`, required): Exam ID.
- **Validation Rules:** `id` must parse as a `long`.
- **Success Response (`200 OK`):** `ExamSummaryDto`
  ```json
  {
    "id": 1,
    "name": "Java Fundamentals",
    "specialty": "Java",
    "durationMinutes": 30,
    "passingScore": 80
  }
  ```
- **Error Responses:**
  - `400 Bad Request`: Non-numeric `id` (e.g. `Invalid id: abc`) or extra path segment (see [Known Issues](#5-known-issues)).
  - `404 Not Found`: `{"status":404,"message":"Exam not found: 999"}`
  - `500 Internal Server Error`: Database failure.

---

### 2.4 Start Exam Attempt (`POST /api/attempts`)
- **HTTP Method & Route:** `POST /api/attempts`
- **Purpose:** Start a new exam attempt for a candidate on the latest version of an exam. Automatically expires any overdue `IN_PROGRESS` attempts before checking eligibility.
- **Authentication:** None
- **Headers:** `Content-Type: application/json`
- **Request Body (`StartAttemptRequest`):**
  ```json
  {
    "candidateId": 2,
    "examId": 2
  }
  ```
- **Validation Rules:**
  - `candidateId`: required, must be `> 0`.
  - `examId`: required, must be `> 0`.
  - No unknown JSON properties allowed.
  - Candidate and exam must exist.
  - Candidate must not already have an attempt for this exam.
  - Candidate must not have another `IN_PROGRESS` attempt on any exam.
- **Success Response (`201 Created`):** `AttemptDto`
  ```json
  {
    "id": 3,
    "candidateId": 2,
    "examId": 2,
    "examVersionId": 2,
    "status": "IN_PROGRESS",
    "startedAt": "2026-12-03T15:31:44.346Z",
    "expiresAt": "2026-12-03T16:01:44.346Z",
    "remainingSeconds": 1799,
    "serverTime": "2026-12-03T15:31:44.350924100Z"
  }
  ```
- **Error Responses:**
  - `400 Bad Request`: Missing/invalid `candidateId` or `examId`, malformed/empty JSON, or unknown property.
  - `404 Not Found`: `Candidate not found: {id}` or `Exam not found: {id}`.
  - `409 Conflict`: `Candidate already has an attempt for this exam` or `Candidate already has an active attempt`.
  - `500 Internal Server Error`: Database failure.

---

### 2.5 Get Attempt (`GET /api/attempts/{id}`)
- **HTTP Method & Route:** `GET /api/attempts/{id}`
- **Purpose:** Retrieve the current state of an attempt, including server-computed `remainingSeconds` and `serverTime`. Calls `expireIfNeeded(id)` first, auto-submitting if `now >= expiresAt`.
- **Authentication:** None
- **Path Parameters:**
  - `id` (`long`, required): Attempt ID.
- **Success Response (`200 OK`):** `AttemptDto`
  ```json
  {
    "id": 1,
    "candidateId": 1,
    "examId": 1,
    "examVersionId": 1,
    "status": "SUBMITTED",
    "startedAt": "2026-12-03T14:45:49.714Z",
    "expiresAt": "2026-12-03T15:15:49.714Z",
    "remainingSeconds": 0,
    "serverTime": "2026-12-03T15:31:01.199138600Z"
  }
  ```
- **Error Responses:**
  - `400 Bad Request`: `Invalid number: {value}`.
  - `404 Not Found`: `Attempt not found: {id}`.
  - `500 Internal Server Error`: Database failure.

---

### 2.6 Get Question (`GET /api/attempts/{id}/questions/{position}`)
- **HTTP Method & Route:** `GET /api/attempts/{id}/questions/{position}`
- **Purpose:** Retrieve a single question (1-based `position`), its options (without `is_correct`), the candidate's currently selected `optionId` (if any), and `remainingSeconds`.
- **Authentication:** None
- **Path Parameters:**
  - `id` (`long`, required): Attempt ID.
  - `position` (`int`, required): 1-based question position (e.g. `1..5`). *(Parsed as `long` then cast to `int` — see [Known Issues](#5-known-issues)).*
- **Validation Rules:**
  - Attempt must exist, have `status == IN_PROGRESS`, and `now.isBefore(expiresAt)`.
  - A question at `position` must exist in the attempt's `examVersionId`.
- **Success Response (`200 OK`):** `QuestionDto`
  ```json
  {
    "attemptId": 3,
    "position": 1,
    "totalQuestions": 5,
    "questionId": 6,
    "text": "Which clause filters rows before grouping?",
    "points": 1,
    "options": [
      { "id": 21, "position": 1, "text": "WHERE" },
      { "id": 22, "position": 2, "text": "HAVING" },
      { "id": 23, "position": 3, "text": "ORDER BY" },
      { "id": 24, "position": 4, "text": "LIMIT" }
    ],
    "selectedOptionId": null,
    "remainingSeconds": 1799
  }
  ```
- **Error Responses:**
  - `400 Bad Request`: Non-numeric `id` or `position`.
  - `404 Not Found`: `Attempt not found: {id}` or `Question not found at position {position}`.
  - `409 Conflict`: `Attempt is already submitted` or `Attempt time has expired`.
  - `500 Internal Server Error`: Database failure.

---

### 2.7 Save or Update Answer (`PUT /api/attempts/{id}/questions/{position}/answer`)
- **HTTP Method & Route:** `PUT /api/attempts/{id}/questions/{position}/answer`
- **Purpose:** Save or replace the candidate's selected option for the question at `position`.
- **Authentication:** None
- **Headers:** `Content-Type: application/json`
- **Path Parameters:**
  - `id` (`long`, required): Attempt ID.
  - `position` (`int`, required): 1-based question position.
- **Request Body (`SaveAnswerRequest`):**
  ```json
  {
    "optionId": 21
  }
  ```
- **Validation Rules:**
  - `optionId`: required, must be `> 0`.
  - Attempt must exist, be `IN_PROGRESS`, and not be expired.
  - Question at `position` must exist in the attempt's `examVersionId`.
  - `optionId` must belong to that specific question.
- **Success Response (`200 OK`):** `AnswerSavedDto`
  ```json
  {
    "position": 1,
    "questionId": 6,
    "optionId": 21,
    "remainingSeconds": 1799
  }
  ```
- **Error Responses:**
  - `400 Bad Request`: `optionId is required`, `Option {optionId} does not belong to question {position}`, malformed JSON, or unknown property.
  - `404 Not Found`: `Attempt not found: {id}` or `Question not found at position {position}`.
  - `409 Conflict`: `Attempt is already submitted` or `Attempt time has expired`.
  - `500 Internal Server Error`: Database failure.

---

### 2.8 Submit Attempt (`POST /api/attempts/{id}/submit`)
- **HTTP Method & Route:** `POST /api/attempts/{id}/submit`
- **Purpose:** Finalize and grade an attempt. If the attempt is `IN_PROGRESS` and `now >= expiresAt`, it is auto-submitted (`AUTO`) without requiring `confirm: true`. Otherwise, `confirm: true` is required for `MANUAL` submission.
- **Authentication:** None
- **Headers:** `Content-Type: application/json`
- **Path Parameters:**
  - `id` (`long`, required): Attempt ID.
- **Request Body (`SubmitRequest`):**
  ```json
  {
    "confirm": true
  }
  ```
- **Success Response (`200 OK`):** `ResultDto`
  ```json
  {
    "attemptId": 3,
    "examId": 2,
    "status": "SUBMITTED",
    "submissionType": "MANUAL",
    "submittedAt": "2026-12-03T15:31:44.938Z",
    "scorePercent": 88.89,
    "result": "PASS",
    "earnedPoints": 8,
    "totalPoints": 9,
    "correctCount": 4,
    "wrongCount": 1,
    "unansweredCount": 0,
    "feedback": "Congratulations, you passed the exam."
  }
  ```
- **Error Responses:**
  - `400 Bad Request`: `Confirmation required: send {"confirm": true}` (when `confirm` is `null` or `false` on an unexpired attempt), malformed JSON, or unknown property.
  - `404 Not Found`: `Attempt not found: {id}`.
  - `409 Conflict`: `Attempt is already submitted`.
  - `500 Internal Server Error`: Database failure.

---

### 2.9 Get Result (`GET /api/attempts/{id}/result`)
- **HTTP Method & Route:** `GET /api/attempts/{id}/result`
- **Purpose:** Retrieve the graded result of a submitted attempt. Calls `expireIfNeeded(id)` first so an expired attempt is graded and returned immediately.
- **Authentication:** None
- **Path Parameters:**
  - `id` (`long`, required): Attempt ID.
- **Success Response (`200 OK`):** `ResultDto` (same structure as `POST /api/attempts/{id}/submit`, never exposes correct answers).
- **Error Responses:**
  - `400 Bad Request`: `Invalid number: {value}`.
  - `404 Not Found`: `Attempt not found: {id}`.
  - `409 Conflict`: `Attempt is not submitted yet` (when still `IN_PROGRESS` and unexpired).
  - `500 Internal Server Error`: Database failure.

---

### 2.10 Admin — Update Exam (`PUT /api/admin/exams/{id}`)
- **HTTP Method & Route:** `PUT /api/admin/exams/{id}`
- **Purpose:** Create a new immutable `exam_versions` row (`versionNumber + 1`) for an existing exam and copy all questions and options (including `is_correct`) from the previous latest version.
- **Authentication:** `X-API-Key` header matching `TECHCERT_ADMIN_API_KEY`.
- **Headers:**
  - `X-API-Key: <admin-key>` (required)
  - `Content-Type: application/json`
- **Path Parameters:**
  - `id` (`long`, required): Exam ID.
- **Request Body (`UpdateExamRequest`):** All fields optional; omitted (`null`) fields inherit from the latest version.
  ```json
  {
    "name": "Java Fundamentals v2",
    "specialty": "Java 17",
    "durationMinutes": 45,
    "passingScore": 75
  }
  ```
- **Validation Rules:**
  - `name`, `specialty`: if provided, trimmed length must be `1..200`.
  - `durationMinutes`: if provided, must be `1..600`.
  - `passingScore`: if provided, must be `1..100`.
  - At least one field must differ from the latest version (`No changes: send at least one different value`).
- **Success Response (`201 Created`):** `ExamVersionDto`
  ```json
  {
    "examId": 1,
    "versionId": 3,
    "versionNumber": 2,
    "name": "Java Fundamentals v2",
    "specialty": "Java 17",
    "durationMinutes": 45,
    "passingScore": 75,
    "questionCount": 5,
    "createdAt": "2026-12-03T16:00:00Z"
  }
  ```
- **Error Responses:**
  - `400 Bad Request`: Validation failure, no changes, malformed JSON, unknown property.
  - `401 Unauthorized`: `{"status":401,"message":"Missing or invalid API key"}` (returned by `AdminApiKeyFilter`).
  - `404 Not Found`: `Exam not found: {id}` or `Unknown path`.
  - `409 Conflict`: Concurrent version update (`Exam was modified at the same time, please retry`).
  - `500 Internal Server Error`: Database failure.

---

### 2.11 Admin — List Exam Versions (`GET /api/admin/exams/{id}/versions`)
- **HTTP Method & Route:** `GET /api/admin/exams/{id}/versions`
- **Purpose:** List all versions of an exam, ordered oldest first (`version_number ASC`).
- **Authentication:** `X-API-Key` header matching `TECHCERT_ADMIN_API_KEY`.
- **Headers:**
  - `X-API-Key: <admin-key>` (required)
- **Path Parameters:**
  - `id` (`long`, required): Exam ID.
- **Success Response (`200 OK`):** Array of `ExamVersionDto`.
- **Error Responses:**
  - `400 Bad Request`: `Invalid number: {value}`.
  - `401 Unauthorized`: `Missing or invalid API key`.
  - `404 Not Found`: `Exam not found: {id}` or `Unknown path`.
  - `500 Internal Server Error`: Database failure.

---

## 3. Business Logic Documentation

### Candidate Exam Workflow
1. List exams via `GET /api/exams` or inspect one via `GET /api/exams/{id}`.
2. Start an attempt via `POST /api/attempts` with `candidateId` and `examId`.
3. Poll or recover attempt state via `GET /api/attempts/{id}`.
4. Fetch each question via `GET /api/attempts/{id}/questions/{position}` and save/update answers via `PUT /api/attempts/{id}/questions/{position}/answer`.
5. Submit via `POST /api/attempts/{id}/submit` with `{"confirm": true}`.
6. Read graded result via `GET /api/attempts/{id}/result` (or directly from the submit response).

### Admin Exam Management Workflow
1. Authenticate with `X-API-Key`.
2. Inspect version history via `GET /api/admin/exams/{id}/versions`.
3. Update exam metadata via `PUT /api/admin/exams/{id}`, which creates a new `exam_versions` row without altering existing attempts.

### Attempt Lifecycle & Concurrency Rules
- **States:** `IN_PROGRESS` → `SUBMITTED` (terminal).
- **One attempt per candidate per exam:** Enforced in `AttemptService.start` (`existsForCandidateAndExam`) and at the database level via `UNIQUE (candidate_id, exam_id)`.
- **One active attempt across exams:** Enforced in `AttemptService.start` (`existsActiveForCandidate`) and via partial unique index `ux_attempts_one_active ON attempts (candidate_id) WHERE status = 'IN_PROGRESS'`. Overdue attempts are expired via `submissions.expireOverdue()` before checking.
- **Atomic submission claim:** `AttemptRepository.claimSubmission` executes `UPDATE attempts SET status = 'SUBMITTED', ... WHERE id = ? AND status = 'IN_PROGRESS'`. Only the winning transaction grades and saves the result.

### Answer Saving & Updating
- `AnswerRepository.upsert` uses SQLite `ON CONFLICT (attempt_id, question_id) DO UPDATE SET option_id = excluded.option_id, answered_at = excluded.answered_at`.
- Candidates can change answers freely while `IN_PROGRESS` and before `expiresAt`.

### Timer, Expiration & Submission
- `expiresAt` is computed on the server at start: `startedAt + TECHCERT_TEST_ATTEMPT_SECONDS` (if `> 0`) or `startedAt + durationMinutes`.
- `remainingSeconds = max(0, Duration.between(now, expiresAt).getSeconds())`.
- **Manual submission:** `SubmissionService.submit` requires `confirm == true` while unexpired and records `SubmissionType.MANUAL` with `submittedAt = now`.
- **Automatic submission:** If `now >= expiresAt`, `SubmissionService.expireIfNeeded`, `expireOverdue`, or `submit` transitions the attempt to `SUBMITTED` with `SubmissionType.AUTO` and `submittedAt = attempt.expiresAt()`.

### Grading & Passing Threshold
- `totalPoints` = sum of `points` across all questions in the attempt's `examVersionId`.
- `earnedPoints` = sum of `points` for questions whose saved `optionId` has `is_correct = 1`.
- `scorePercent = total == 0 ? 0 : Math.round(earned * 10000.0 / total) / 100.0` (rounded to 2 decimal places).
- `passed = (long) earned * 100 >= (long) version.passingScore() * total` (exact integer arithmetic).
- `result` is `"PASS"` or `"FAIL"`.

### Exam Versioning
- `attempts.exam_version_id` pins an attempt to the `exam_versions` row that was latest when the attempt started.
- Subsequent `PUT /api/admin/exams/{id}` updates create `version_number + 1` and copy questions/options, so in-flight and historical attempts remain consistent.

---

## 4. Known Issues & Testing Status

### Resolved Defects (Verified in Final Phase)
1. **[RESOLVED — MEDIUM] Integer truncation overflow on `position` path parameter**
   - Fixed in `AttemptServlet.java` (`position(String)` uses `Integer.parseInt`). `GET /api/attempts/{id}/questions/4294967297` now returns `400 {"status":400,"message":"Invalid number: 4294967297"}`.
2. **[RESOLVED — LOW] Expiration state inconsistency on question/answer endpoints**
   - Fixed in `SubmissionService.expireIfNeeded` (returns `boolean`) and `AttemptQuestionService` (calls `expireIfNeeded` before `loadActive`). Expired attempts now transition to `SUBMITTED` (`AUTO`) while returning `409 Attempt time has expired`.
3. **[RESOLVED — LOW] Unsupported HTTP methods returned Tomcat HTML**
   - Fixed in `JsonServlet.java` (`doGet`/`doPost`/`doPut`/`doDelete` throw `ApiException(405, "Method not allowed")`) and `HealthServlet.java` (extends `JsonServlet`). `405` responses now return `application/json` `ErrorResponse`.
4. **[RESOLVED — LOW] Multi-segment `/api/exams/{id}/...` paths returned `400`**
   - Fixed in `JsonServlet.pathId`. `GET /api/exams/1/extra` now returns `404 {"status":404,"message":"Unknown path"}`.

### Remaining Limitations
- **[DESIGN / MVP LIMITATION] No candidate authentication or ownership check:** `schema.sql` and `AttemptServlet` identify candidates solely by numeric `candidateId` / `attemptId`. Proper ownership protection requires candidate authentication (e.g., login endpoint issuing signed JWT or opaque attempt-scoped bearer tokens validated by a servlet filter), which would break the current unauthenticated MVP contract and frontend flow.
