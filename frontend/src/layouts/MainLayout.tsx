import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Award } from 'lucide-react';
import { IS_MOCK_MODE } from '../services';
import { MockSandboxBar } from '../components/MockSandboxBar';

interface MainLayoutProps {
  children: ReactNode;
  onMockStateChanged?: () => void;
}

export function MainLayout({ children, onMockStateChanged }: MainLayoutProps) {
  return (
    <div className="flex min-h-screen flex-col bg-slate-50 text-slate-900">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-4 sm:px-6">
          <Link
            to="/"
            className="flex items-center gap-2.5 text-slate-900 transition-opacity hover:opacity-85"
          >
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-indigo-600 text-white shadow-xs">
              <Award className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <span className="text-lg font-bold tracking-tight">TechCert</span>
              <span className="ml-2 hidden text-xs font-medium text-slate-500 sm:inline">
                Certification Platform
              </span>
            </div>
          </Link>

          <nav className="flex items-center gap-4 text-sm">
            <Link
              to="/"
              className="font-medium text-slate-600 transition-colors hover:text-indigo-600"
            >
              Exams
            </Link>
            {IS_MOCK_MODE ? (
              <span className="rounded-full bg-indigo-50 px-2.5 py-1 text-xs font-semibold text-indigo-700 ring-1 ring-indigo-200">
                Mock Service
              </span>
            ) : null}
          </nav>
        </div>
      </header>

      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-8 sm:px-6">
        {children}
      </main>

      {IS_MOCK_MODE ? <MockSandboxBar onStateChanged={onMockStateChanged} /> : null}
    </div>
  );
}
