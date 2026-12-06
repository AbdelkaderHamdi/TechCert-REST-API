import type { AttemptServiceContract } from '../contracts';
import type {
  AnswerSavedDto,
  AttemptDto,
  QuestionDto,
  ResultDto,
} from '../../types/api';
import { ServiceError } from '../../types/errors';
import { MOCK_EXAMS, MOCK_QUESTIONS_BY_EXAM } from './mockData';
import {
  gradeMockAttempt,
  isValidMockCandidate,
  loadMockState,
  saveMockState,
  toAttemptDto,
  type MockAttemptRecord,
  type MockStoreState,
} from './mockStore';

async function delay(ms: number): Promise<void> {
  if (ms <= 0) return;
  await new Promise((resolve) => setTimeout(resolve, ms));
}

function expireRecordIfNeeded(record: MockAttemptRecord, nowMs: number): boolean {
  if (record.status === 'IN_PROGRESS' && nowMs >= Date.parse(record.expiresAt)) {
    record.status = 'SUBMITTED';
    record.result = gradeMockAttempt(record, 'AUTO', record.expiresAt);
    return true;
  }
  return false;
}

function expireAllOverdue(state: MockStoreState, nowMs: number): void {
  let changed = false;
  for (const record of Object.values(state.attempts)) {
    if (expireRecordIfNeeded(record, nowMs)) {
      changed = true;
    }
  }
  if (changed) {
    saveMockState(state);
  }
}

function assertNetwork(state: MockStoreState): Promise<void> {
  return delay(state.settings.simulatedLatencyMs).then(() => {
    if (state.settings.forceNetworkError) {
      throw new ServiceError(
        0,
        'Unable to reach the TechCert server. Please check your connection and try again.',
        'NETWORK_ERROR',
      );
    }
  });
}

function loadActiveRecord(
  state: MockStoreState,
  attemptId: number,
  nowMs: number,
): MockAttemptRecord {
  const record = state.attempts[attemptId];
  if (!record) {
    throw new ServiceError(404, `Attempt not found: ${attemptId}`, 'ATTEMPT_NOT_FOUND');
  }
  if (record.status !== 'IN_PROGRESS') {
    throw new ServiceError(409, 'Attempt is already submitted', 'ATTEMPT_SUBMITTED');
  }
  if (nowMs >= Date.parse(record.expiresAt)) {
    // Auto-submit overdue attempt on access
    expireRecordIfNeeded(record, nowMs);
    saveMockState(state);
    throw new ServiceError(409, 'Attempt time has expired', 'ATTEMPT_EXPIRED');
  }
  return record;
}

