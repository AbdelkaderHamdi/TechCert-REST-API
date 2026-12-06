import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  AlertTriangle,
  Check,
  ChevronLeft,
  ChevronRight,
  Loader2,
  Send,
} from 'lucide-react';
import { attemptService, examService } from '../services';
import type { AttemptDto, ExamSummaryDto, QuestionDto } from '../types/api';
import { isServiceError, type ServiceError } from '../types/errors';
import {
  getCachedExamSnapshot,
  markAttemptCompletedInCache,
  recordAttemptMetadata,
} from '../utils/attemptCache';
import { useCountdown } from '../hooks/useCountdown';
import { CountdownTimer } from '../components/CountdownTimer';
import { ConfirmSubmitModal } from '../components/ConfirmSubmitModal';
import { ErrorState, LoadingState } from '../components/StatusMessage';

export function ExamAttemptPage() {
  const { attemptId: rawAttemptId } = useParams<{ attemptId: string }>();
  const navigate = useNavigate();
  const attemptId = Number(rawAttemptId);

  const [attempt, setAttempt] = useState<AttemptDto | null>(null);
  const [exam, setExam] = useState<ExamSummaryDto | null>(null);
  const [question, setQuestion] = useState<QuestionDto | null>(null);
  const [currentPosition, setCurrentPosition] = useState<number>(1);
  const [answeredPositions, setAnsweredPositions] = useState<Set<number>>(new Set());
  const [totalQuestions, setTotalQuestions] = useState<number>(0);

  const [loadingAttempt, setLoadingAttempt] = useState(true);
  const [loadingQuestion, setLoadingQuestion] = useState(false);
  const [savingOptionId, setSavingOptionId] = useState<number | null>(null);
  const [saveFeedback, setSaveFeedback] = useState<string | null>(null);
  const [pageError, setPageError] = useState<ServiceError | string | null>(null);

  const [confirmOpen, setConfirmOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [expiredNotice, setExpiredNotice] = useState(false);

  const prefetchedRef = useRef<boolean>(false);

  const finalizeExpiredState = useCallback(async (id: number, candidateId?: number) => {
    setConfirmOpen(false);
    setExpiredNotice(true);
    markAttemptCompletedInCache(id, candidateId);

    try {
      // Calling GET /api/attempts/{id} invokes backend SubmissionService.expireIfNeeded()
      const refreshed = await attemptService.getAttempt(id);
      setAttempt(refreshed);
      recordAttemptMetadata(refreshed);
    } catch {
      setAttempt((prev) => (prev ? { ...prev, status: 'SUBMITTED' } : prev));
    }
  }, []);

  const syncAnsweredStatusForAll = useCallback(
    async (id: number, count: number, alreadyLoadedPos: number) => {
      if (prefetchedRef.current || count <= 1 || count > 50) return;
      prefetchedRef.current = true;

      const positions = Array.from({ length: count }, (_, i) => i + 1).filter(
        (pos) => pos !== alreadyLoadedPos,
      );

      const results = await Promise.allSettled(
        positions.map((pos) => attemptService.getQuestion(id, pos)),
      );

      let expiredOrSubmitted = false;
      setAnsweredPositions((prev) => {
        const next = new Set(prev);
        results.forEach((res) => {
          if (res.status === 'fulfilled') {
            if (res.value.selectedOptionId !== null) {
              next.add(res.value.position);
            }
          } else if (
            isServiceError(res.reason) &&
            (res.reason.code === 'ATTEMPT_EXPIRED' || res.reason.code === 'ATTEMPT_SUBMITTED')
          ) {
            expiredOrSubmitted = true;
          }
        });
        return next;
      });

      if (expiredOrSubmitted) {
        await finalizeExpiredState(id);
      }
    },
    [finalizeExpiredState],
  );

  const loadQuestionAt = useCallback(
    async (id: number, position: number) => {
      setLoadingQuestion(true);
      setSaveFeedback(null);
      setPageError(null);
      try {
        const q = await attemptService.getQuestion(id, position);
        setQuestion(q);
        setCurrentPosition(q.position);
        setTotalQuestions(q.totalQuestions);
        setAnsweredPositions((prev) => {
          const next = new Set(prev);
          if (q.selectedOptionId !== null) {
            next.add(q.position);
          } else {
            next.delete(q.position);
          }
          return next;
        });

        void syncAnsweredStatusForAll(id, q.totalQuestions, q.position);
      } catch (err) {
        if (isServiceError(err) && (err.code === 'ATTEMPT_EXPIRED' || err.code === 'ATTEMPT_SUBMITTED')) {
          await finalizeExpiredState(id);
        } else {
          setPageError(isServiceError(err) ? err : 'Failed to load question.');
        }
      } finally {
        setLoadingQuestion(false);
      }
    },
    [finalizeExpiredState, syncAnsweredStatusForAll],
  );

  const initializeAttempt = useCallback(async () => {
    if (!rawAttemptId || !Number.isInteger(attemptId) || attemptId <= 0) {
      setLoadingAttempt(false);
      setPageError('Invalid attempt identifier.');
      return;
    }

    setLoadingAttempt(true);
    setPageError(null);
    prefetchedRef.current = false;

    try {
      const loadedAttempt = await attemptService.getAttempt(attemptId);
      setAttempt(loadedAttempt);
      recordAttemptMetadata(loadedAttempt);

      const snapshot = getCachedExamSnapshot(loadedAttempt.examVersionId);
      if (snapshot) {
        setExam(snapshot);
      } else {
        // Fallback to latest version summary if attempt was opened without start snapshot
        examService
          .getExam(loadedAttempt.examId)
          .then(setExam)
          .catch(() => undefined);
      }

      if (loadedAttempt.status === 'IN_PROGRESS') {
        await loadQuestionAt(loadedAttempt.id, 1);
      }
    } catch (err) {
      setPageError(isServiceError(err) ? err : 'Unable to load exam attempt.');
    } finally {
      setLoadingAttempt(false);
    }
  }, [attemptId, loadQuestionAt, rawAttemptId]);

  useEffect(() => {
    void initializeAttempt();
  }, [initializeAttempt]);

  const handleTimerExpire = useCallback(async () => {
    if (!attempt || attempt.status !== 'IN_PROGRESS') return;
    await finalizeExpiredState(attempt.id, attempt.candidateId);
  }, [attempt, finalizeExpiredState]);

  const { remainingSeconds, isExpired } = useCountdown({
    expiresAt: attempt?.expiresAt ?? null,
    serverTime: attempt?.serverTime ?? null,
    stopped: !attempt || attempt.status !== 'IN_PROGRESS',
    onExpire: () => {
      void handleTimerExpire();
    },
  });

  const handleSelectOption = async (optionId: number) => {
    if (!attempt || !question || attempt.status !== 'IN_PROGRESS' || isExpired) return;
    if (savingOptionId !== null) return;

    const previousOptionId = question.selectedOptionId;
    setSavingOptionId(optionId);
    setSaveFeedback(null);
    setPageError(null);

    // Optimistically reflect selection
    setQuestion({ ...question, selectedOptionId: optionId });

    try {
      const saved = await attemptService.saveAnswer(attempt.id, question.position, optionId);
      setAnsweredPositions((prev) => new Set(prev).add(saved.position));
      setSaveFeedback('Answer saved');
      if (saved.remainingSeconds <= 0) {
        await finalizeExpiredState(attempt.id, attempt.candidateId);
      }
    } catch (err) {
      // Revert optimistic selection on failure
      setQuestion((prev) => (prev ? { ...prev, selectedOptionId: previousOptionId } : prev));

      if (isServiceError(err) && (err.code === 'ATTEMPT_EXPIRED' || err.code === 'ATTEMPT_SUBMITTED')) {
        await finalizeExpiredState(attempt.id, attempt.candidateId);
      } else {
        setPageError(isServiceError(err) ? err : 'Failed to save answer.');
      }
    } finally {
      setSavingOptionId(null);
    }
  };

  const handleConfirmSubmit = async () => {
    if (!attempt) return;
    setSubmitting(true);
    setSubmitError(null);

    try {
      await attemptService.submitAttempt(attempt.id, true);
      markAttemptCompletedInCache(attempt.id, attempt.candidateId);
      setConfirmOpen(false);
      navigate(`/attempts/${attempt.id}/result`, { replace: true });
    } catch (err) {
      if (isServiceError(err) && err.code === 'ATTEMPT_SUBMITTED') {
        markAttemptCompletedInCache(attempt.id, attempt.candidateId);
        setConfirmOpen(false);
        navigate(`/attempts/${attempt.id}/result`, { replace: true });
        return;
      }
      setSubmitError(isServiceError(err) ? err.message : 'Unable to submit attempt.');
    } finally {
      setSubmitting(false);
    }
  };

  if (loadingAttempt) {
    return <LoadingState message="Loading exam session..." />;
  }

  if (pageError && !attempt) {
    return (
      <div className="mx-auto max-w-2xl space-y-4">
        <ErrorState
          error={pageError}
          action={
            <Link
              to="/"
              className="inline-flex items-center rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800"
            >
              Return to Exams Catalog
            </Link>
          }
        />
      </div>
    );
  }

  if (!attempt) {
    return null;
  }

  if (attempt.status === 'SUBMITTED' || expiredNotice) {
    return (
      <div className="mx-auto max-w-xl">
        <div className="rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-xs sm:p-8">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-amber-100 text-amber-700">
            <AlertTriangle className="h-6 w-6" aria-hidden="true" />
          </div>
          <h1 className="mt-4 text-xl font-bold text-slate-900">
            {expiredNotice ? 'Time Expired — Attempt Submitted' : 'Attempt Already Submitted'}
          </h1>
          <p className="mt-2 text-sm text-slate-600">
            {expiredNotice
              ? 'Your allocated exam time has ended. The attempt has been finalized automatically and your answers have been graded.'
              : 'This exam attempt has already been submitted and graded. Answers can no longer be changed.'}
          </p>
          <div className="mt-6 flex flex-col justify-center gap-3 sm:flex-row">
            <button
              type="button"
              onClick={() => navigate(`/attempts/${attempt.id}/result`, { replace: true })}
              className="inline-flex items-center justify-center rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700"
            >
              View Results
            </button>
            <Link
              to="/"
              className="inline-flex items-center justify-center rounded-xl border border-slate-300 bg-white px-5 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Back to Exams
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const effectiveTotal = totalQuestions || question?.totalQuestions || 0;
  const answeredCount = answeredPositions.size;

  return (
    <div className="space-y-6">
      {/* Sticky Exam Status Header */}
      <div className="flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:flex-row sm:items-center sm:justify-between sm:p-5">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-indigo-600">
            {exam?.specialty ?? 'Certification Attempt'}
          </p>
          <h1 className="text-lg font-bold text-slate-900 sm:text-xl">
            {exam?.name ?? `Exam #${attempt.examId}`}
          </h1>
          <p className="mt-0.5 text-xs text-slate-500">
            Attempt #{attempt.id} &middot; Candidate #{attempt.candidateId}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <CountdownTimer remainingSeconds={remainingSeconds} isExpired={isExpired} />
          <button
            type="button"
            onClick={() => {
              setSubmitError(null);
              setConfirmOpen(true);
            }}
            disabled={isExpired || submitting}
            className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-indigo-700 disabled:opacity-50"
          >
            <Send className="h-4 w-4" aria-hidden="true" />
            Submit Exam
          </button>
        </div>
      </div>

      {pageError ? <ErrorState error={pageError} /> : null}

      <div className="grid gap-6 lg:grid-cols-[1fr_260px]">
        {/* Question Card */}
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8">
          {loadingQuestion || !question ? (
            <div className="flex items-center justify-center py-16">
              <Loader2 className="h-7 w-7 animate-spin text-indigo-600" aria-hidden="true" />
              <span className="ml-3 text-sm font-medium text-slate-600">
                Loading question...
              </span>
            </div>
          ) : (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-4">
                <span className="text-sm font-semibold text-slate-700">
                  Question {question.position} of {question.totalQuestions}
                </span>
                <div className="flex items-center gap-3">
                  {savingOptionId !== null ? (
                    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-indigo-600">
                      <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                      Saving...
                    </span>
                  ) : saveFeedback ? (
                    <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700">
                      <Check className="h-3.5 w-3.5" aria-hidden="true" />
                      {saveFeedback}
                    </span>
                  ) : null}
                  <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700">
                    {question.points} {question.points === 1 ? 'point' : 'points'}
                  </span>
                </div>
              </div>

              <h2 className="text-lg font-medium leading-relaxed text-slate-900 sm:text-xl">
                {question.text}
              </h2>

              <fieldset className="space-y-3" disabled={isExpired || savingOptionId !== null}>
                <legend className="sr-only">Answer options</legend>
                {question.options.map((option) => {
                  const isSelected = question.selectedOptionId === option.id;
                  return (
                    <label
                      key={option.id}
                      className={`flex cursor-pointer items-start gap-3.5 rounded-xl border p-4 transition-all ${
                        isSelected
                          ? 'border-indigo-600 bg-indigo-50/70 ring-1 ring-indigo-600'
                          : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50'
                      }`}
                    >
                      <input
                        type="radio"
                        name={`question-${question.questionId}`}
                        value={option.id}
                        checked={isSelected}
                        onChange={() => void handleSelectOption(option.id)}
                        className="mt-0.5 h-4 w-4 border-slate-300 text-indigo-600 focus:ring-indigo-500"
                      />
                      <span className="text-sm leading-snug text-slate-800 sm:text-base">
                        {option.text}
                      </span>
                    </label>
                  );
                })}
              </fieldset>

              {/* Navigation Controls */}
              <div className="flex items-center justify-between border-t border-slate-100 pt-5">
                <button
                  type="button"
                  onClick={() => void loadQuestionAt(attempt.id, currentPosition - 1)}
                  disabled={currentPosition <= 1 || loadingQuestion || savingOptionId !== null}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-45"
                >
                  <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                  Previous
                </button>

                {currentPosition < question.totalQuestions ? (
                  <button
                    type="button"
                    onClick={() => void loadQuestionAt(attempt.id, currentPosition + 1)}
                    disabled={loadingQuestion || savingOptionId !== null}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
                  >
                    Next
                    <ChevronRight className="h-4 w-4" aria-hidden="true" />
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setSubmitError(null);
                      setConfirmOpen(true);
                    }}
                    disabled={isExpired || submitting}
                    className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
                  >
                    <Send className="h-4 w-4" aria-hidden="true" />
                    Finish &amp; Submit
                  </button>
                )}
              </div>
            </div>
          )}
        </section>

        {/* Progress & Question Navigator Sidebar */}
        <aside className="space-y-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
            <h3 className="text-sm font-semibold text-slate-900">Question Progress</h3>
            <p className="mt-1 text-xs text-slate-500">
              {answeredCount} of {effectiveTotal} answered
            </p>

            <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-slate-100">
              <div
                className="h-full rounded-full bg-indigo-600 transition-all"
                style={{
                  width: `${effectiveTotal > 0 ? Math.round((answeredCount / effectiveTotal) * 100) : 0}%`,
                }}
              />
            </div>

            {effectiveTotal > 0 ? (
              <div className="mt-4 grid grid-cols-5 gap-2">
                {Array.from({ length: effectiveTotal }, (_, idx) => {
                  const pos = idx + 1;
                  const isCurrent = pos === currentPosition;
                  const isAnswered = answeredPositions.has(pos);

                  let pillClasses =
                    'border-slate-200 bg-white text-slate-700 hover:bg-slate-50';
                  if (isCurrent) {
                    pillClasses =
                      'border-indigo-600 bg-indigo-600 text-white shadow-xs';
                  } else if (isAnswered) {
                    pillClasses =
                      'border-emerald-300 bg-emerald-50 text-emerald-800 hover:bg-emerald-100';
                  }

                  return (
                    <button
                      key={pos}
                      type="button"
                      onClick={() => void loadQuestionAt(attempt.id, pos)}
                      disabled={loadingQuestion}
                      aria-label={`Question ${pos}${isAnswered ? ' (answered)' : ' (unanswered)'}`}
                      aria-current={isCurrent ? 'step' : undefined}
                      className={`flex h-9 items-center justify-center rounded-lg border text-xs font-semibold transition-colors ${pillClasses}`}
                    >
                      {pos}
                    </button>
                  );
                })}
              </div>
            ) : null}

            <div className="mt-4 space-y-1.5 border-t border-slate-100 pt-3 text-xs text-slate-500">
              <div className="flex items-center gap-2">
                <span className="h-3 w-3 rounded-xs bg-indigo-600" />
                <span>Current question</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="h-3 w-3 rounded-xs border border-emerald-300 bg-emerald-50" />
                <span>Answered</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="h-3 w-3 rounded-xs border border-slate-200 bg-white" />
                <span>Unanswered</span>
              </div>
            </div>
          </div>
        </aside>
      </div>

      <ConfirmSubmitModal
        isOpen={confirmOpen}
        totalQuestions={effectiveTotal}
        answeredCount={effectiveTotal > 0 ? answeredCount : null}
        isSubmitting={submitting}
        errorMessage={submitError}
        onCancel={() => setConfirmOpen(false)}
        onConfirm={() => void handleConfirmSubmit()}
      />
    </div>
  );
}
