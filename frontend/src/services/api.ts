import type {
  HealthStatus,
  HistoryResponse,
  IntelligenceStats,
  VerificationResult,
} from '../types';
import { DEMO_RESULTS } from '../data/demo';

/**
 * API client for the VeritasAI backend (base path /api).
 * In dev, Vite proxies /api -> http://localhost:8000.
 * No API keys ever live in the frontend — the Gemini key is backend-only.
 */

// Same-origin /api by default (Vite dev proxy, Vercel rewrite, nginx proxy).
// VITE_API_BASE_URL may point at another origin, e.g. https://api.example.com
const API_ORIGIN = ((import.meta.env.VITE_API_BASE_URL as string | undefined) ?? '').replace(/\/+$/, '');
const BASE = `${API_ORIGIN}/api`;
const TIMEOUT_MS = 60_000;

export class ApiError extends Error {
  status: number;
  constructor(message: string, status = 0) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

async function request<T>(path: string, init?: RequestInit, timeoutMs = TIMEOUT_MS): Promise<T> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(`${BASE}${path}`, { ...init, signal: controller.signal });
    if (!res.ok) {
      let detail = '';
      try {
        const body = (await res.json()) as { detail?: string; message?: string };
        detail = body.detail ?? body.message ?? '';
      } catch {
        /* non-JSON error body */
      }
      throw new ApiError(detail || `Request failed (${res.status})`, res.status);
    }
    if (res.status === 204) return undefined as T;
    return (await res.json()) as T;
  } catch (err) {
    if (err instanceof ApiError) throw err;
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw new ApiError('The request timed out. The verification service may be busy — please try again.');
    }
    throw new ApiError('API unavailable. Could not reach the VeritasAI backend.');
  } finally {
    window.clearTimeout(timer);
  }
}

function jsonPost(body: unknown): RequestInit {
  return {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  };
}

export const api = {
  verifyText: (text: string) =>
    request<VerificationResult>('/verify/text', jsonPost({ text })),
  verifyUrl: (url: string) =>
    request<VerificationResult>('/verify/url', jsonPost({ url })),
  verifyImage: (file: File, text?: string) => {
    const form = new FormData();
    form.append('file', file);
    if (text && text.trim()) form.append('text', text.trim());
    return request<VerificationResult>('/verify/image', { method: 'POST', body: form });
  },
  getHistory: () => request<HistoryResponse>('/history', undefined, 15_000),
  getHistoryItem: (id: string) =>
    request<VerificationResult>(`/history/${encodeURIComponent(id)}`, undefined, 15_000),
  deleteHistoryItem: (id: string) =>
    request<void>(`/history/${encodeURIComponent(id)}`, { method: 'DELETE' }, 15_000),
  getStats: () => request<IntelligenceStats>('/intelligence/stats', undefined, 15_000),
  getHealth: () => request<HealthStatus>('/health', undefined, 8_000),
};

/* ---------- Local offline-fallback history (only when the API is unreachable) ---------- */

const DEMO_HISTORY_KEY = 'veritasai_demo_history_v1';

export function loadDemoHistory(seed: VerificationResult[]): VerificationResult[] {
  try {
    const raw = window.localStorage.getItem(DEMO_HISTORY_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as VerificationResult[];
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {
    /* storage unavailable */
  }
  saveDemoHistory(seed);
  return seed;
}

export function saveDemoHistory(items: VerificationResult[]): void {
  try {
    window.localStorage.setItem(DEMO_HISTORY_KEY, JSON.stringify(items));
  } catch {
    /* storage unavailable */
  }
}

export function addToDemoHistory(result: VerificationResult): void {
  const items = loadDemoHistory(DEMO_RESULTS);
  saveDemoHistory([result, ...items.filter((i) => i.id !== result.id)].slice(0, 50));
}
