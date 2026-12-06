def test_start_attempt_validation_errors(api_client):
    cases = [
        ({}, 400, "candidateId is required"),
        ({"candidateId": 0, "examId": 1}, 400, "candidateId is required"),
        ({"candidateId": -5, "examId": 1}, 400, "candidateId is required"),
        ({"candidateId": 1, "examId": 0}, 400, "examId is required"),
        ({"candidateId": 1, "examId": -1}, 400, "examId is required"),
        ({"candidateId": 999999, "examId": 1}, 404, "Candidate not found"),
        ({"candidateId": 1, "examId": 999999}, 404, "Exam not found"),
        ({"candidateId": 1, "examId": 1, "unexpected": True}, 400, "Invalid JSON body"),
    ]
    for body, expected_status, expected_msg in cases:
        r = api_client.post("/attempts", json_body=body)
        assert r.status == expected_status, f"Body={body}: got {r.status} {r.raw_text}"
        assert expected_msg in r.body["message"], f"Body={body}: got {r.body}"


def test_malformed_and_empty_json_bodies(api_client):
    r_bad = api_client.post("/attempts", raw_body="{not-valid-json")
    assert r_bad.status == 400, f"got {r_bad.status} {r_bad.raw_text}"
    assert r_bad.body == {"status": 400, "message": "Invalid JSON body"}

    r_empty = api_client.post("/attempts", raw_body="")
    assert r_empty.status == 400, f"got {r_empty.status} {r_empty.raw_text}"
    assert r_empty.body == {"status": 400, "message": "Request body is required"}


def test_invalid_question_positions_and_option_ids(api_client):
    cid = api_client.create_candidate("Validation Candidate")
    aid = api_client.post("/attempts", json_body={"candidateId": cid, "examId": 1}).body["id"]

    # Invalid positions
    for pos in [0, -1, 6, 99]:
        r = api_client.get(f"/attempts/{aid}/questions/{pos}")
        assert r.status == 404, f"pos={pos}: got {r.status} {r.raw_text}"

    r_nan = api_client.get(f"/attempts/{aid}/questions/abc")
    assert r_nan.status == 400

    # Invalid optionId payloads
    for body in [{}, {"optionId": 0}, {"optionId": -2}]:
        r = api_client.put(f"/attempts/{aid}/questions/1/answer", json_body=body)
        assert r.status == 400, f"body={body}: got {r.status} {r.raw_text}"
        assert r.body["message"] == "optionId is required"

    # Non-existent optionId
    r_missing = api_client.put(f"/attempts/{aid}/questions/1/answer", json_body={"optionId": 999999})
    assert r_missing.status == 400
    assert "does not belong to question 1" in r_missing.body["message"]

    # Option belonging to question 2 used on question 1
    q2 = api_client.get(f"/attempts/{aid}/questions/2").body
    q2_opt = q2["options"][0]["id"]
    r_cross = api_client.put(f"/attempts/{aid}/questions/1/answer", json_body={"optionId": q2_opt})
    assert r_cross.status == 400
    assert "does not belong to question 1" in r_cross.body["message"]


def test_unknown_routes(api_client):
    r1 = api_client.get("/attempts/1/unknown")
    assert r1.status == 404, f"Expected 404, got {r1.status}: {r1.raw_text}"

    r2 = api_client.post("/attempts/1/unknown", json_body={})
    assert r2.status == 404, f"Expected 404, got {r2.status}: {r2.raw_text}"

    r3 = api_client.get("/exams/1/extra")
    assert r3.status == 404, f"Expected 404 for /exams/1/extra, got {r3.status}: {r3.raw_text}"
    assert r3.body == {"status": 404, "message": "Unknown path"}


def test_unsupported_http_methods_return_405(api_client):
    for method, path in [("POST", "/health"), ("DELETE", "/exams/1"), ("DELETE", "/attempts/1")]:
        r = api_client.request(method, path)
        assert r.status == 405, f"{method} {path}: expected 405, got {r.status}: {r.raw_text}"
        assert "application/json" in r.content_type.lower(), f"{method} {path}: {r.content_type}"
        assert r.body == {"status": 405, "message": "Method not allowed"}


def test_result_before_submit_returns_409(api_client):
    cid = api_client.create_candidate("Early Result Candidate")
    aid = api_client.post("/attempts", json_body={"candidateId": cid, "examId": 1}).body["id"]
    r = api_client.get(f"/attempts/{aid}/result")
    assert r.status == 409, f"Expected 409, got {r.status}: {r.raw_text}"
    assert r.body == {"status": 409, "message": "Attempt is not submitted yet"}
