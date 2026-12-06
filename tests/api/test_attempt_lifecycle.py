def test_full_candidate_attempt_lifecycle(api_client):
    cid = api_client.create_candidate("Lifecycle Candidate")

    # 1. Start attempt
    start = api_client.post("/attempts", json_body={"candidateId": cid, "examId": 1})
    assert start.status == 201, f"Expected 201, got {start.status}: {start.raw_text}"
    aid = start.body["id"]
    assert start.body["candidateId"] == cid
    assert start.body["examId"] == 1
    assert start.body["status"] == "IN_PROGRESS"
    assert start.body["remainingSeconds"] > 0

    # 2. Retrieve attempt
    fetched = api_client.get(f"/attempts/{aid}")
    assert fetched.status == 200, f"Expected 200, got {fetched.status}: {fetched.raw_text}"
    assert fetched.body["id"] == aid
    assert fetched.body["status"] == "IN_PROGRESS"

    # 3. Retrieve all 5 questions & verify no answer key
    questions = []
    for pos in range(1, 6):
        q = api_client.get(f"/attempts/{aid}/questions/{pos}")
        assert q.status == 200, f"Expected 200 for pos={pos}, got {q.status}: {q.raw_text}"
        assert q.body["position"] == pos
        assert q.body["totalQuestions"] == 5
        assert len(q.body["options"]) == 4
        assert q.body["selectedOptionId"] is None
        assert "is_correct" not in q.raw_text.lower()
        for opt in q.body["options"]:
            assert set(opt.keys()) == {"id", "position", "text"}
        questions.append(q.body)

    # 4. Save and update answer on Q1
    opt_wrong = questions[0]["options"][1]["id"]
    opt_correct = questions[0]["options"][0]["id"]
    s1 = api_client.put(f"/attempts/{aid}/questions/1/answer", json_body={"optionId": opt_wrong})
    assert s1.status == 200, f"Expected 200, got {s1.status}: {s1.raw_text}"
    assert s1.body["optionId"] == opt_wrong

    s2 = api_client.put(f"/attempts/{aid}/questions/1/answer", json_body={"optionId": opt_correct})
    assert s2.status == 200, f"Expected 200, got {s2.status}: {s2.raw_text}"
    assert s2.body["optionId"] == opt_correct

    # Verify persisted selection on Q1
    q1_reloaded = api_client.get(f"/attempts/{aid}/questions/1")
    assert q1_reloaded.status == 200
    assert q1_reloaded.body["selectedOptionId"] == opt_correct

    # 5. Submit attempt
    sub = api_client.post(f"/attempts/{aid}/submit", json_body={"confirm": True})
    assert sub.status == 200, f"Expected 200, got {sub.status}: {sub.raw_text}"
    assert sub.body["attemptId"] == aid
    assert sub.body["status"] == "SUBMITTED"
    assert sub.body["submissionType"] == "MANUAL"
    assert sub.body["correctCount"] == 1
    assert sub.body["wrongCount"] == 0
    assert sub.body["unansweredCount"] == 4

    # 6. Retrieve persisted result
    res = api_client.get(f"/attempts/{aid}/result")
    assert res.status == 200, f"Expected 200, got {res.status}: {res.raw_text}"
    assert res.body == sub.body