export const mockAttemptService: AttemptServiceContract = {
  async startAttempt(candidateId: number, examId: number): Promise<AttemptDto> {
    const state = loadMockState();
    await assertNetwork(state);

    if (!Number.isInteger(candidateId) || candidateId <= 0) {
      throw new ServiceError(400, 'candidateId is required', 'INVALID_CANDIDATE_ID');
    }
    if (!Number.isInteger(examId) || examId <= 0) {
      throw new ServiceError(400, 'examId is required', 'UNKNOWN_ERROR');
    }

    const nowMs = Date.now();
    expireAllOverdue(state, nowMs);

    if (!isValidMockCandidate(candidateId)) {
      throw new ServiceError(404, `Candidate not found: ${candidateId}`, 'CANDIDATE_NOT_FOUND');
    }

    const exam = MOCK_EXAMS.find((e) => e.id === examId);
    if (!exam) {
      throw new ServiceError(404, `Exam not found: ${examId}`, 'EXAM_NOT_FOUND');
    }

    const existingForExam = Object.values(state.attempts).find(
      (a) => a.candidateId === candidateId && a.examId === examId,
    );
    if (existingForExam) {
      throw new ServiceError(
        409,
        'Candidate already has an attempt for this exam',
        'EXISTING_ATTEMPT',
      );
    }

    const activeForCandidate = Object.values(state.attempts).find(
      (a) => a.candidateId === candidateId && a.status === 'IN_PROGRESS',
    );
    if (activeForCandidate) {
      throw new ServiceError(
        409,
        'Candidate already has an active attempt',
        'ACTIVE_ATTEMPT_EXISTS',
      );
    }

    const durationSeconds =
      state.settings.shortDurationSeconds && state.settings.shortDurationSeconds > 0
        ? state.settings.shortDurationSeconds
        : exam.durationMinutes * 60;

    const id = state.nextAttemptId;
    state.nextAttemptId += 1;

    const startedAt = new Date(nowMs).toISOString();
    const expiresAt = new Date(nowMs + durationSeconds * 1000).toISOString();

    const record: MockAttemptRecord = {
      id,
      candidateId,
      examId,
      examVersionId: exam.id,
      status: 'IN_PROGRESS',
      startedAt,
      expiresAt,
      answers: {},
    };

    state.attempts[id] = record;
    saveMockState(state);

    return toAttemptDto(record, Date.now());
  },

  async getAttempt(attemptId: number): Promise<AttemptDto> {
    const state = loadMockState();
    await assertNetwork(state);

    const record = state.attempts[attemptId];
    if (!record) {
      throw new ServiceError(404, `Attempt not found: ${attemptId}`, 'ATTEMPT_NOT_FOUND');
    }

    const nowMs = Date.now();
    if (expireRecordIfNeeded(record, nowMs)) {
      saveMockState(state);
    }

    return toAttemptDto(record, nowMs);
  },

  async getQuestion(attemptId: number, position: number): Promise<QuestionDto> {
    const state = loadMockState();
    await assertNetwork(state);

    const nowMs = Date.now();
    const record = loadActiveRecord(state, attemptId, nowMs);

    const questions = MOCK_QUESTIONS_BY_EXAM[record.examId] ?? [];
    const question = questions.find((q) => q.position === position);
    if (!question) {
      throw new ServiceError(
        404,
        `Question not found at position ${position}`,
        'QUESTION_NOT_FOUND',
      );
    }

    const remainingSeconds = Math.max(
      0,
      Math.floor((Date.parse(record.expiresAt) - nowMs) / 1000),
    );

    return {
      attemptId,
      position: question.position,
      totalQuestions: questions.length,
      questionId: question.questionId,
      text: question.text,
      points: question.points,
      options: question.options.map((o) => ({ ...o })),
      selectedOptionId: record.answers[question.questionId] ?? null,
      remainingSeconds,
    };
  },

  async saveAnswer(attemptId: number, position: number, optionId: number): Promise<AnswerSavedDto> {
    const state = loadMockState();
    await assertNetwork(state);

    if (!Number.isInteger(optionId) || optionId <= 0) {
      throw new ServiceError(400, 'optionId is required', 'INVALID_OPTION');
    }

    const nowMs = Date.now();
    const record = loadActiveRecord(state, attemptId, nowMs);

    const questions = MOCK_QUESTIONS_BY_EXAM[record.examId] ?? [];
    const question = questions.find((q) => q.position === position);
    if (!question) {
      throw new ServiceError(
        404,
        `Question not found at position ${position}`,
        'QUESTION_NOT_FOUND',
      );
    }

    const validOption = question.options.some((o) => o.id === optionId);
    if (!validOption) {
      throw new ServiceError(
        400,
        `Option ${optionId} does not belong to question ${position}`,
        'INVALID_OPTION',
      );
    }

    record.answers[question.questionId] = optionId;
    saveMockState(state);

    const remainingSeconds = Math.max(
      0,
      Math.floor((Date.parse(record.expiresAt) - nowMs) / 1000),
    );

    return {
      position: question.position,
      questionId: question.questionId,
      optionId,
      remainingSeconds,
    };
  },

  async submitAttempt(attemptId: number, confirm: boolean): Promise<ResultDto> {
    const state = loadMockState();
    await assertNetwork(state);

    const record = state.attempts[attemptId];
    if (!record) {
      throw new ServiceError(404, `Attempt not found: ${attemptId}`, 'ATTEMPT_NOT_FOUND');
    }

    const nowMs = Date.now();

    // Matches backend: if overdue while IN_PROGRESS, auto-submit even without confirm
    if (record.status === 'IN_PROGRESS' && nowMs >= Date.parse(record.expiresAt)) {
      expireRecordIfNeeded(record, nowMs);
      saveMockState(state);
      return { ...record.result! };
    }

    if (record.status === 'SUBMITTED') {
      throw new ServiceError(409, 'Attempt is already submitted', 'ATTEMPT_SUBMITTED');
    }

    if (confirm !== true) {
      throw new ServiceError(
        400,
        'Confirmation required: send {"confirm": true}',
        'CONFIRMATION_REQUIRED',
      );
    }

    record.status = 'SUBMITTED';
    record.result = gradeMockAttempt(record, 'MANUAL', new Date(nowMs).toISOString());
    saveMockState(state);

    return { ...record.result };
  },

  async getResult(attemptId: number): Promise<ResultDto> {
    const state = loadMockState();
    await assertNetwork(state);

    const record = state.attempts[attemptId];
    if (!record) {
      throw new ServiceError(404, `Attempt not found: ${attemptId}`, 'ATTEMPT_NOT_FOUND');
    }

    const nowMs = Date.now();
    if (expireRecordIfNeeded(record, nowMs)) {
      saveMockState(state);
    }

    if (record.status !== 'SUBMITTED' || !record.result) {
      throw new ServiceError(409, 'Attempt is not submitted yet', 'ATTEMPT_NOT_SUBMITTED');
    }

    return { ...record.result };
  },
};
