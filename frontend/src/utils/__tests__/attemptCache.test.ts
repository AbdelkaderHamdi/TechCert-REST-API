import { beforeEach, describe, expect, it } from 'vitest';
import type { AttemptDto, ExamSummaryDto } from '../../types/api';
import {
  clearAttemptCache,
  getAnyCachedActiveAttemptId,
  getCachedActiveAttemptForCandidate,
  getCachedAttemptForCandidateExam,
  getCachedExamSnapshot,
  markAttemptCompletedInCache,
  recordAttemptMetadata,
} from '../attemptCache';

describe('attemptCache', () => {
  beforeEach(() => {
    clearAttemptCache();
  });

  const examSnapshot: ExamSummaryDto = {
    id: 1,
    name: 'Java Fundamentals v1',
    specialty: 'Java',
    durationMinutes: 30,
    passingScore: 80,
  };

  const activeAttempt: AttemptDto = {
    id: 55,
    candidateId: 2,
    examId: 1,
    examVersionId: 12,
    status: 'IN_PROGRESS',
    startedAt: '2026-11-27T14:00:00Z',
    expiresAt: '2026-11-27T14:30:00Z',
    remainingSeconds: 1800,
    serverTime: '2026-11-27T14:00:00Z',
  };

  it('stores and recovers active attempts and pinned exam snapshots', () => {
    recordAttemptMetadata(activeAttempt, examSnapshot);

    expect(getCachedAttemptForCandidateExam(2, 1)).toBe(55);
    expect(getCachedActiveAttemptForCandidate(2)).toBe(55);
    expect(getAnyCachedActiveAttemptId()).toBe(55);
    expect(getCachedExamSnapshot(12)).toEqual(examSnapshot);

    markAttemptCompletedInCache(55, 2);

    expect(getCachedActiveAttemptForCandidate(2)).toBeNull();
    expect(getAnyCachedActiveAttemptId()).toBeNull();
    // Historical candidate:exam mapping remains so result link can still be recovered
    expect(getCachedAttemptForCandidateExam(2, 1)).toBe(55);
  });
});
