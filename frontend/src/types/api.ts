export type AttemptStatus = 'IN_PROGRESS' | 'SUBMITTED';

export type SubmissionType = 'MANUAL' | 'AUTO';

export type ResultOutcome = 'PASS' | 'FAIL';

/** Mirrors tn.techcert.dto.ExamSummaryDto */
export interface ExamSummaryDto {
  id: number;
  name: string;
  specialty: string;
  durationMinutes: number;
  passingScore: number;
}

/** Mirrors tn.techcert.dto.AttemptDto */
export interface AttemptDto {
  id: number;
  candidateId: number;
  examId: number;
  examVersionId: number;
  status: AttemptStatus;
  startedAt: string;
  expiresAt: string;
  remainingSeconds: number;
  serverTime: string;
}

/** Mirrors tn.techcert.dto.OptionDto (contains no answer key) */
export interface OptionDto {
  id: number;
  position: number;
  text: string;
}

/** Mirrors tn.techcert.dto.QuestionDto */
export interface QuestionDto {
  attemptId: number;
  position: number;
  totalQuestions: number;
  questionId: number;
  text: string;
  points: number;
  options: OptionDto[];
  selectedOptionId: number | null;
  remainingSeconds: number;
}

/** Mirrors tn.techcert.dto.AnswerSavedDto */
export interface AnswerSavedDto {
  position: number;
  questionId: number;
  optionId: number;
  remainingSeconds: number;
}

/** Mirrors tn.techcert.dto.ResultDto (aggregate counts only, never answer keys) */
export interface ResultDto {
  attemptId: number;
  examId: number;
  status: AttemptStatus;
  submissionType: SubmissionType;
  submittedAt: string;
  scorePercent: number;
  result: ResultOutcome;
  earnedPoints: number;
  totalPoints: number;
  correctCount: number;
  wrongCount: number;
  unansweredCount: number;
  feedback: string;
}

/** Mirrors tn.techcert.dto.ErrorResponse */
export interface ErrorResponseDto {
  status: number;
  message: string;
}

/** Mirrors tn.techcert.dto.StartAttemptRequest */
export interface StartAttemptRequest {
  candidateId: number;
  examId: number;
}

/** Mirrors tn.techcert.dto.SaveAnswerRequest */
export interface SaveAnswerRequest {
  optionId: number;
}

/** Mirrors tn.techcert.dto.SubmitRequest */
export interface SubmitRequest {
  confirm: boolean;
}
