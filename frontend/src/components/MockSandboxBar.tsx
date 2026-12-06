import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Beaker, ChevronDown, ChevronUp, RotateCcw } from 'lucide-react';
import {
  getMockSettings,
  resetMockState,
  updateMockSettings,
  type MockSimulationSettings,
} from '../services/mock/mockStore';

interface MockSandboxBarProps {
  onStateChanged?: () => void;
}

export function MockSandboxBar({ onStateChanged }: MockSandboxBarProps) {
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [settings, setSettings] = useState<MockSimulationSettings>(() => getMockSettings());

  const applySetting = (patch: Partial<MockSimulationSettings>) => {
    const next = updateMockSettings(patch);
    setSettings(next);
    onStateChanged?.();
  };

  const handleReset = () => {
    const fresh = resetMockState();
    setSettings(fresh.settings);
    onStateChanged?.();
    navigate('/');
  };

  return (
    <div className="border-t border-slate-200 bg-slate-100/80 text-xs text-slate-700">
      <div className="mx-auto max-w-5xl px-4 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-2 py-2.5">
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1 rounded-full bg-indigo-100 px-2.5 py-0.5 font-semibold text-indigo-800">
              <Beaker className="h-3.5 w-3.5" aria-hidden="true" />
              Phase 1 Mock Mode
            </span>
            <span className="hidden text-slate-500 sm:inline">
              No backend required. Valid mock candidate IDs: <code>1</code>, <code>2</code>,{' '}
              <code>101</code> (active), <code>102</code> (submitted), <code>103</code>.
            </span>
          </div>

          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 py-1 font-medium text-slate-700 hover:bg-slate-50"
          >
            QA Controls
            {open ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronUp className="h-3.5 w-3.5" />}
          </button>
        </div>

        {open ? (
          <div className="border-t border-slate-200 py-3">
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-slate-200 bg-white p-2.5">
                <input
                  type="checkbox"
                  checked={settings.emptyCatalog}
                  onChange={(e) => applySetting({ emptyCatalog: e.target.checked })}
                  className="h-4 w-4 rounded border-slate-300 text-indigo-600"
                />
                <span>Simulate Empty Exam List</span>
              </label>

              <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-slate-200 bg-white p-2.5">
                <input
                  type="checkbox"
                  checked={settings.forceNetworkError}
                  onChange={(e) => applySetting({ forceNetworkError: e.target.checked })}
                  className="h-4 w-4 rounded border-slate-300 text-indigo-600"
                />
                <span>Simulate Network Error</span>
              </label>

              <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-slate-200 bg-white p-2.5">
                <input
                  type="checkbox"
                  checked={settings.shortDurationSeconds === 15}
                  onChange={(e) =>
                    applySetting({ shortDurationSeconds: e.target.checked ? 15 : null })
                  }
                  className="h-4 w-4 rounded border-slate-300 text-indigo-600"
                />
                <span>15s Expiry Timer (New Attempts)</span>
              </label>

              <button
                type="button"
                onClick={handleReset}
                className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white p-2.5 font-medium text-slate-700 hover:bg-slate-50"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                Reset Mock Data
              </button>
            </div>

            <div className="mt-3 flex flex-wrap items-center gap-2">
              <span className="font-medium text-slate-600">Quick-test routes:</span>
              <button
                type="button"
                onClick={() => navigate('/attempts/9002')}
                className="rounded-md bg-white px-2.5 py-1 text-indigo-700 ring-1 ring-slate-200 hover:bg-indigo-50"
              >
                Active Attempt (#9002)
              </button>
              <button
                type="button"
                onClick={() => navigate('/attempts/9001/result')}
                className="rounded-md bg-white px-2.5 py-1 text-indigo-700 ring-1 ring-slate-200 hover:bg-indigo-50"
              >
                Example Result (#9001)
              </button>
              <button
                type="button"
                onClick={() => navigate('/exams/999/start')}
                className="rounded-md bg-white px-2.5 py-1 text-indigo-700 ring-1 ring-slate-200 hover:bg-indigo-50"
              >
                Missing Exam (404)
              </button>
              <button
                type="button"
                onClick={() => navigate('/attempts/99999')}
                className="rounded-md bg-white px-2.5 py-1 text-indigo-700 ring-1 ring-slate-200 hover:bg-indigo-50"
              >
                Missing Attempt (404)
              </button>
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}
