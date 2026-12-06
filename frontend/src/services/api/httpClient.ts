import axios, { AxiosError } from 'axios';
import type { ErrorResponseDto } from '../../types/api';
import { classifyBackendError, ServiceError } from '../../types/errors';

const baseURL = import.meta.env.VITE_API_BASE_URL || '/api';

export const httpClient = axios.create({
  baseURL,
  timeout: 15000,
  headers: {
    'Content-Type': 'application/json',
    Accept: 'application/json',
  },
});

function extractBackendMessage(data: unknown): string | null {
  if (typeof data === 'object' && data !== null && 'message' in data) {
    const msg = (data as Partial<ErrorResponseDto>).message;
    if (typeof msg === 'string' && msg.trim().length > 0) {
      return msg;
    }
  }
  return null;
}

export function toServiceError(error: unknown): ServiceError {
  if (error instanceof ServiceError) {
    return error;
  }

  if (axios.isAxiosError(error)) {
    const axiosErr = error as AxiosError<unknown>;
    if (!axiosErr.response) {
      return new ServiceError(
        0,
        'Unable to reach the TechCert server. Ensure the API server is running and try again.',
        'NETWORK_ERROR',
      );
    }

    const status = axiosErr.response.status;
    const jsonMessage = extractBackendMessage(axiosErr.response.data);

    // Handle proxy / gateway errors when Tomcat is unreachable behind Vite proxy
    if (!jsonMessage && (status === 502 || status === 503 || status === 504)) {
      return new ServiceError(
        0,
        `Backend API is currently unavailable (HTTP ${status}). Verify Tomcat is running on the configured proxy target.`,
        'NETWORK_ERROR',
      );
    }

    // Handle non-JSON error responses (e.g., Tomcat default HTML 404 if WAR context path differs)
    if (!jsonMessage && typeof axiosErr.response.data === 'string' && axiosErr.response.data.includes('<html')) {
      return new ServiceError(
        status,
        `Unexpected server response (HTTP ${status}). Check API base URL and backend deployment path.`,
        classifyBackendError(status, ''),
      );
    }

    const message =
      jsonMessage ||
      axiosErr.message ||
      `Request failed with status ${status}`;
    return new ServiceError(status, message, classifyBackendError(status, message));
  }

  if (error instanceof Error) {
    return new ServiceError(500, error.message, 'UNKNOWN_ERROR');
  }

  return new ServiceError(500, 'An unexpected error occurred', 'UNKNOWN_ERROR');
}
