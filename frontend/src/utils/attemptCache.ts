import type { AttemptDto, ExamSummaryDto } from '../types/api';

const CACHE_KEY = 'techcert_attempt_cache_v1';

interface AttemptCacheData {
  /** Maps "candidateId:examId" -> attemptId */
  byCandidateExam: Record<string, number>;
  /** Maps candidateId -> last known active attemptId */
  activeByCandidate: Record<string, number>;
  /** Maps examVersionId -> ExamSummaryDto snapshot captured when attempt started */
  examVersionSnapshots: Record<string, ExamSummaryDto>;
}

const emptyCache = (): AttemptCacheData => ({
  byCandidateExam: {},
  activeByCandidate: {},
  examVersionSnapshots: {},
});

let memoryCache: AttemptCacheData = emptyCache();

function hasStorage(): boolean {
  try {
    return typeof window !== 'undefined' && typeof window.localStorage !== 'undefined';
  } catch {
    return false;
  }
}

function readCache(): AttemptCacheData {
  if (!hasStorage()) {
    return memoryCache;
  }
  const raw = window.localStorage.getItem(CACHE_KEY);
  if (!raw) return emptyCache();
  try {
    const parsed = JSON.parse(raw) as Partial<AttemptCacheData>;
    return {
      byCandidateExam: parsed.byCandidateExam ?? {},
      activeByCandidate: parsed.activeByCandidate ?? {},
      examVersionSnapshots: parsed.examVersionSnapshots ?? {},
    };
  } catch {
    return emptyCache();
  }
}

function writeCache(data: AttemptCacheData): void {
  if (!hasStorage()) {
    memoryCache = data;
    return;
  }
  try {
    window.localStorage.setItem(CACHE_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage quota / privacy mode errors
  }
}

function candidateExamKey(candidateId: number, examId: number): string {
  return `${candidateId}:${examId}`;
}

/**
 * Records an attempt locally so the UI can recover attemptId after 409 Conflict
 * or page navigation when the backend does not expose candidate-level lookup.
 */
export function recordAttemptMetadata(attempt: AttemptDto, examSnapshot?: ExamSummaryDto): void {
  const data = readCache();
  data.byCandidateExam[candidateExamKey(attempt.candidateId, attempt.examId)] = attempt.id;

  if (attempt.status === 'IN_PROGRESS') {
    data.activeByCandidate[String(attempt.candidateId)] = attempt.id;
  } else if (data.activeByCandidate[String(attempt.candidateId)] === attempt.id) {
    delete data.activeByCandidate[String(attempt.candidateId)];
  }

  if (examSnapshot) {
    data.examVersionSnapshots[String(attempt.examVersionId)] = { ...examSnapshot };
  }

  writeCache(data);
}

export function markAttemptCompletedInCache(attemptId: number, candidateId?: number): void {
  const data = readCache();
  if (candidateId !== undefined) {
    if (data.activeByCandidate[String(candidateId)] === attemptId) {
      delete data.activeByCandidate[String(candidateId)];
    }
  } else {
    for (const [cid, aid] of Object.entries(data.activeByCandidate)) {
      if (aid === attemptId) {
        delete data.activeByCandidate[cid];
      }
    }
  }
  writeCache(data);
}

export function getCachedAttemptForCandidateExam(
  candidateId: number,
  examId: number,
): number | null {
  const data = readCache();
  return data.byCandidateExam[candidateExamKey(candidateId, examId)] ?? null;
}

export function getCachedActiveAttemptForCandidate(candidateId: number): number | null {
  const data = readCache();
  return data.activeByCandidate[String(candidateId)] ?? null;
}

export function getAnyCachedActiveAttemptId(): number | null {
  const data = readCache();
  const ids = Object.values(data.activeByCandidate);
  return ids.length > 0 ? ids[ids.length - 1] : null;
}

export function getCachedExamSnapshot(examVersionId: number): ExamSummaryDto | null {
  const data = readCache();
  return data.examVersionSnapshots[String(examVersionId)] ?? null;
}

export function clearAttemptCache(): void {
  memoryCache = emptyCache();
  if (hasStorage()) {
    window.localStorage.removeItem(CACHE_KEY);
  }
}
