import type { ReactNode } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  FileSearch,
  Inbox,
  Loader2,
  WifiOff,
} from 'lucide-react';
import type { ServiceError } from '../types/errors';

interface LoadingStateProps {
  message?: string;
}

export function LoadingState({ message = 'Loading...' }: LoadingStateProps) {
  return (
    <div
      className="flex flex-col items-center justify-center rounded-xl border border-slate-200 bg-white px-6 py-14 text-center shadow-xs"
      role="status"
      aria-live="polite"
    >
      <Loader2 className="h-8 w-8 animate-spin text-indigo-600" aria-hidden="true" />
      <p className="mt-3 text-sm font-medium text-slate-600">{message}</p>
    </div>
  );
}

interface EmptyStateProps {
  title: string;
  description: string;
  action?: ReactNode;
}

export function EmptyState({ title, description, action }: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-white px-6 py-14 text-center">
      <div className="flex h-12 w-12 items-center justify-center rounded-full bg-slate-100 text-slate-500">
        <Inbox className="h-6 w-6" aria-hidden="true" />
      </div>
      <h2 className="mt-4 text-lg font-semibold text-slate-900">{title}</h2>
      <p className="mt-1.5 max-w-md text-sm text-slate-600">{description}</p>
      {action ? <div className="mt-5">{action}</div> : null}
    </div>
  );
}

interface ErrorStateProps {
  title?: string;
  error: ServiceError | string;
  action?: ReactNode;
}

function resolveErrorTitle(error: ServiceError): string {
  switch (error.code) {
    case 'BAD_REQUEST':
      return 'Invalid Request';
    case 'UNAUTHORIZED':
      return 'Unauthorized Request';
    case 'EXAM_NOT_FOUND':
      return 'Exam Not Found';
    case 'CANDIDATE_NOT_FOUND':
      return 'Candidate Not Found';
    case 'INVALID_CANDIDATE_ID':
      return 'Invalid Candidate ID';
    case 'ATTEMPT_NOT_FOUND':
      return 'Attempt Not Found';
    case 'QUESTION_NOT_FOUND':
      return 'Question Not Found';
    case 'EXISTING_ATTEMPT':
      return 'Attempt Already Completed or Exists';
    case 'ACTIVE_ATTEMPT_EXISTS':
      return 'Active Attempt Already in Progress';
    case 'ATTEMPT_EXPIRED':
      return 'Exam Time Expired';
    case 'ATTEMPT_SUBMITTED':
      return 'Attempt Already Submitted';
    case 'ATTEMPT_NOT_SUBMITTED':
      return 'Results Not Available Yet';
    case 'NETWORK_ERROR':
      return 'Connection Error';
    default:
      return 'Unable to Complete Request';
  }
}

export function ErrorState({ title, error, action }: ErrorStateProps) {
  const isObj = typeof error !== 'string';
  const message = isObj ? error.message : error;
  const heading = title ?? (isObj ? resolveErrorTitle(error) : 'Something Went Wrong');

  let Icon = AlertCircle;
  let colorClass = 'bg-rose-50 border-rose-200 text-rose-900';
  let iconClass = 'text-rose-600';

  if (isObj) {
    if (error.code === 'NETWORK_ERROR') {
      Icon = WifiOff;
    } else if (
      error.code === 'EXAM_NOT_FOUND' ||
      error.code === 'ATTEMPT_NOT_FOUND' ||
      error.code === 'QUESTION_NOT_FOUND'
    ) {
      Icon = FileSearch;
    } else if (
      error.code === 'EXISTING_ATTEMPT' ||
      error.code === 'ACTIVE_ATTEMPT_EXISTS' ||
      error.code === 'ATTEMPT_EXPIRED' ||
      error.code === 'ATTEMPT_SUBMITTED'
    ) {
      Icon = AlertTriangle;
      colorClass = 'bg-amber-50 border-amber-200 text-amber-950';
      iconClass = 'text-amber-600';
    }
  }

  return (
    <div className={`rounded-xl border p-5 sm:p-6 ${colorClass}`} role="alert">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start">
        <Icon className={`h-6 w-6 shrink-0 ${iconClass}`} aria-hidden="true" />
        <div className="flex-1">
          <h3 className="text-base font-semibold">{heading}</h3>
          <p className="mt-1 text-sm opacity-90">{message}</p>
          {action ? <div className="mt-4 flex flex-wrap gap-2">{action}</div> : null}
        </div>
      </div>
    </div>
  );
}
