# TechCert REST API

A Java Servlet REST API for managing certification exams, candidate attempts, automated grading, and results with server-side timing and exam versioning.




## Overview

TechCert provides a backend REST/JSON API that handles the full lifecycle of certification exams for two roles:

- **Candidates** (identified by `candidateId`, no login required in the MVP) can view available exams, start an attempt, navigate through questions, update answers before expiry or submission, submit manually with confirmation, and view results immediately.
- **Administrators** use an API-key-protected Admin API to publish and modify existing exams. Every update creates a new exam version without affecting in-progress attempts or historical results.

## Tech Stack

| Layer | Technology |
| --- | --- |
| Language | Java (`[Java Version]`) |
| Backend | Java Servlets |
| Build Tool | Maven (WAR packaging) |
| Runtime | Apache Tomcat 10.1 |
| API Format | REST / JSON |
| JSON Library | Jackson |
| Database | SQLite |
| API Testing | Postman |

## Key Features & Business Rules

- **Exam Catalog:** Supports multiple exams across different specialties. Exams are available immediately once published (no Draft workflow). Before starting, candidates see only the exam name, specialty, duration (30 minutes), and passing score (80%).
- **Strict Attempt Rules:** One attempt per candidate per exam (no retakes, even after failing) and at most one `IN_PROGRESS` attempt per candidate across all exams.
- **Server-Side Timing:** Attempts last **30 minutes** and cannot be paused. The timer continues if a candidate closes or refreshes the client; start and expiry timestamps are enforced strictly on the backend.
- **Question Navigation & Answer Safety:** Designed for one question per page with forward/backward navigation and editable saved answers prior to submission or expiry. Correct answers are kept strictly server-side and are never exposed through candidate endpoints.
- **Automated Grading & Immediate Results:** Manual submission requires a confirmation step; expiry triggers automatic submission without confirmation. Unanswered questions receive zero points. Grading runs inside a database transaction using weighted points:

  ```text
  Score (%) = (Earned points / Total possible points) × 100
  ```

  Results include the score, pass/fail status, correct/wrong/unanswered counts, and general feedback—without revealing the correct answers.
- **Exam Versioning:** Modifying an exam after publication creates a new version. Existing attempts remain tied to the version active when they started, historical results stay linked to their original version, and new attempts use the latest published version.
- **Admin API Security:** Admin endpoints require an API key supplied via an HTTP header (such as `X-API-Key`). Missing or invalid keys return `401 Unauthorized`. Store the key in an environment variable rather than in source code or client applications.

## Data Model

The SQLite database persists the following core entities:

| Table | Purpose |
| --- | --- |
| `candidates` | Stores candidate identifiers (`candidateId`). |
| `exams` | Stores exam records and specialties. |
| `exam_versions` | Tracks immutable exam versions created on each update. |
| `questions` | Stores preloaded exam questions tied to exam versions. |
| `options` | Stores answer options with the answer key kept server-side. |
| `attempts` | Tracks candidate attempts, status (`IN_PROGRESS`, submitted), timestamps, and bound exam version. |
| `answers` | Stores saved candidate responses for each attempt. |
| Results | Stored or calculated and persisted upon transactional submission. |

**Integrity guarantees:**
- One attempt enforced per `(candidate_id, exam_id)`.
- At most one `IN_PROGRESS` attempt enforced per candidate.
- Parameterized SQL queries across all data access layers.
- Transactional grading and submission.
- Clear separation between HTTP controllers, business logic, and database access.

## Getting Started

### Prerequisites

- Java JDK (`[Java Version]`)
- Apache Maven
- Apache Tomcat 10.1
- Postman (optional, for testing endpoints)

### Clone the Repository

```bash
git clone https://github.com/AbdelkaderHamdi/TechCert-REST-API.git
cd TechCert-REST-API
```

### Configure the Admin API Key

Set the Admin API key as an environment variable before starting Tomcat (never commit the key to source control):

```bash
# Linux / macOS
export [ADMIN_API_KEY_ENV_VAR]="your-secret-api-key"

# Windows (PowerShell)
$env:[ADMIN_API_KEY_ENV_VAR]="your-secret-api-key"
```

Include this header on all Admin API requests:

```http
X-API-Key: your-secret-api-key
```

### Build & Deploy

1. Build the WAR package with Maven:

   ```bash
   mvn clean package
   ```

2. Deploy the generated `.war` file from `target/` to Apache Tomcat 10.1 (`webapps/`).
3. Ensure the preloaded SQLite database file is accessible to the application at `[Database Path / Configuration]`.
4. Start Tomcat and send requests to the deployed base URL using Postman or `curl`:

   ```text
   http://localhost:8080/[context-path]
   ```

## API Overview

> **Note:** Replace the placeholder paths below with the exact endpoint mappings from your servlets and Postman collection.

### Candidate Endpoints

| Action | Method | Endpoint |
| --- | --- | --- |
| List available exams (name, specialty, duration, passing score) | `GET` | `[e.g., /api/exams]` |
| Start an exam attempt | `POST` | `[e.g., /api/attempts]` |
| Fetch question / navigate forward & backward | `GET` | `[e.g., /api/attempts/{id}/questions]` |
| Save or update an answer | `PUT` / `POST` | `[e.g., /api/attempts/{id}/answers]` |
| Submit an attempt (with confirmation) | `POST` | `[e.g., /api/attempts/{id}/submit]` |
| View immediate exam result | `GET` | `[e.g., /api/attempts/{id}/result]` |

### Admin Endpoints (`X-API-Key` Required)

| Action | Method | Endpoint |
| --- | --- | --- |
| Publish an exam | `POST` | `[e.g., /api/admin/exams]` |
| Modify an exam (creates a new version) | `PUT` | `[e.g., /api/admin/exams/{id}]` |

Missing or invalid API keys return `401 Unauthorized`.

## Out of Scope (MVP)

The following features are intentionally excluded from the MVP:

- Candidate accounts, passwords, and login
- Admin web dashboard
- Dynamic question creation via the API (exams and questions are preloaded in SQLite)
- Exam scheduling windows
- Pause and resume functionality
- Exam retakes
- Revealing correct answers after submission
- Authentication/authorization beyond the Admin API key

## Testing

API endpoints can be tested using **Postman** against the locally running Apache Tomcat 10.1 instance.

## License

`[Add License, e.g., MIT License]`
