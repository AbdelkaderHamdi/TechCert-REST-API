import { Link, Navigate, Route, Routes } from 'react-router-dom';
import { ExamsCatalogPage } from '../pages/ExamsCatalogPage';
import { StartAttemptPage } from '../pages/StartAttemptPage';
import { ExamAttemptPage } from '../pages/ExamAttemptPage';
import { ResultPage } from '../pages/ResultPage';
import { EmptyState } from '../components/StatusMessage';

interface AppRouterProps {
  refreshToken: number;
}

export function AppRouter({ refreshToken }: AppRouterProps) {
  return (
    <Routes>
      <Route path="/" element={<ExamsCatalogPage refreshToken={refreshToken} />} />
      <Route path="/exams" element={<Navigate to="/" replace />} />
      <Route path="/exams/:examId/start" element={<StartAttemptPage />} />
      <Route path="/attempts/:attemptId" element={<ExamAttemptPage />} />
      <Route path="/attempts/:attemptId/result" element={<ResultPage />} />
      <Route
        path="*"
        element={
          <EmptyState
            title="Page Not Found"
            description="The page you requested does not exist."
            action={
              <Link
                to="/"
                className="inline-flex items-center rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
              >
                Go to Exams Catalog
              </Link>
            }
          />
        }
      />
    </Routes>
  );
}
