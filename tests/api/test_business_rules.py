def test_one_attempt_per_candidate_per_exam(api_client):
    cid = api_client.create_candidate("Duplicate Exam Candidate")
    r1 = api_client.post("/attempts", json_body={"candidateId": cid, "examId": 1})
    assert r1.status == 201
    aid = r1.body["id"]

    # Even while IN_PROGRESS, duplicate same exam -> 409
    r2 = api_client.post("/attempts", json_body={"candidateId": cid, "examId": 1})
    assert r2.status == 409, f"Expected 409, got {r2.status}: {r2.raw_text}"
    assert "already has an attempt" in r2.body["message"]

    # After submission, still 409 for same exam
    api_client.post(f"/attempts/{aid}/submit", json_body={"confirm": True})
    r3 = api_client.post("/attempts", json_body={"candidateId": cid, "examId": 1})
    assert r3.status == 409, f"Expected 409, got {r3.status}: {r3.raw_text}"


def test_one_active_attempt_across_exams(api_client):
    cid = api_client.create_candidate("Active Attempt Candidate")
    r1 = api_client.post("/attempts", json_body={"candidateId": cid, "examId": 1})
    assert r1.status == 201
    aid = r1.body["id"]

    # Trying a DIFFERENT exam while exam 1 is IN_PROGRESS -> 409
    r2 = api_client.post("/attempts", json_body={"candidateId": cid, "examId": 2})
    assert r2.status == 409, f"Expected 409, got {r2.status}: {r2.raw_text}"
    assert "already has an active attempt" in r2.body["message"]

    # After submitting exam 1, candidate CAN start exam 2
    api_client.post(f"/attempts/{aid}/submit", json_body={"confirm": True})
    r3 = api_client.post("/attempts", json_body={"candidateId": cid, "examId": 2})
    assert r3.status == 201, f"Expected 201 after submit, got {r3.status}: {r3.raw_text}"


def test_submission_requires_confirm_true(api_client):
    cid = api_client.create_candidate("Confirm Candidate")
    aid = api_client.post("/attempts", json_body={"candidateId": cid, "examId": 1}).body["id"]

    for payload in [{}, {"confirm": False}, {"confirm": None}]:
        r = api_client.post(f"/attempts/{aid}/submit", json_body=payload)
        assert r.status == 400, f"Expected 400 for {payload}, got {r.status}: {r.raw_text}"
        assert "Confirmation required" in r.body["message"]


def test_double_submit_and_operations_after_submission_return_409(api_client):
    cid = api_client.create_candidate("Post Submit Candidate")
    aid = api_client.post("/attempts/{id}" if False else "/attempts", json_body={"candidateId": cid, "examId": 1}).body["id"]
    q1 = api_client.get(f"/attempts/{aid}/questions/1").body
    opt_id = q1["options"][0]["id"]

    sub1 = api_client.post(f"/attempts/{aid}/submit", json_body={"confirm": True})
    assert sub1.status == 200

    sub2 = api_client.post(f"/attempts/{aid}/submit", json_body={"confirm": True})
    assert sub2.status == 409, f"Expected 409, got {sub2.status}: {sub2.raw_text}"

    get_q = api_client.get(f"/attempts/{aid}/questions/1")
    assert get_q.status == 409, f"Expected 409, got {get_q.status}: {get_q.raw_text}"

    put_a = api_client.put(f"/attempts/{aid}/questions/1/answer", json_body={"optionId": opt_id})
    assert put_a.status == 409, f"Expected 409, got {put_a.status}: {put_a.raw_text}"


def test_grading_pass_and_fail_thresholds(api_client):
    # Exam 2 (SQL Fundamentals) question points: 1, 1, 2, 2, 3 (total = 9), passingScore = 80%
    # Correct indices in DataSeeder: Q1=0, Q2=2, Q3=1, Q4=3, Q5=1
    # Case A: Q1, Q3, Q4, Q5 correct = 8/9 = 88.89% -> PASS
    cid_pass = api_client.create_candidate("Passing Candidate")
    aid_pass = api_client.post("/attempts", json_body={"candidateId": cid_pass, "examId": 2}).body["id"]
    correct_idx_map = {1: 0, 2: 0, 3: 1, 4: 3, 5: 1}  # Q2 idx 0 is wrong
    for pos, idx in correct_idx_map.items():
        q = api_client.get(f"/attempts/{aid_pass}/questions/{pos}").body
        api_client.put(
            f"/attempts/{aid_pass}/questions/{pos}/answer",
            json_body={"optionId": q["options"][idx]["id"]},
        )
    res_pass = api_client.post(f"/attempts/{aid_pass}/submit", json_body={"confirm": True})
    assert res_pass.status == 200
    assert res_pass.body["earnedPoints"] == 8
    assert res_pass.body["totalPoints"] == 9
    assert res_pass.body["scorePercent"] == 88.89
    assert res_pass.body["result"] == "PASS"

    # Case B: Q1, Q2, Q3, Q4 correct = 6/9 = 66.67% -> FAIL
    cid_fail = api_client.create_candidate("Failing Candidate")
    aid_fail = api_client.post("/attempts", json_body={"candidateId": cid_fail, "examId": 2}).body["id"]
    fail_idx_map = {1: 0, 2: 2, 3: 1, 4: 3, 5: 0}  # Q5 idx 0 is wrong (3 pts)
    for pos, idx in fail_idx_map.items():
        q = api_client.get(f"/attempts/{aid_fail}/questions/{pos}").body
        api_client.put(
            f"/attempts/{aid_fail}/questions/{pos}/answer",
            json_body={"optionId": q["options"][idx]["id"]},
        )
    res_fail = api_client.post(f"/attempts/{aid_fail}/submit", json_body={"confirm": True})
    assert res_fail.status == 200
    assert res_fail.body["earnedPoints"] == 6
    assert res_fail.body["totalPoints"] == 9
    assert res_fail.body["scorePercent"] == 66.67
    assert res_fail.body["result"] == "FAIL"


def test_exam_version_pinned_to_attempt(api_client):
    cid = api_client.create_candidate("Version Pin Candidate")
    start = api_client.post("/attempts", json_body={"candidateId": cid, "examId": 1})
    assert start.status == 201
    v_before = start.body["examVersionId"]
    aid = start.body["id"]

    # Admin updates exam 1 passingScore to 50 -> creates new exam version
    upd = api_client.put(
        "/admin/exams/1",
        json_body={"passingScore": 50},
        headers={"X-API-Key": api_client.admin_key},
    )
    assert upd.status == 201, f"Expected 201, got {upd.status}: {upd.raw_text}"
    try:
        v_after = upd.body["versionId"]
        assert v_after != v_before

        # Existing attempt remains pinned to v_before
        att = api_client.get(f"/attempts/{aid}")
        assert att.status == 200
        assert att.body["examVersionId"] == v_before

        # New attempt by another candidate uses the new version v_after
        cid2 = api_client.create_candidate("New Version Candidate")
        start2 = api_client.post("/attempts", json_body={"candidateId": cid2, "examId": 1})
        assert start2.status == 201
        assert start2.body["examVersionId"] == v_after
    finally:
        # Restore passingScore=80 so other order-independent tests see the seeded threshold
        api_client.put(
            "/admin/exams/1",
            json_body={"passingScore": 80},
            headers={"X-API-Key": api_client.admin_key},
        )
