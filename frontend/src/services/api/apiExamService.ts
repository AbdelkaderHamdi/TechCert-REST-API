import type { ExamServiceContract } from '../contracts';
import type { ExamSummaryDto } from '../../types/api';
import { httpClient, toServiceError } from './httpClient';

/**
 * Real HTTP implementation for ExamServlet (/api/exams/*).
 */
export const apiExamService: ExamServiceContract = {
  async listExams(): Promise<ExamSummaryDto[]> {
    try {
      const response = await httpClient.get<ExamSummaryDto[]>('/exams');
      return response.data;
    } catch (err) {
      throw toServiceError(err);
    }
  },

  async getExam(examId: number): Promise<ExamSummaryDto> {
    try {
      const response = await httpClient.get<ExamSummaryDto>(`/exams/${examId}`);
      return response.data;
    } catch (err) {
      throw toServiceError(err);
    }
  },
};
