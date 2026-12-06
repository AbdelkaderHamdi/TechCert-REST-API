import type { AttemptServiceContract } from '../contracts';
import type {
  AnswerSavedDto,
  AttemptDto,
  QuestionDto,
  ResultDto,
  SaveAnswerRequest,
  StartAttemptRequest,
  SubmitRequest,
} from '../../types/api';
import { httpClient, toServiceError } from './httpClient';

/**
 * Real HTTP implementation for AttemptServlet (/api/attempts/*).
 * Sends exact DTO fields required by Jackson FAIL_ON_UNKNOWN_PROPERTIES.
 */
export const apiAttemptService: AttemptServiceContract = {
  async startAttempt(candidateId: number, examId: number): Promise<AttemptDto> {
    try {
      const payload: StartAttemptRequest = { candidateId, examId };
      const response = await httpClient.post<AttemptDto>('/attempts', payload);
      return response.data;
    } catch (err) {
      throw toServiceError(err);
    }
  },

  async getAttempt(attemptId: number): Promise<AttemptDto> {
    try {
      const response = await httpClient.get<AttemptDto>(`/attempts/${attemptId}`);
      return response.data;
    } catch (err) {
      throw toServiceError(err);
    }
  },

  async getQuestion(attemptId: number, position: number): Promise<QuestionDto> {
    try {
      const response = await httpClient.get<QuestionDto>(
        `/attempts/${attemptId}/questions/${position}`,
      );
      return response.data;
    } catch (err) {
      throw toServiceError(err);
    }
  },

  async saveAnswer(attemptId: number, position: number, optionId: number): Promise<AnswerSavedDto> {
    try {
      const payload: SaveAnswerRequest = { optionId };
      const response = await httpClient.put<AnswerSavedDto>(
        `/attempts/${attemptId}/questions/${position}/answer`,
        payload,
      );
      return response.data;
    } catch (err) {
      throw toServiceError(err);
    }
  },

  async submitAttempt(attemptId: number, confirm: boolean): Promise<ResultDto> {
    try {
      const payload: SubmitRequest = { confirm };
      const response = await httpClient.post<ResultDto>(`/attempts/${attemptId}/submit`, payload);
      return response.data;
    } catch (err) {
      throw toServiceError(err);
    }
  },

  async getResult(attemptId: number): Promise<ResultDto> {
    try {
      const response = await httpClient.get<ResultDto>(`/attempts/${attemptId}/result`);
      return response.data;
    } catch (err) {
      throw toServiceError(err);
    }
  },
};
