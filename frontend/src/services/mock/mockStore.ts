import {
  MOCK_EXAMPLE_ATTEMPT,
  MOCK_EXAMPLE_RESULT,
  MOCK_EXAMS,
  MOCK_QUESTIONS_BY_EXAM,
  MOCK_VALID_CANDIDATE_IDS,
} from './mockData';
import type { AttemptDto, ResultDto, SubmissionType } from '../../types/api';

const STORAGE_KEY = 'techcert_mock_state_v1';

export interface MockAttemptRecord {
  id: number;
  candidateId: number;
  examId: number;
  examVersionId: number;
  status: 'IN_PROGRESS' | 'SUBMITTED';
  startedAt: string;
  expiresAt: string;
  answers: Record<number, number>;
  result?: ResultDto;
}

export interface MockSimulationSettings {
  emptyCatalog: boolean;
  forceNetworkError: boolean;
  shortDurationSeconds: number | null;
  simulatedLatencyMs: number;
}

export interface MockStoreState {
  nextAttemptId: number;
  attempts: Record<number, MockAttemptRecord>;
  settings: MockSimulationSettings;
}

/**
 * Private server-side grading map simulated inside the mock backend.
 * Never exposed to UI components or candidate DTOs.
 */
const SIMULATED_SERVER_KEY: Record<number, number> = {
  101: 1011,
  102: 1022,
  103: 1033,
  104: 1044,
  105: 1051,
  201: 2011,
  202: 2023,
  203: 2032,
  204: 2044,
  205: 2052,
  301: 3012,
  302: 3022,
  303: 3033,
  304: 3042,
  305: 3053,
};

function createInitialState(): MockStoreState {
  const now = Date.now();
  const activeAttemptExpires = new Date(now + 24 * 60 * 1000).toISOString();
  const activeAttemptStarted = new Date(now - 6 * 60 * 1000).toISOString();

  // Seed candidate 101 with an active attempt on Exam 1, and candidate 102 with a submitted attempt on Exam 2
  const seedActive: MockAttemptRecord = {
    id: 9002,
    candidateId: 101,
    examId: 1,
    examVersionId: 1,
    status: 'IN_PROGRESS',
    startedAt: activeAttemptStarted,
    expiresAt: activeAttemptExpires,
    answers: {
      101: 1011,
    },
  };

  const seedSubmitted: MockAttemptRecord = {
    id: MOCK_EXAMPLE_ATTEMPT.id,
    candidateId: MOCK_EXAMPLE_ATTEMPT.candidateId,
    examId: MOCK_EXAMPLE_ATTEMPT.examId,
    examVersionId: MOCK_EXAMPLE_ATTEMPT.examVersionId,
    status: 'SUBMITTED',
    startedAt: MOCK_EXAMPLE_ATTEMPT.startedAt,
    expiresAt: MOCK_EXAMPLE_ATTEMPT.expiresAt,
    answers: {},
    result: MOCK_EXAMPLE_RESULT,
  };

  return {
    nextAttemptId: 9003,
    attempts: {
      [seedActive.id]: seedActive,
      [seedSubmitted.id]: seedSubmitted,
    },
    settings: {
      emptyCatalog: false,
      forceNetworkError: false,
      shortDurationSeconds: null,
      simulatedLatencyMs: 180,
    },
  };
}

let memoryFallbackState: MockStoreState | null = null;

function hasLocalStorage(): boolean {
  try {
    return typeof window !== 'undefined' && typeof window.localStorage !== 'undefined';
  } catch {
    return false;
  }
}

export function loadMockState(): MockStoreState {
  if (!hasLocalStorage()) {
    if (!memoryFallbackState) {
      memoryFallbackState = createInitialState();
    }
    return memoryFallbackState;
  }

  const raw = window.localStorage.getItem(STORAGE_KEY);
  if (!raw) {
    const initial = createInitialState();
    saveMockState(initial);
    return initial;
  }

  try {
    return JSON.parse(raw) as MockStoreState;
  } catch {
    const initial = createInitialState();
    saveMockState(initial);
    return initial;
  }
}

export function saveMockState(state: MockStoreState): void {
  if (!hasLocalStorage()) {
    memoryFallbackState = state;
    return;
  }
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

export function resetMockState(): MockStoreState {
  const fresh = createInitialState();
  saveMockState(fresh);
  return fresh;
}

export function updateMockSettings(patch: Partial<MockSimulationSettings>): MockSimulationSettings {
  const state = loadMockState();
  state.settings = { ...state.settings, ...patch };
  saveMockState(state);
  return state.settings;
}

export function getMockSettings(): MockSimulationSettings {
  return loadMockState().settings;
}

export function isValidMockCandidate(candidateId: number): boolean {
  return MOCK_VALID_CANDIDATE_IDS.includes(candidateId);
}

export function gradeMockAttempt(
  record: MockAttemptRecord,
  submissionType: SubmissionType,
  submittedAtIso: string,
): ResultDto {
  const questions = MOCK_QUESTIONS_BY_EXAM[record.examId] ?? [];
  const exam = MOCK_EXAMS.find((e) => e.id === record.examId);
  const passingScore = exam?.passingScore ?? 80;

  let totalPoints = 0;
  let earnedPoints = 0;
  let correctCount = 0;
  let wrongCount = 0;
  let unansweredCount = 0;

  for (const q of questions) {
    totalPoints += q.points;
    const chosen = record.answers[q.questionId];
    if (chosen == null) {
      unansweredCount += 1;
    } else if (SIMULATED_SERVER_KEY[q.questionId] === chosen) {
      earnedPoints += q.points;
      correctCount += 1;
    } else {
      wrongCount += 1;
    }
  }

  const scorePercent =
    totalPoints === 0 ? 0 : Math.round((earnedPoints * 10000) / totalPoints) / 100;
  const passed = earnedPoints * 100 >= passingScore * totalPoints;

  return {
    attemptId: record.id,
    examId: record.examId,
    status: 'SUBMITTED',
    submissionType,
    submittedAt: submittedAtIso,
    scorePercent,
    result: passed ? 'PASS' : 'FAIL',
    earnedPoints,
    totalPoints,
    correctCount,
    wrongCount,
    unansweredCount,
    feedback: passed
      ? 'Congratulations, you passed the exam.'
      : `You did not reach the passing score of ${passingScore}%.`,
  };
}

export function toAttemptDto(record: MockAttemptRecord, nowMs: number = Date.now()): AttemptDto {
  const expiresMs = Date.parse(record.expiresAt);
  const remainingSeconds =
    record.status === 'IN_PROGRESS' ? Math.max(0, Math.floor((expiresMs - nowMs) / 1000)) : 0;

  return {
    id: record.id,
    candidateId: record.candidateId,
    examId: record.examId,
    examVersionId: record.examVersionId,
    status: record.status,
    startedAt: record.startedAt,
    expiresAt: record.expiresAt,
    remainingSeconds,
    serverTime: new Date(nowMs).toISOString(),
  };
}
