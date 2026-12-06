import { Clock, AlertTriangle } from 'lucide-react';
import { formatCountdown } from '../utils/time';

interface CountdownTimerProps {
  remainingSeconds: number;
  isExpired: boolean;
}

export function CountdownTimer({ remainingSeconds, isExpired }: CountdownTimerProps) {
  const isCritical = !isExpired && remainingSeconds <= 60;
  const isWarning = !isExpired && !isCritical && remainingSeconds <= 300;

  let containerClasses =
    'bg-slate-100 text-slate-900 border-slate-200';
  if (isExpired) {
    containerClasses = 'bg-rose-50 text-rose-800 border-rose-200';
  } else if (isCritical) {
    containerClasses = 'bg-rose-50 text-rose-700 border-rose-300 animate-pulse';
  } else if (isWarning) {
    containerClasses = 'bg-amber-50 text-amber-800 border-amber-300';
  }

  return (
    <div
      className={`inline-flex items-center gap-2 rounded-lg border px-3.5 py-2 text-sm font-semibold tabular-nums transition-colors ${containerClasses}`}
      role="timer"
      aria-live="polite"
      title="Time remaining based on attempt expiry timestamp"
    >
      {isExpired || isCritical ? (
        <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
      ) : (
        <Clock className="h-4 w-4 shrink-0" aria-hidden="true" />
      )}
      <span>{isExpired ? 'Time Expired (00:00)' : formatCountdown(remainingSeconds)}</span>
    </div>
  );
}
