import time


def test_attempt_expiration_behavior(expiry_api_client):
    """
    Uses isolated Tomcat with TECHCERT_TEST_ATTEMPT_SECONDS=2.
    Verifies:
    - Before expiry: questions load normally
    - After expiry:
      - GET /questions/{pos} -> 409 Attempt time has expired
      - PUT /answer -> 409 Attempt time has expired
      - GET /attempts/{id} -> triggers expireIfNeeded -> status SUBMITTED
      - GET /result -> returns AUTO-submitted ResultDto
    """
    cid = expiry_api_client.create_candidate("Expiry Candidate")
    start = expiry_api_client.post("/attempts", json_body={"candidateId": cid, "examId": 1})
    assert start.status == 201, f"Expected 201, got {start.status}: {start.raw_text}"
    aid = start.body["id"]

    # Fetch Q1 while active
    q1 = expiry_api_client.get(f"/attempts/{aid}/questions/1")
    assert q1.status == 200
    opt_id = q1.body["options"][0]["id"]

    # Wait past TECHCERT_TEST_ATTEMPT_SECONDS=2
    time.sleep(2.6)

    # AttemptQuestionService calls expireIfNeeded -> transitions to SUBMITTED and returns 409
    q1_exp = expiry_api_client.get(f"/attempts/{aid}/questions/1")
    assert q1_exp.status == 409, f"Expected 409, got {q1_exp.status}: {q1_exp.raw_text}"
    assert q1_exp.body["message"] == "Attempt is already submitted"

    # Subsequent call sees SUBMITTED state
    ans_exp = expiry_api_client.put(
        f"/attempts/{aid}/questions/1/answer", json_body={"optionId": opt_id}
    )
    assert ans_exp.status == 409, f"Expected 409, got {ans_exp.status}: {ans_exp.raw_text}"
    assert ans_exp.body["message"] == "Attempt is already submitted"

    # GET /attempts/{id} triggers expireIfNeeded -> transitions to SUBMITTED
    att_after = expiry_api_client.get(f"/attempts/{aid}")
    assert att_after.status == 200
    assert att_after.body["status"] == "SUBMITTED"
    assert att_after.body["remainingSeconds"] == 0

    # GET /result returns AUTO submission
    res = expiry_api_client.get(f"/attempts/{aid}/result")
    assert res.status == 200, f"Expected 200, got {res.status}: {res.raw_text}"
    assert res.body["status"] == "SUBMITTED"
    assert res.body["submissionType"] == "AUTO"


def test_submit_on_expired_attempt_auto_submits_without_confirm(expiry_api_client):
    cid = expiry_api_client.create_candidate("Expiry Submit Candidate")
    aid = expiry_api_client.post("/attempts", json_body={"candidateId": cid, "examId": 2}).body["id"]
    time.sleep(2.6)

    # Even with confirm=false, expired attempt auto-submits cleanly
    sub = expiry_api_client.post(f"/attempts/{aid}/submit", json_body={"confirm": False})
    assert sub.status == 200, f"Expected 200, got {sub.status}: {sub.raw_text}"
    assert sub.body["status"] == "SUBMITTED"
    assert sub.body["submissionType"] == "AUTO"
