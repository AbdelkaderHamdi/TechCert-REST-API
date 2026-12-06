export type ServiceErrorCode =
  | 'BAD_REQUEST'
  | 'UNAUTHORIZED'
  | 'INVALID_CANDIDATE_ID'
  | 'CANDIDATE_NOT_FOUND'
  | 'EXAM_NOT_FOUND'
  | 'ATTEMPT_NOT_FOUND'
  | 'QUESTION_NOT_FOUND'
  | 'EXISTING_ATTEMPT'
  | 'ACTIVE_ATTEMPT_EXISTS'
  | 'ATTEMPT_EXPIRED'
  | 'ATTEMPT_SUBMITTED'
  | 'ATTEMPT_NOT_SUBMITTED'
  | 'CONFIRMATION_REQUIRED'
  | 'INVALID_OPTION'
  | 'NETWORK_ERROR'
  | 'SERVER_ERROR'
  | 'UNKNOWN_ERROR';

export class ServiceError extends Error {
  public readonly status: number;
  public readonly code: ServiceErrorCode;

  constructor(status: number, message: string, code: ServiceErrorCode) {
    super(message);
    this.name = 'ServiceError';
    this.status = status;
    this.code = code;
  }
}

/**
 * Maps backend HTTP status + ErrorResponse.message into a semantic error code
 * so UI components can display tailored guidance and recovery actions.
 */
export function classifyBackendError(status: number, message: string): ServiceErrorCode {
  const normalized = message.toLowerCase();

  if (status === 0) return 'NETWORK_ERROR';
  if (status === 400) {
    if (normalized.includes('candidateid')) return 'INVALID_CANDIDATE_ID';
    if (normalized.includes('confirmation')) return 'CONFIRMATION_REQUIRED';
    if (normalized.includes('option')) return 'INVALID_OPTION';
    return 'BAD_REQUEST';
  }
  if (status === 401) return 'UNAUTHORIZED';
  if (status === 404) {
    if (normalized.includes('candidate')) return 'CANDIDATE_NOT_FOUND';
    if (normalized.includes('exam')) return 'EXAM_NOT_FOUND';
    if (normalized.includes('question')) return 'QUESTION_NOT_FOUND';
    if (normalized.includes('attempt')) return 'ATTEMPT_NOT_FOUND';
  }
  if (status === 409) {
    if (normalized.includes('already has an attempt for this exam')) return 'EXISTING_ATTEMPT';
    if (normalized.includes('already has an active attempt')) return 'ACTIVE_ATTEMPT_EXISTS';
    if (normalized.includes('expired')) return 'ATTEMPT_EXPIRED';
    if (normalized.includes('already submitted')) return 'ATTEMPT_SUBMITTED';
    if (normalized.includes('not submitted yet')) return 'ATTEMPT_NOT_SUBMITTED';
  }
  if (status >= 500) return 'SERVER_ERROR';

  return 'UNKNOWN_ERROR';
}

export function isServiceError(err: unknown): err is ServiceError {
  return err instanceof ServiceError;
}
