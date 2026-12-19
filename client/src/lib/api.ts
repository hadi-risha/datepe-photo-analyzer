import type { AnalyzeResponse, ApiError, RubricInfo } from '@shared/types';

const BASE = (import.meta.env.VITE_API_URL as string | undefined) ?? '';

export class ApiFailure extends Error {
  constructor(message: string, public code = 'UNKNOWN') {
    super(message);
  }
}

/** XHR (not fetch) so we can show real upload progress on slow mobile connections. */
export function analyzePhotos(files: File[], onUploadProgress: (fraction: number) => void, signal: AbortSignal): Promise<AnalyzeResponse> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    const form = new FormData();
    files.forEach((f) => form.append('photos', f, f.name));

    xhr.open('POST', `${BASE}/api/analyze`);
    xhr.responseType = 'json';
    xhr.timeout = 120_000;
    xhr.upload.onprogress = (e) => e.lengthComputable && onUploadProgress(e.loaded / e.total);
    xhr.onload = () => {
      const body = xhr.response as AnalyzeResponse | ApiError | null;
      if (xhr.status >= 200 && xhr.status < 300 && body && 'reports' in body) return resolve(body);
      const err = body && 'error' in body ? body.error : undefined;
      reject(new ApiFailure(err?.message ?? 'Something went wrong. Please try again.', err?.code));
    };
    xhr.onerror = () => reject(new ApiFailure('Could not reach the server. Check your connection and try again.', 'NETWORK'));
    xhr.ontimeout = () => reject(new ApiFailure('This is taking too long. Please try again.', 'TIMEOUT'));
    xhr.onabort = () => reject(new DOMException('Cancelled', 'AbortError'));
    signal.addEventListener('abort', () => xhr.abort(), { once: true });
    xhr.send(form);
  });
}

export async function fetchRubric(): Promise<RubricInfo> {
  const res = await fetch(`${BASE}/api/rubric`);
  if (!res.ok) throw new ApiFailure('Could not load the scoring method.');
  return res.json();
}
