def test_regression_question_position_integer_overflow(api_client):
    """
    Phase 2 Regression Test:
    GET /api/attempts/{id}/questions/4294967297 (2^32 + 1).
    Intended valid position range is 1..N (32-bit int). Values exceeding Integer.MAX_VALUE
    must be rejected with 400 or 404, NOT silently truncated via (int) cast to position 1.
    """
    cid = api_client.create_candidate("Regression Overflow Candidate")
    aid = api_client.post("/attempts", json_body={"candidateId": cid, "examId": 1}).body["id"]

    r = api_client.get(f"/attempts/{aid}/questions/4294967297")
    assert r.status in (400, 404), (
        f"Integer overflow defect reproduced: expected 400 or 404 for position=4294967297, "
        f"but got {r.status}: {r.raw_text}"
    )
