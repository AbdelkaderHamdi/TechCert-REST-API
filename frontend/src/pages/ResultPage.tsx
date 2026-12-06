import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  CheckCircle2,
  Clock,
  HelpCircle,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import { attemptService, examService } from '../services';
import type { ExamSummaryDto, ResultDto } from '../types/api';
import { isServiceError, type ServiceError } from '../types/errors';
import { getCachedExamSnapshot, markAttemptCompletedInCache } from '../utils/attemptCache';
import { formatTimestamp } from '../utils/time';
import { ErrorState, LoadingState } from '../components/StatusMessage';

export function ResultPage() {
  const { attemptId: rawAttemptId } = useParams<{ attemptId: string }>();
  const attemptId = Number(rawAttemptId);

  const [result, setResult] = useState<ResultDto | null>(null);
  const [exam, setExam] = useState<ExamSummaryDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<ServiceError | string | null>(null);

  const loadResult = useCallback(async () => {
    if (!rawAttemptId || !Number.isInteger(attemptId) || attemptId <= 0) {
      setLoading(false);
      setError('Invalid attempt identifier.');
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const data = await attemptService.getResult(attemptId);
      setResult(data);
      markAttemptCompletedInCache(data.attemptId);

      // Try reading attempt metadata first so we can resolve pinned examVersionId snapshot if cached
      attemptService
        .getAttempt(attemptId)
        .then((att) => {
          const snapshot = getCachedExamSnapshot(att.examVersionId);
          if (snapshot) {
            setExam(snapshot);
            return;
          }
          return examService.getExam(data.examId).then(setExam);
        })
        .catch(() => examService.getExam(data.examId).then(setExam).catch(() => undefined));
    } catch (err) {
      setError(isServiceError(err) ? err : 'Failed to load exam result.');
    } finally {
      setLoading(false);
    }
  }, [attemptId, rawAttemptId]);

  useEffect(() => {
    void loadResult();
  }, [loadResult]);

  if (loading) {
    return <LoadingState message="Loading exam results..." />;
  }

  if (error || !result) {
    const notSubmitted = isServiceError(error) && error.code === 'ATTEMPT_NOT_SUBMITTED';
    return (
      <div className="mx-auto max-w-2xl space-y-4">
        <ErrorState
          error={error ?? 'Result not found.'}
          action={
            <div className="flex flex-wrap gap-2">
              {notSubmitted ? (
                <Link
                  to={`/attempts/${attemptId}`}
                  className="inline-flex items-center rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
                >
                  Resume Active Attempt
                </Link>
              ) : null}
              <Link
                to="/"
                className="inline-flex items-center rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800"
              >
                Back to Exams Catalog
              </Link>
            </div>
          }
        />
      </div>
    );
  }

  const passed = result.result === 'PASS';

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-indigo-600"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to Exams Catalog
        </Link>
      </div>

      {/* Outcome Banner */}
      <section
        className={`rounded-2xl border p-6 shadow-xs sm:p-8 ${
          passed
            ? 'border-emerald-200 bg-emerald-50/70'
            : 'border-rose-200 bg-rose-50/70'
        }`}
      >
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-4">
            <div
              className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-full ${
                passed ? 'bg-emerald-100 text-emerald-700' : 'bg-rose-100 text-rose-700'
              }`}
            >
              {passed ? (
                <CheckCircle2 className="h-7 w-7" aria-hidden="true" />
              ) : (
                <XCircle className="h-7 w-7" aria-hidden="true" />
              )}
            </div>
            <div>
              <span
                className={`inline-flex rounded-full px-3 py-0.5 text-xs font-bold uppercase tracking-wide ${
                  passed ? 'bg-emerald-600 text-white' : 'bg-rose-600 text-white'
                }`}
              >
                {result.result}
              </span>
              <h1 className="mt-2 text-2xl font-bold text-slate-900">
                {exam?.name ?? `Exam #${result.examId}`}
              </h1>
              <p className="mt-1 text-sm text-slate-700">{result.feedback}</p>
            </div>
          </div>

          <div className="rounded-xl bg-white px-6 py-4 text-center shadow-xs ring-1 ring-slate-200/70">
            <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
              Final Score
            </p>
            <p
              className={`mt-1 text-3xl font-extrabold tabular-nums ${
                passed ? 'text-emerald-700' : 'text-rose-700'
              }`}
            >
              {result.scorePercent.toFixed(1)}%
            </p>
            {exam ? (
              <p className="mt-0.5 text-xs text-slate-500">
                Passing: {exam.passingScore}%
              </p>
            ) : null}
          </div>
        </div>
      </section>

      {/* Aggregate Breakdown */}
      <section className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-emerald-700">
            <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
            Correct
          </div>
          <p className="mt-2 text-3xl font-bold tabular-nums text-slate-900">
            {result.correctCount}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-rose-700">
            <XCircle className="h-4 w-4" aria-hidden="true" />
            Wrong
          </div>
          <p className="mt-2 text-3xl font-bold tabular-nums text-slate-900">
            {result.wrongCount}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
            <HelpCircle className="h-4 w-4" aria-hidden="true" />
            Unanswered
          </div>
          <p className="mt-2 text-3xl font-bold tabular-nums text-slate-900">
            {result.unansweredCount}
          </p>
        </div>
      </section>

      {/* Attempt Metadata */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
        <h2 className="text-sm font-semibold text-slate-900">Attempt Summary</h2>
        <dl className="mt-4 grid gap-4 text-sm sm:grid-cols-3">
          <div>
            <dt className="text-xs text-slate-500">Attempt ID</dt>
            <dd className="mt-0.5 font-semibold text-slate-900">#{result.attemptId}</dd>
          </div>
          <div>
            <dt className="text-xs text-slate-500">Points Earned</dt>
            <dd className="mt-0.5 font-semibold text-slate-900">
              {result.earnedPoints} / {result.totalPoints}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-slate-500">Submission</dt>
            <dd className="mt-0.5 inline-flex items-center gap-1.5 font-semibold text-slate-900">
              <Clock className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
              {result.submissionType === 'AUTO' ? 'Auto-submitted (Time Expired)' : 'Manual'}
            </dd>
          </div>
          <div className="sm:col-span-3">
            <dt className="text-xs text-slate-500">Submitted At</dt>
            <dd className="mt-0.5 font-medium text-slate-800">
              {formatTimestamp(result.submittedAt)}
            </dd>
          </div>
        </dl>

        <div className="mt-5 flex items-start gap-2.5 rounded-xl bg-slate-50 p-3.5 text-xs text-slate-600">
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-slate-500" aria-hidden="true" />
          <span>
            For exam integrity, question-level answer keys and correct answers are not disclosed.
          </span>
        </div>
      </section>
    </div>
  );
}
