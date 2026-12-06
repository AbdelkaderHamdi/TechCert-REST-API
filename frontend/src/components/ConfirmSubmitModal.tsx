import { AlertTriangle, CheckCircle2, Loader2, X } from 'lucide-react';

interface ConfirmSubmitModalProps {
  isOpen: boolean;
  totalQuestions: number;
  answeredCount: number | null;
  isSubmitting: boolean;
  errorMessage: string | null;
  onCancel: () => void;
  onConfirm: () => void;
}

export function ConfirmSubmitModal({
  isOpen,
  totalQuestions,
  answeredCount,
  isSubmitting,
  errorMessage,
  onCancel,
  onConfirm,
}: ConfirmSubmitModalProps) {
  if (!isOpen) return null;

  const unansweredCount =
    answeredCount !== null ? Math.max(0, totalQuestions - answeredCount) : null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="submit-modal-title"
    >
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-indigo-50 text-indigo-600">
              <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <h2 id="submit-modal-title" className="text-lg font-semibold text-slate-900">
                Submit Exam Attempt?
              </h2>
              <p className="text-xs text-slate-500">
                This action is final and cannot be undone.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onCancel}
            disabled={isSubmitting}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600 disabled:opacity-50"
            aria-label="Close confirmation dialog"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-5 space-y-3 text-sm text-slate-700">
          {unansweredCount !== null ? (
            <div
              className={`rounded-lg border p-3.5 ${
                unansweredCount > 0
                  ? 'border-amber-200 bg-amber-50 text-amber-900'
                  : 'border-emerald-200 bg-emerald-50 text-emerald-900'
              }`}
            >
              <div className="flex items-start gap-2.5">
                {unansweredCount > 0 ? (
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" aria-hidden="true" />
                ) : (
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" aria-hidden="true" />
                )}
                <div>
                  <p className="font-medium">
                    {answeredCount} of {totalQuestions} questions answered
                  </p>
                  {unansweredCount > 0 ? (
                    <p className="mt-0.5 text-xs">
                      You have <strong>{unansweredCount}</strong> unanswered{' '}
                      {unansweredCount === 1 ? 'question' : 'questions'}. Unanswered questions
                      receive 0 points.
                    </p>
                  ) : (
                    <p className="mt-0.5 text-xs">
                      All questions have a saved answer. You can still return to review before
                      submitting.
                    </p>
                  )}
                </div>
              </div>
            </div>
          ) : (
            <p className="rounded-lg border border-slate-200 bg-slate-50 p-3.5 text-slate-700">
              Unanswered questions receive 0 points. Once submitted, you cannot change any
              answers or retake this exam.
            </p>
          )}

          {errorMessage ? (
            <p className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs font-medium text-rose-800">
              {errorMessage}
            </p>
          ) : null}
        </div>

        <div className="mt-6 flex flex-col-reverse gap-2.5 sm:flex-row sm:justify-end">
          <button
            type="button"
            onClick={onCancel}
            disabled={isSubmitting}
            className="inline-flex items-center justify-center rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
          >
            Return to Exam
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={isSubmitting}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                Submitting...
              </>
            ) : (
              'Confirm & Submit'
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
