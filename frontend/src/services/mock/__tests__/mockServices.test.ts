import { beforeEach, describe, expect, it, vi } from 'vitest';
import { mockExamService } from '../mockExamService';
import { mockAttemptService } from '../mockAttemptService';
import { resetMockState, updateMockSettings } from '../mockStore';
import { isServiceError } from '../../../types/errors';

describe('Phase 1 mock services', () => {
  beforeEach(() => {
    vi.useRealTimers();
    resetMockState();
    updateMockSettings({ simulatedLatencyMs: 0 });
  });

  it('lists exams and supports empty catalog simulation', async () => {
    const exams = await mockExamService.listExams();
    expect(exams.length).toBeGreaterThanOrEqual(2);
    expect(exams[0]).toMatchObject({
      durationMinutes: 30,
      passingScore: 80,
    });

    updateMockSettings({ emptyCatalog: true });
    const empty = await mockExamService.listExams();
    expect(empty).toEqual([]);
  });

  it('rejects missing exam and invalid/missing candidate IDs', async () => {
    await expect(mockExamService.getExam(999)).rejects.toMatchObject({
      status: 404,
      code: 'EXAM_NOT_FOUND',
    });

    await expect(mockAttemptService.startAttempt(0, 1)).rejects.toMatchObject({
      status: 400,
      code: 'INVALID_CANDIDATE_ID',
    });

    await expect(mockAttemptService.startAttempt(999, 1)).rejects.toMatchObject({
      status: 404,
      code: 'CANDIDATE_NOT_FOUND',
    });
  });

  it('enforces one active attempt across exams and one attempt per exam', async () => {
    // Candidate 101 has pre-seeded active attempt on exam 1
    await expect(mockAttemptService.startAttempt(101, 2)).rejects.toMatchObject({
      status: 409,
      code: 'ACTIVE_ATTEMPT_EXISTS',
    });

    // Candidate 102 has pre-seeded submitted attempt on exam 2
    await expect(mockAttemptService.startAttempt(102, 2)).rejects.toMatchObject({
      status: 409,
      code: 'EXISTING_ATTEMPT',
    });
  });

  it('runs full candidate attempt flow without exposing answer keys', async () => {
    const attempt = await mockAttemptService.startAttempt(1, 1);
    expect(attempt.status).toBe('IN_PROGRESS');
    expect(attempt.remainingSeconds).toBeGreaterThan(1700);

    const q1 = await mockAttemptService.getQuestion(attempt.id, 1);
    expect(q1.position).toBe(1);
    expect(q1.totalQuestions).toBe(5);
    expect(q1.selectedOptionId).toBeNull();
    for (const opt of q1.options) {
      expect(opt).not.toHaveProperty('isCorrect');
      expect(opt).not.toHaveProperty('correct');
    }

    // Save and change answer
    const saved1 = await mockAttemptService.saveAnswer(attempt.id, 1, q1.options[1].id);
    expect(saved1.optionId).toBe(q1.options[1].id);

    const saved2 = await mockAttemptService.saveAnswer(attempt.id, 1, q1.options[0].id);
    expect(saved2.optionId).toBe(q1.options[0].id);

    const q1Reloaded = await mockAttemptService.getQuestion(attempt.id, 1);
    expect(q1Reloaded.selectedOptionId).toBe(q1.options[0].id);

    // Require confirmation on manual submit
    await expect(mockAttemptService.submitAttempt(attempt.id, false)).rejects.toMatchObject({
      status: 400,
      code: 'CONFIRMATION_REQUIRED',
    });

    const result = await mockAttemptService.submitAttempt(attempt.id, true);
    expect(result.status).toBe('SUBMITTED');
    expect(result.submissionType).toBe('MANUAL');
    expect(result.correctCount).toBe(1);
    expect(result.wrongCount).toBe(0);
    expect(result.unansweredCount).toBe(4);
    expect(result).not.toHaveProperty('answers');
    expect(result).not.toHaveProperty('correctOptionIds');
  });

  it('auto-submits when expiresAt passes and blocks further answer changes', async () => {
    vi.useFakeTimers();
    const baseTime = new Date('2026-11-26T15:00:00.000Z');
    vi.setSystemTime(baseTime);

    updateMockSettings({ shortDurationSeconds: 10 });
    const attempt = await mockAttemptService.startAttempt(103, 1);
    expect(attempt.remainingSeconds).toBe(10);

    vi.setSystemTime(new Date(baseTime.getTime() + 11_000));

    let caught: unknown;
    try {
      await mockAttemptService.getQuestion(attempt.id, 1);
    } catch (err) {
      caught = err;
    }
    expect(isServiceError(caught)).toBe(true);
    expect((caught as { code: string }).code).toBe('ATTEMPT_EXPIRED');

    const result = await mockAttemptService.getResult(attempt.id);
    expect(result.status).toBe('SUBMITTED');
    expect(result.submissionType).toBe('AUTO');
    expect(result.unansweredCount).toBe(5);
  });
});
