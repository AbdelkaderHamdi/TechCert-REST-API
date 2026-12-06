import type { TechCertServices } from './contracts';
import { apiAttemptService } from './api/apiAttemptService';
import { apiExamService } from './api/apiExamService';
import { mockAttemptService } from './mock/mockAttemptService';
import { mockExamService } from './mock/mockExamService';

/**
 * Service switch: defaults to real backend API services.
 * Enable mock mode by setting VITE_USE_MOCK="true" (or running `npm run dev:mock`).
 */
export const IS_MOCK_MODE = import.meta.env.VITE_USE_MOCK === 'true';

export const services: TechCertServices = IS_MOCK_MODE
  ? {
      exams: mockExamService,
      attempts: mockAttemptService,
    }
  : {
      exams: apiExamService,
      attempts: apiAttemptService,
    };

export const examService = services.exams;
export const attemptService = services.attempts;
