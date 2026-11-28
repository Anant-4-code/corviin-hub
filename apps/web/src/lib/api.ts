import { REQUEST_HEADERS } from '@corviin-hub/shared';
import { useAppStore } from './store';

const API_BASE = import.meta.env.VITE_API_BASE_URL || '/api/v1';

export class ApiError extends Error {
  statusCode: number;
  code: string;
  constructor(statusCode: number, code: string, message: string) {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
    this.name = 'ApiError';
  }
}

function getHeaders(): Record<string, string> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  try {
    const state = useAppStore.getState();
    if (state.selectedProfileId) headers[REQUEST_HEADERS.profileId] = state.selectedProfileId;
    if (state.selectedWorkspaceId) headers[REQUEST_HEADERS.workspaceId] = state.selectedWorkspaceId;
  } catch {
    // fallback to localStorage if store is not yet initialized
    try {
      const raw = localStorage.getItem('corviin-hub-state');
      if (raw) {
        const parsed = JSON.parse(raw);
        const s = parsed?.state;
        if (s?.selectedProfileId && !headers[REQUEST_HEADERS.profileId]) headers[REQUEST_HEADERS.profileId] = s.selectedProfileId;
        if (s?.selectedWorkspaceId && !headers[REQUEST_HEADERS.workspaceId]) headers[REQUEST_HEADERS.workspaceId] = s.selectedWorkspaceId;
      }
    } catch { /* ignore */ }
  }
  return headers;
}

async function request<T>(method: string, path: string, body?: unknown, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    method,
    headers: { ...getHeaders(), ...(init?.headers as Record<string, string>) },
    body: body ? JSON.stringify(body) : undefined,
    signal: init?.signal,
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new ApiError(res.status, err.code || 'UNKNOWN', err.message || 'Request failed');
  }
  return res.json();
}

export const api = {
  get: <T>(path: string, init?: RequestInit) => request<T>('GET', path, undefined, init),
  post: <T>(path: string, body?: unknown, init?: RequestInit) => request<T>('POST', path, body, init),
  patch: <T>(path: string, body?: unknown, init?: RequestInit) => request<T>('PATCH', path, body, init),
  delete: <T>(path: string, body?: unknown, init?: RequestInit) => request<T>('DELETE', path, body, init),
};

