import type { ExamServiceContract } from '../contracts';
import type { ExamSummaryDto } from '../../types/api';
import { ServiceError } from '../../types/errors';
import { MOCK_EXAMS } from './mockData';
import { loadMockState } from './mockStore';

async function delay(ms: number): Promise<void> {
  if (ms <= 0) return;
  await new Promise((resolve) => setTimeout(resolve, ms));
}

function assertNetworkHealthy(latencyMs: number, forceError: boolean): Promise<void> {
  return delay(latencyMs).then(() => {
    if (forceError) {
      throw new ServiceError(
        0,
        'Unable to reach the TechCert server. Please check your connection and try again.',
        'NETWORK_ERROR',
      );
    }
  });
}

export const mockExamService: ExamServiceContract = {
  async listExams(): Promise<ExamSummaryDto[]> {
    const state = loadMockState();
    await assertNetworkHealthy(state.settings.simulatedLatencyMs, state.settings.forceNetworkError);
    if (state.settings.emptyCatalog) {
      return [];
    }
    return MOCK_EXAMS.map((exam) => ({ ...exam }));
  },

  async getExam(examId: number): Promise<ExamSummaryDto> {
    const state = loadMockState();
    await assertNetworkHealthy(state.settings.simulatedLatencyMs, state.settings.forceNetworkError);

    if (!Number.isInteger(examId) || examId <= 0) {
      throw new ServiceError(400, `Invalid id: ${examId}`, 'UNKNOWN_ERROR');
    }

    if (state.settings.emptyCatalog) {
      throw new ServiceError(404, `Exam not found: ${examId}`, 'EXAM_NOT_FOUND');
    }

    const found = MOCK_EXAMS.find((e) => e.id === examId);
    if (!found) {
      throw new ServiceError(404, `Exam not found: ${examId}`, 'EXAM_NOT_FOUND');
    }
    return { ...found };
  },
};
