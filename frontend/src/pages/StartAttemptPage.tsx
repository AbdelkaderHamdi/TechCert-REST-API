import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Clock,
  Info,
  Loader2,
  Play,
  ShieldAlert,
  Target,
  UserCheck,
} from 'lucide-react';
import { attemptService, examService } from '../services';
import type { AttemptDto, ExamSummaryDto } from '../types/api';
import { isServiceError, type ServiceError } from '../types/errors';
import {
  getCachedActiveAttemptForCandidate,
  getCachedAttemptForCandidateExam,
  markAttemptCompletedInCache,
  recordAttemptMetadata,
} from '../utils/attemptCache';
import { ErrorState, LoadingState } from '../components/StatusMessage';

export function StartAttemptPage() {
  const { examId: rawExamId } = useParams<{ examId: string }>();
  const navigate = useNavigate();
  const examId = Number(rawExamId);

  const [exam, setExam] = useState<ExamSummaryDto | null>(null);
  const [loadingExam, setLoadingExam] = useState(true);
  const [examError, setExamError] = useState<ServiceError | string | null>(null);

  const [candidateIdInput, setCandidateIdInput] = useState('');
  const [validationError, setValidationError] = useState<string | null>(null);
  const [startError, setStartError] = useState<ServiceError | string | null>(null);
  const [recoveredAttempt, setRecoveredAttempt] = useState<AttemptDto | null>(null);
  const [starting, setStarting] = useState(false);

  const loadExam = useCallback(async () => {
    if (!rawExamId || !Number.isInteger(examId) || examId <= 0) {
      setLoadingExam(false);
      setExamError('Invalid exam identifier.');
      return;
    }

    setLoadingExam(true);
    setExamError(null);
    try {
      const data = await examService.getExam(examId);
      setExam(data);
    } catch (err) {
      setExamError(isServiceError(err) ? err : 'Unable to load exam details.');
    } finally {
      setLoadingExam(false);
    }
  }, [examId, rawExamId]);

  useEffect(() => {
    void loadExam();
  }, [loadExam]);

  const validateCandidateId = (raw: string): number | null => {
    const trimmed = raw.trim();
    if (!trimmed) {
      setValidationError('Candidate ID is required.');
      return null;
    }
    if (!/^[1-9]\d*$/.test(trimmed)) {
      setValidationError('Candidate ID must be a positive whole number (e.g., 1, 2).');
      return null;
    }
    const parsed = Number(trimmed);
    if (!Number.isSafeInteger(parsed) || parsed <= 0) {
      setValidationError('Candidate ID is out of valid range.');
      return null;
    }
    setValidationError(null);
    return parsed;
  };

  const tryRecoverConflictingAttempt = async (
    candidateId: number,
    targetExamId: number,
    error: ServiceError,
  ) => {
    const candidateAttemptId =
      error.code === 'EXISTING_ATTEMPT'
        ? getCachedAttemptForCandidateExam(candidateId, targetExamId)
        : getCachedActiveAttemptForCandidate(candidateId);

    if (candidateAttemptId === null) {
      return;
    }

    try {
      const existing = await attemptService.getAttempt(candidateAttemptId);
      if (existing.status === 'SUBMITTED') {
        markAttemptCompletedInCache(existing.id, existing.candidateId);
      } else {
        recordAttemptMetadata(existing);
      }
      setRecoveredAttempt(existing);
    } catch {
      markAttemptCompletedInCache(candidateAttemptId, candidateId);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setStartError(null);
    setRecoveredAttempt(null);

    const parsedCandidateId = validateCandidateId(candidateIdInput);
    if (parsedCandidateId === null || !exam) {
      return;
    }

    setStarting(true);
    try {
      const attempt = await attemptService.startAttempt(parsedCandidateId, exam.id);
      recordAttemptMetadata(attempt, exam);
      navigate(`/attempts/${attempt.id}`);
    } catch (err) {
      const resolved = isServiceError(err) ? err : 'Failed to start exam attempt.';
      setStartError(resolved);

      if (
        isServiceError(err) &&
        (err.code === 'EXISTING_ATTEMPT' || err.code === 'ACTIVE_ATTEMPT_EXISTS')
      ) {
        await tryRecoverConflictingAttempt(parsedCandidateId, exam.id, err);
      }
    } finally {
      setStarting(false);
    }
  };

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-indigo-600"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to Exams Catalog
        </Link>
      </div>

      {loadingExam ? (
        <LoadingState message="Loading exam details..." />
      ) : examError || !exam ? (
        <ErrorState
          error={examError ?? 'Exam not found.'}
          action={
            <Link
              to="/"
              className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800"
            >
              Browse Available Exams
            </Link>
          }
        />
      ) : (
        <div className="space-y-6">
          <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700">
              <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
              {exam.specialty}
            </span>

            <h1 className="mt-3 text-2xl font-bold text-slate-900">{exam.name}</h1>

            <div className="mt-5 grid grid-cols-2 gap-4 rounded-xl bg-slate-50 p-4">
              <div className="flex items-center gap-3">
                <Clock className="h-5 w-5 text-indigo-600" aria-hidden="true" />
                <div>
                  <p className="text-xs text-slate-500">Duration</p>
                  <p className="text-sm font-semibold text-slate-900">
                    {exam.durationMinutes} minutes
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-3">
                <Target className="h-5 w-5 text-indigo-600" aria-hidden="true" />
                <div>
                  <p className="text-xs text-slate-500">Passing Threshold</p>
                  <p className="text-sm font-semibold text-slate-900">{exam.passingScore}%</p>
                </div>
              </div>
            </div>

            <div className="mt-6 rounded-xl border border-slate-200 bg-slate-50/60 p-4">
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                <Info className="h-4 w-4 text-indigo-600" aria-hidden="true" />
                Exam Rules
              </div>
              <ul className="mt-2.5 list-disc space-y-1.5 pl-5 text-xs text-slate-600 sm:text-sm">
                <li>Questions are displayed one at a time; you can move backward and forward.</li>
                <li>Your answers are saved continuously during the attempt.</li>
                <li>The timer cannot be paused and continues even if you refresh or close the tab.</li>
                <li>When time expires, your attempt is automatically submitted.</li>
                <li>Only one attempt is permitted per exam, and only one active attempt across all exams.</li>
              </ul>
            </div>
          </section>

          <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8">
            <div className="flex items-center gap-2.5">
              <UserCheck className="h-5 w-5 text-indigo-600" aria-hidden="true" />
              <h2 className="text-lg font-semibold text-slate-900">Candidate Identification</h2>
            </div>
            <p className="mt-1 text-sm text-slate-600">
              Enter your assigned numeric Candidate ID to start your attempt.
            </p>

            <form onSubmit={handleSubmit} noValidate className="mt-5 space-y-4">
              <div>
                <label
                  htmlFor="candidateId"
                  className="block text-sm font-medium text-slate-700"
                >
                  Candidate ID
                </label>
                <input
                  id="candidateId"
                  name="candidateId"
                  type="text"
                  inputMode="numeric"
                  autoComplete="off"
                  placeholder="e.g., 1"
                  value={candidateIdInput}
                  onChange={(e) => {
                    setCandidateIdInput(e.target.value);
                    if (validationError) setValidationError(null);
                    if (startError) setStartError(null);
                    if (recoveredAttempt) setRecoveredAttempt(null);
                  }}
                  disabled={starting}
                  aria-invalid={Boolean(validationError)}
                  aria-describedby={validationError ? 'candidate-id-error' : undefined}
                  className={`mt-1.5 block w-full rounded-xl border px-3.5 py-2.5 text-sm text-slate-900 shadow-xs outline-none transition-colors focus:ring-2 ${
                    validationError
                      ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-200'
                      : 'border-slate-300 focus:border-indigo-500 focus:ring-indigo-200'
                  }`}
                />
                {validationError ? (
                  <p id="candidate-id-error" className="mt-1.5 text-xs font-medium text-rose-600">
                    {validationError}
                  </p>
                ) : null}
              </div>

              {startError ? (
                <ErrorState
                  error={startError}
                  action={
                    recoveredAttempt ? (
                      <Link
                        to={
                          recoveredAttempt.status === 'IN_PROGRESS'
                            ? `/attempts/${recoveredAttempt.id}`
                            : `/attempts/${recoveredAttempt.id}/result`
                        }
                        className="inline-flex items-center gap-1.5 rounded-lg bg-amber-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-amber-800"
                      >
                        {recoveredAttempt.status === 'IN_PROGRESS'
                          ? `Resume Active Attempt (#${recoveredAttempt.id})`
                          : `View Attempt Result (#${recoveredAttempt.id})`}
                        <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </Link>
                    ) : isServiceError(startError) &&
                      (startError.code === 'EXISTING_ATTEMPT' ||
                        startError.code === 'ACTIVE_ATTEMPT_EXISTS') ? (
                      <div className="flex items-center gap-2 text-xs text-amber-900">
                        <ShieldAlert className="h-4 w-4 shrink-0" aria-hidden="true" />
                        <span>
                          No matching attempt was cached in this browser. Open your original
                          attempt link (`/attempts/&lt;id&gt;`) to resume or view results.
                        </span>
                      </div>
                    ) : null
                  }
                />
              ) : null}

              <div className="pt-1">
                <button
                  type="submit"
                  disabled={starting}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-indigo-700 disabled:opacity-60 sm:w-auto"
                >
                  {starting ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                      Starting Attempt...
                    </>
                  ) : (
                    <>
                      <Play className="h-4 w-4" aria-hidden="true" />
                      Begin Exam Now
                    </>
                  )}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
    </div>
  );
}
