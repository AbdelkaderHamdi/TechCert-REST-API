import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, BookOpen, Clock, PlayCircle, RefreshCw, Target } from 'lucide-react';
import { attemptService, examService } from '../services';
import type { AttemptDto, ExamSummaryDto } from '../types/api';
import { isServiceError, type ServiceError } from '../types/errors';
import { getAnyCachedActiveAttemptId, markAttemptCompletedInCache } from '../utils/attemptCache';
import { formatCountdown } from '../utils/time';
import { EmptyState, ErrorState, LoadingState } from '../components/StatusMessage';

interface ExamsCatalogPageProps {
  refreshToken?: number;
}

export function ExamsCatalogPage({ refreshToken = 0 }: ExamsCatalogPageProps) {
  const [exams, setExams] = useState<ExamSummaryDto[]>([]);
  const [activeAttempt, setActiveAttempt] = useState<AttemptDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<ServiceError | string | null>(null);

  const loadExams = useCallback(async () => {
    setLoading(true);
    setError(null);
    setActiveAttempt(null);

    try {
      const data = await examService.listExams();
      setExams(data);

      const cachedActiveId = getAnyCachedActiveAttemptId();
      if (cachedActiveId !== null) {
        try {
          const verified = await attemptService.getAttempt(cachedActiveId);
          if (verified.status === 'IN_PROGRESS') {
            setActiveAttempt(verified);
          } else {
            markAttemptCompletedInCache(verified.id, verified.candidateId);
          }
        } catch {
          markAttemptCompletedInCache(cachedActiveId);
        }
      }
    } catch (err) {
      setError(isServiceError(err) ? err : 'Failed to load available exams.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadExams();
  }, [loadExams, refreshToken]);

  return (
    <div className="space-y-8">
      <section className="space-y-2">
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
          Available Certification Exams
        </h1>
        <p className="max-w-2xl text-sm text-slate-600 sm:text-base">
          Select an exam below to review the requirements and begin your timed certification
          attempt.
        </p>
      </section>

      {activeAttempt ? (
        <div className="flex flex-col justify-between gap-4 rounded-2xl border border-indigo-200 bg-indigo-50/70 p-4 sm:flex-row sm:items-center sm:p-5">
          <div className="flex items-start gap-3">
            <PlayCircle className="mt-0.5 h-5 w-5 shrink-0 text-indigo-600" aria-hidden="true" />
            <div>
              <p className="text-sm font-semibold text-indigo-950">
                Active Attempt in Progress (Attempt #{activeAttempt.id})
              </p>
              <p className="mt-0.5 text-xs text-indigo-800">
                Candidate #{activeAttempt.candidateId} &middot; Remaining time at last check:{' '}
                {formatCountdown(activeAttempt.remainingSeconds)}
              </p>
            </div>
          </div>
          <Link
            to={`/attempts/${activeAttempt.id}`}
            className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
          >
            Resume Exam
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>
      ) : null}

      {loading ? (
        <LoadingState message="Loading certification exams..." />
      ) : error ? (
        <ErrorState
          error={error}
          action={
            <button
              type="button"
              onClick={() => void loadExams()}
              className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800"
            >
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
              Retry
            </button>
          }
        />
      ) : exams.length === 0 ? (
        <EmptyState
          title="No Certification Exams Available"
          description="There are currently no published exams available to take. Please check back later."
          action={
            <button
              type="button"
              onClick={() => void loadExams()}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
              Refresh List
            </button>
          }
        />
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {exams.map((exam) => (
            <article
              key={exam.id}
              className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-6 shadow-xs transition-shadow hover:shadow-md"
            >
              <div>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700">
                  <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
                  {exam.specialty}
                </span>

                <h2 className="mt-4 text-lg font-semibold text-slate-900">{exam.name}</h2>

                <dl className="mt-4 space-y-2.5 border-t border-slate-100 pt-4 text-sm text-slate-600">
                  <div className="flex items-center justify-between">
                    <dt className="inline-flex items-center gap-1.5 text-slate-500">
                      <Clock className="h-4 w-4 text-slate-400" aria-hidden="true" />
                      Duration
                    </dt>
                    <dd className="font-semibold text-slate-900">
                      {exam.durationMinutes} minutes
                    </dd>
                  </div>
                  <div className="flex items-center justify-between">
                    <dt className="inline-flex items-center gap-1.5 text-slate-500">
                      <Target className="h-4 w-4 text-slate-400" aria-hidden="true" />
                      Passing Score
                    </dt>
                    <dd className="font-semibold text-slate-900">{exam.passingScore}%</dd>
                  </div>
                </dl>
              </div>

              <div className="mt-6">
                <Link
                  to={`/exams/${exam.id}/start`}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-indigo-700"
                >
                  Start Exam
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
