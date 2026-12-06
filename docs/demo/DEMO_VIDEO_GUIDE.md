# TechCert — Demo Video Recording Guide

**Target Duration:** ~6 minutes 30 seconds  
**Primary Focus:** Backend REST API (Java Servlets + SQLite + Tomcat 10.1), business rules, validation, and automated test suite.  
**Important:** Do **not** expose real API keys, passwords, or secrets on screen.

---

## Pre-Recording Preparation (Do Before Hitting Record)

1. Ensure Tomcat 10.1 is running with `techcert-api.war` deployed on port `8080`.
2. Open **two windows**:
   - **Window A:** PowerShell terminal at `D:\techcertif-api` (font size 14–16pt for readability).
   - **Window B (Optional):** Browser or Postman with [TechCert.postman_collection.json](file:///D:/techcertif-api/docs/postman/TechCert.postman_collection.json) imported (only needed if you want to show the frontend or Postman UI; PowerShell alone is faster and cleaner).
3. Verify health silently before recording:
   ```powershell
   Invoke-RestMethod "http://localhost:8080/techcert-api/api/health"
   ```
4. **Clean test state tip:** If Candidate `1` and Candidate `2` already completed both exams in your local `techcert.db`, stop Tomcat, delete `C:\Users\abbes\techcert\techcert.db`, and restart Tomcat so `DataSeeder` creates a fresh database with `Attempt #1` ready.

---

## Recording Scenario

### Section 1 — Introduction & Health Check (~45 sec) — **ESSENTIAL**
- **Window:** PowerShell (`D:\techcertif-api`)
- **Command:**
  ```powershell
  Invoke-RestMethod "http://localhost:8080/techcert-api/api/health" | ConvertTo-Json
  ```
- **Action:** Run the command.
- **Expected Result:**
  ```json
  { "message": "TechCert API is running" }
  ```
- **What to say:**
  > "This is TechCert, a certification exam platform built with Java 17 Servlets, Jackson, and SQLite on Tomcat 10.1. First, I verify the deployed backend health endpoint."

---

### Section 2 — Exam Catalog & Details (~45 sec) — **ESSENTIAL**
- **Window:** PowerShell
- **Commands:**
  ```powershell
  Invoke-RestMethod "http://localhost:8080/techcert-api/api/exams" | ConvertTo-Json
  Invoke-RestMethod "http://localhost:8080/techcert-api/api/exams/1" | ConvertTo-Json
  ```
- **Action:** Run both commands.
- **Expected Result:** Lists `Java Fundamentals` (`id: 1`, `30` min, `80%`) and `SQL Fundamentals` (`id: 2`), then shows Exam `1` details.
- **What to say:**
  > "On startup, the backend initializes the SQLite schema and seeds two exams. Here we retrieve the exam catalog and details for Java Fundamentals. Notice that no questions or answer keys are exposed here."

---

### Section 3 — Candidate Attempt Lifecycle (~2 min 30 sec) — **ESSENTIAL**
- **Window:** PowerShell
- **Commands (run sequentially):**

  1. **Start Attempt:**
     ```powershell
     $att = Invoke-RestMethod -Method Post -Uri "http://localhost:8080/techcert-api/api/attempts" -ContentType "application/json" -Body '{"candidateId":1,"examId":1}'
     $att | ConvertTo-Json
     ```
     - **Expected:** `status: "IN_PROGRESS"`, `examVersionId: 1`, `remainingSeconds: 1799` (or `1800`).

  2. **Retrieve Question 1 (no answer key):**
     ```powershell
     $q1 = Invoke-RestMethod "http://localhost:8080/techcert-api/api/attempts/$($att.id)/questions/1"
     $q1 | ConvertTo-Json -Depth 4
     ```
     - **Expected:** Question 1 text, `points: 1`, and 4 options (`id`, `position`, `text` — no `is_correct` field).

  3. **Save & Update Answer:**
     ```powershell
     $opt1 = $q1.options[0].id
     Invoke-RestMethod -Method Put -Uri "http://localhost:8080/techcert-api/api/attempts/$($att.id)/questions/1/answer" -ContentType "application/json" -Body "{`"optionId`":$opt1}" | ConvertTo-Json
     ```
     - **Expected:** `AnswerSavedDto` with `position: 1`, `optionId`, and updated `remainingSeconds`.

  4. **Submit Attempt & Retrieve Result:**
     ```powershell
     Invoke-RestMethod -Method Post -Uri "http://localhost:8080/techcert-api/api/attempts/$($att.id)/submit" -ContentType "application/json" -Body '{"confirm":true}' | ConvertTo-Json
     Invoke-RestMethod "http://localhost:8080/techcert-api/api/attempts/$($att.id)/result" | ConvertTo-Json
     ```
     - **Expected:** `status: "SUBMITTED"`, `submissionType: "MANUAL"`, `earnedPoints`, `totalPoints: 9`, `scorePercent`, `result` (`PASS`/`FAIL`), and `feedback`.

- **What to say:**
  > "Starting an attempt pins the current exam version and computes server-side expiration. Questions are served one by one without `is_correct`. Answers are upserted per question. Submitting requires explicit confirmation, grades atomically on the server, and persists the result."

---

### Section 4 — Validation, Business Rules & Security (~1 min 15 sec) — **ESSENTIAL**
- **Window:** PowerShell
- **Commands:**

  1. **Duplicate attempt rejection (`409 Conflict`):**
     ```powershell
     try { Invoke-RestMethod -Method Post -Uri "http://localhost:8080/techcert-api/api/attempts" -ContentType "application/json" -Body '{"candidateId":1,"examId":1}' } catch { $_.Exception.Response.StatusCode.value__; $_.ErrorDetails.Message }
     ```
     - **Expected:** `409` — `{"status":409,"message":"Candidate already has an attempt for this exam"}`.

  2. **Unauthorized Admin endpoint (`401 Unauthorized`):**
     ```powershell
     try { Invoke-RestMethod "http://localhost:8080/techcert-api/api/admin/exams/1/versions" } catch { $_.Exception.Response.StatusCode.value__; $_.ErrorDetails.Message }
     ```
     - **Expected:** `401` — `{"status":401,"message":"Missing or invalid API key"}`.

- **What to say:**
  > "The backend enforces one attempt per candidate per exam with HTTP 409, and protects all `/api/admin/*` endpoints with `AdminApiKeyFilter`, returning 401 when `X-API-Key` is missing or invalid."

---

### Section 5 — Automated Test Suite Execution (~1 min) — **ESSENTIAL**
- **Window:** PowerShell (`D:\techcertif-api`)
- **Command:**
  ```powershell
  python -m pytest tests/api -v --tb=short
  ```
- **Action:** Run the full `pytest` suite (takes ~24 seconds).
- **Expected Result:** **26 passed, 0 failed** (including lifecycle, business rules, security, expiration, and the `position=4294967297` overflow regression test).
- **What to say:**
  > "Our automated suite spins up isolated Tomcat instances with temporary SQLite databases, testing lifecycle, business rules, security, and timer expiration. All 26 tests pass, including our regression test for the 32-bit integer overflow fix."

---

### Section 6 — Frontend Integration Preview (~45 sec) — **OPTIONAL**
- **Window:** Browser (`http://localhost:5174/` after running `npm run dev` in `frontend/`)
- **Action:** Briefly show the Exams Catalog loading real backend exams (`Java Fundamentals`, `SQL Fundamentals`).
- **What to say:**
  > "Finally, the React frontend connects to this exact backend via the Vite proxy to provide the candidate exam UI."

---

## Total Estimated Duration
- **Core Backend Demo (Sections 1–5):** ~6 minutes 15 seconds
- **With Optional Frontend Preview (Sections 1–6):** ~7 minutes
