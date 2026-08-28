import { isRecord } from '../../utils/media';

export const API_BASE = import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:4000';

export async function authenticatedApi<T>(token: string, path: string, options: RequestInit = {}) {
  const response = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
      ...options.headers,
    },
  });
  const text = await response.text();
  const data = text ? JSON.parse(text) : null;
  if (!response.ok) {
    const errorMessage = isRecord(data) && typeof data.error === 'string' ? data.error : 'Request failed';
    throw new Error(errorMessage);
  }
  return data as T;
}
