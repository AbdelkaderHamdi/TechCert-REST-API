import type {
  AnswerSavedDto,
  AttemptDto,
  ExamSummaryDto,
  QuestionDto,
  ResultDto,
} from '../types/api';

export interface ExamServiceContract {
  listExams(): Promise<ExamSummaryDto[]>;
  getExam(examId: number): Promise<ExamSummaryDto>;
}

export interface AttemptServiceContract {
  startAttempt(candidateId: number, examId: number): Promise<AttemptDto>;
  getAttempt(attemptId: number): Promise<AttemptDto>;
  getQuestion(attemptId: number, position: number): Promise<QuestionDto>;
  saveAnswer(attemptId: number, position: number, optionId: number): Promise<AnswerSavedDto>;
  submitAttempt(attemptId: number, confirm: boolean): Promise<ResultDto>;
  getResult(attemptId: number): Promise<ResultDto>;
}

export interface TechCertServices {
  exams: ExamServiceContract;
  attempts: AttemptServiceContract;
}
