def test_admin_endpoints_reject_missing_and_invalid_api_key(api_client):
    for headers in [None, {"X-API-Key": ""}, {"X-API-Key": "wrong-key"}]:
        r_get = api_client.get("/admin/exams/1/versions", headers=headers)
        assert r_get.status == 401, f"GET versions headers={headers}: {r_get.status} {r_get.raw_text}"
        assert r_get.body == {"status": 401, "message": "Missing or invalid API key"}

        r_put = api_client.put("/admin/exams/1", json_body={"name": "Nope"}, headers=headers)
        assert r_put.status == 401, f"PUT exam headers={headers}: {r_put.status} {r_put.raw_text}"
        assert r_put.body == {"status": 401, "message": "Missing or invalid API key"}


def test_admin_endpoints_succeed_with_valid_api_key(api_client):
    hdrs = {"X-API-Key": api_client.admin_key}
    r_list = api_client.get("/admin/exams/2/versions", headers=hdrs)
    assert r_list.status == 200, f"Expected 200, got {r_list.status}: {r_list.raw_text}"
    assert isinstance(r_list.body, list) and len(r_list.body) >= 1
    assert r_list.body[0]["examId"] == 2
    assert r_list.body[0]["questionCount"] == 5

    # No-op update must be rejected with 400
    r_noop = api_client.put("/admin/exams/2", json_body={}, headers=hdrs)
    assert r_noop.status == 400, f"Expected 400 for empty update, got {r_noop.status}: {r_noop.raw_text}"


def test_sql_injection_probes_are_rejected_cleanly(api_client):
    r1 = api_client.get("/exams/1%20OR%201=1")
    assert r1.status == 400, f"Expected 400, got {r1.status}: {r1.raw_text}"

    r2 = api_client.get("/attempts/1'OR'1'='1")
    assert r2.status == 400, f"Expected 400, got {r2.status}: {r2.raw_text}"

    r3 = api_client.post("/attempts", json_body={"candidateId": "1 OR 1=1", "examId": 1})
    assert r3.status == 400, f"Expected 400, got {r3.status}: {r3.raw_text}"


def test_candidate_endpoints_expose_no_answer_keys(api_client):
    cid = api_client.create_candidate("Security Check Candidate")
    aid = api_client.post("/attempts", json_body={"candidateId": cid, "examId": 1}).body["id"]
    for pos in range(1, 6):
        q = api_client.get(f"/attempts/{aid}/questions/{pos}")
        assert q.status == 200
        for opt in q.body["options"]:
            assert set(opt.keys()) == {"id", "position", "text"}
    sub = api_client.post(f"/attempts/{aid}/submit", json_body={"confirm": True})
    assert sub.status == 200
    assert "is_correct" not in sub.raw_text.lower()
    assert "correctoption" not in sub.raw_text.lower()
