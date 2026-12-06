import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { AxiosAdapter, InternalAxiosRequestConfig } from 'axios';
import { httpClient, toServiceError } from '../httpClient';
import { apiExamService } from '../apiExamService';
import { apiAttemptService } from '../apiAttemptService';
import { ServiceError } from '../../../types/errors';

describe('API services & backend contract verification', () => {
  const originalAdapter = httpClient.defaults.adapter;

  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(() => {
    httpClient.defaults.adapter = originalAdapter;
  });

  function mockAdapter(
    handler: (config: InternalAxiosRequestConfig) => {
      status: number;
      data: unknown;
    },
  ) {
    const adapter: AxiosAdapter = async (config) => {
      const { status, data } = handler(config);
      const response = {
        data,
        status,
        statusText: String(status),
        headers: {},
        config,
      };
      if (status >= 400) {
        const err = new Error(`Request failed with status code ${status}`) as Error & {
          isAxiosError: boolean;
          response: typeof response;
        };
        err.isAxiosError = true;
        err.response = response;
        throw err;
      }
      return response;
    };
    httpClient.defaults.adapter = adapter;
  }

  it('calls exact exam routes and returns ExamSummaryDto payloads', async () => {
    const seen: Array<{ method?: string; url?: string }> = [];
    mockAdapter((config) => {
      seen.push({ method: config.method, url: config.url });
      if (config.url === '/exams') {
        return {
          status: 200,
          data: [
            {
              id: 1,
              name: 'Java Fundamentals',
              specialty: 'Java',
              durationMinutes: 30,
              passingScore: 80,
            },
          ],
        };
      }
      return {
        status: 200,
        data: {
          id: 1,
          name: 'Java Fundamentals',
          specialty: 'Java',
          durationMinutes: 30,
          passingScore: 80,
        },
      };
    });

    const list = await apiExamService.listExams();
    const one = await apiExamService.getExam(1);

    expect(list).toHaveLength(1);
    expect(one.name).toBe('Java Fundamentals');
    expect(seen).toEqual([
      { method: 'get', url: '/exams' },
      { method: 'get', url: '/exams/1' },
    ]);
  });

  it('sends exact DTO payloads without unknown properties across attempt lifecycle', async () => {
    const recorded: Array<{ method?: string; url?: string; body?: unknown }> = [];

    mockAdapter((config) => {
      const parsedBody =
        typeof config.data === 'string' ? JSON.parse(config.data) : config.data;
      recorded.push({ method: config.method, url: config.url, body: parsedBody });

      if (config.method === 'post' && config.url === '/attempts') {
        return {
          status: 201,
          data: {
            id: 42,
            candidateId: 1,
            examId: 1,
            examVersionId: 1,
            status: 'IN_PROGRESS',
            startedAt: '2026-11-27T14:00:00Z',
            expiresAt: '2026-11-27T14:30:00Z',
            remainingSeconds: 1800,
            serverTime: '2026-11-27T14:00:00Z',
          },
        };
      }
      if (config.method === 'get' && config.url === '/attempts/42') {
        return {
          status: 200,
          data: {
            id: 42,
            candidateId: 1,
            examId: 1,
            examVersionId: 1,
            status: 'IN_PROGRESS',
            startedAt: '2026-11-27T14:00:00Z',
            expiresAt: '2026-11-27T14:30:00Z',
            remainingSeconds: 1750,
            serverTime: '2026-11-27T14:00:50Z',
          },
        };
      }
      if (config.method === 'get' && config.url === '/attempts/42/questions/1') {
        return {
          status: 200,
          data: {
            attemptId: 42,
            position: 1,
            totalQuestions: 5,
            questionId: 10,
            text: 'Which keyword prevents subclassing?',
            points: 1,
            options: [
              { id: 100, position: 1, text: 'final' },
              { id: 101, position: 2, text: 'static' },
            ],
            selectedOptionId: null,
            remainingSeconds: 1745,
          },
        };
      }
      if (config.method === 'put' && config.url === '/attempts/42/questions/1/answer') {
        return {
          status: 200,
          data: {
            position: 1,
            questionId: 10,
            optionId: 100,
            remainingSeconds: 1740,
          },
        };
      }
      if (config.method === 'post' && config.url === '/attempts/42/submit') {
        return {
          status: 200,
          data: {
            attemptId: 42,
            examId: 1,
            status: 'SUBMITTED',
            submissionType: 'MANUAL',
            submittedAt: '2026-11-27T14:10:00Z',
            scorePercent: 100,
            result: 'PASS',
            earnedPoints: 9,
            totalPoints: 9,
            correctCount: 5,
            wrongCount: 0,
            unansweredCount: 0,
            feedback: 'Congratulations, you passed the exam.',
          },
        };
      }
      return {
        status: 200,
        data: {
          attemptId: 42,
          examId: 1,
          status: 'SUBMITTED',
          submissionType: 'MANUAL',
          submittedAt: '2026-11-27T14:10:00Z',
          scorePercent: 100,
          result: 'PASS',
          earnedPoints: 9,
          totalPoints: 9,
          correctCount: 5,
          wrongCount: 0,
          unansweredCount: 0,
          feedback: 'Congratulations, you passed the exam.',
        },
      };
    });

    const attempt = await apiAttemptService.startAttempt(1, 1);
    await apiAttemptService.getAttempt(attempt.id);
    const question = await apiAttemptService.getQuestion(attempt.id, 1);
    await apiAttemptService.saveAnswer(attempt.id, 1, question.options[0].id);
    const submitted = await apiAttemptService.submitAttempt(attempt.id, true);
    const fetchedResult = await apiAttemptService.getResult(attempt.id);

    expect(submitted.result).toBe('PASS');
    expect(fetchedResult.attemptId).toBe(42);
    expect(recorded).toEqual([
      { method: 'post', url: '/attempts', body: { candidateId: 1, examId: 1 } },
      { method: 'get', url: '/attempts/42', body: undefined },
      { method: 'get', url: '/attempts/42/questions/1', body: undefined },
      { method: 'put', url: '/attempts/42/questions/1/answer', body: { optionId: 100 } },
      { method: 'post', url: '/attempts/42/submit', body: { confirm: true } },
      { method: 'get', url: '/attempts/42/result', body: undefined },
    ]);
  });

  it('classifies backend 400, 401, 404, 409, 500, and proxy 502 errors accurately', async () => {
    const cases: Array<{ status: number; data: unknown; expectedCode: string }> = [
      { status: 400, data: { status: 400, message: 'candidateId is required' }, expectedCode: 'INVALID_CANDIDATE_ID' },
      { status: 400, data: { status: 400, message: 'Invalid id: abc' }, expectedCode: 'BAD_REQUEST' },
      { status: 401, data: { status: 401, message: 'Missing or invalid API key' }, expectedCode: 'UNAUTHORIZED' },
      { status: 404, data: { status: 404, message: 'Exam not found: 99' }, expectedCode: 'EXAM_NOT_FOUND' },
      { status: 409, data: { status: 409, message: 'Candidate already has an attempt for this exam' }, expectedCode: 'EXISTING_ATTEMPT' },
      { status: 409, data: { status: 409, message: 'Candidate already has an active attempt' }, expectedCode: 'ACTIVE_ATTEMPT_EXISTS' },
      { status: 409, data: { status: 409, message: 'Attempt time has expired' }, expectedCode: 'ATTEMPT_EXPIRED' },
      { status: 409, data: { status: 409, message: 'Attempt is already submitted' }, expectedCode: 'ATTEMPT_SUBMITTED' },
      { status: 500, data: { status: 500, message: 'Internal server error' }, expectedCode: 'SERVER_ERROR' },
      { status: 502, data: '', expectedCode: 'NETWORK_ERROR' },
    ];

    for (const c of cases) {
      mockAdapter(() => ({ status: c.status, data: c.data }));
      await expect(apiExamService.listExams()).rejects.toMatchObject({
        code: c.expectedCode,
      });
    }

    // Network disconnect (no response)
    const networkErr = Object.assign(new Error('Network Error'), { isAxiosError: true });
    const converted = toServiceError(networkErr);
    expect(converted).toBeInstanceOf(ServiceError);
    expect(converted.code).toBe('NETWORK_ERROR');
  });
});
