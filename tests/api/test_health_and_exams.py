def test_health_returns_200(api_client):
    r = api_client.get("/health")
    assert r.status == 200, f"Expected 200, got {r.status}: {r.raw_text}"
    assert r.body["status"] == "UP"
    assert r.body["message"] == "TechCert API is running"
    assert "sqliteVersion" in r.body


def test_hello_alias_returns_200(api_client):
    r = api_client.get("/hello")
    assert r.status == 200, f"Expected 200, got {r.status}: {r.raw_text}"
    assert r.body["status"] == "UP"
    assert r.body["message"] == "TechCert API is running"
    assert "sqliteVersion" in r.body


def test_list_exams_returns_seeded_exams(api_client):
    r = api_client.get("/exams")
    assert r.status == 200, f"Expected 200, got {r.status}: {r.raw_text}"
    assert isinstance(r.body, list) and len(r.body) >= 2
    names = [e["name"] for e in r.body]
    assert "Java Fundamentals" in names
    assert "SQL Fundamentals" in names
    for exam in r.body:
        assert set(exam.keys()) == {"id", "name", "specialty", "durationMinutes", "passingScore"}


def test_get_exam_by_id_returns_200(api_client):
    r = api_client.get("/exams/1")
    assert r.status == 200, f"Expected 200, got {r.status}: {r.raw_text}"
    assert r.body["id"] == 1
    assert r.body["name"] == "Java Fundamentals"
    assert r.body["durationMinutes"] == 30
    assert r.body["passingScore"] == 80


def test_get_nonexistent_exam_returns_404(api_client):
    r = api_client.get("/exams/999999")
    assert r.status == 404, f"Expected 404, got {r.status}: {r.raw_text}"
    assert r.body == {"status": 404, "message": "Exam not found: 999999"}


def test_get_invalid_exam_id_returns_400(api_client):
    r = api_client.get("/exams/abc")
    assert r.status == 400, f"Expected 400, got {r.status}: {r.raw_text}"
    assert r.body["status"] == 400
    assert "Invalid number" in r.body["message"]
