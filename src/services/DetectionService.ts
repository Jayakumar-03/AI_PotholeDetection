/**
 * AI detection boundary — integrated with the HELIOS FastAPI YOLO26n backend.
 *
 * Preserves the `DetectionService` interface while routing detection requests
 * and history retrieval to the real FastAPI inference service.
 */
import { Platform } from 'react-native';
import { mockDetections } from '../mocks';
import type {
  DetectionSeverity,
  HealthStatus,
  ImageUploadInput,
  ModelStatus,
  PotholeDetection,
  PredictionResponse,
} from '../types';

export type DetectionListener = (d: PotholeDetection) => void;

export interface DetectionService {
  readonly kind: 'mock' | 'real';
  listDetections(missionId?: string): Promise<PotholeDetection[]>;
  /** Returns an unsubscribe function. */
  subscribe(listener: DetectionListener): () => void;
}

const VALID_SEVERITIES = new Set<DetectionSeverity>(['LOW', 'MEDIUM', 'HIGH', 'CRITICAL']);
const HEALTH_TIMEOUT_MS = 5000;
const PREDICT_TIMEOUT_MS = 30000;

function normalizeBaseUrl(url: string): string {
  return url.trim().replace(/\/+$/, '');
}

function isValidDetection(raw: unknown): raw is PotholeDetection {
  if (!raw || typeof raw !== 'object') return false;
  const d = raw as Record<string, unknown>;
  if (typeof d.id !== 'string' || d.id.length === 0) return false;
  if (typeof d.missionId !== 'string' || d.missionId.length === 0) return false;
  if (typeof d.timestamp !== 'string' || Number.isNaN(Date.parse(d.timestamp))) return false;
  if (typeof d.latitude !== 'number' || !Number.isFinite(d.latitude) || d.latitude < -90 || d.latitude > 90) {
    return false;
  }
  if (typeof d.longitude !== 'number' || !Number.isFinite(d.longitude) || d.longitude < -180 || d.longitude > 180) {
    return false;
  }
  if (typeof d.confidence !== 'number' || !Number.isFinite(d.confidence)) return false;
  if (typeof d.severity !== 'string' || !VALID_SEVERITIES.has(d.severity as DetectionSeverity)) {
    return false;
  }
  return true;
}

function sanitizeDetection(d: PotholeDetection): PotholeDetection {
  return {
    ...d,
    confidence: Math.max(0, Math.min(1, d.confidence)),
  };
}

function deduplicateDetections(items: PotholeDetection[]): PotholeDetection[] {
  const seen = new Set<string>();
  const out: PotholeDetection[] = [];
  for (const item of items) {
    if (!seen.has(item.id)) {
      seen.add(item.id);
      out.push(item);
    }
  }
  return out;
}

async function fetchWithTimeout(input: string, init: RequestInit, timeoutMs: number): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(input, { ...init, signal: controller.signal });
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError') {
      throw new Error(`Request timed out after ${Math.round(timeoutMs / 1000)}s`);
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

function parseErrorPayload(text: string, status: number, statusText: string): string {
  try {
    const body = JSON.parse(text) as { message?: string; reason?: string; detail?: string };
    if (body?.message) return body.reason ? `${body.reason}: ${body.message}` : body.message;
    if (body?.detail) return String(body.detail);
  } catch {
    // ignore JSON parse failures
  }
  return `HTTP ${status} ${statusText || 'Error'}`.trim();
}

async function parseErrorMessage(res: Response): Promise<string> {
  return parseErrorPayload(await res.text(), res.status, res.statusText);
}

/**
 * Use XMLHttpRequest for multipart/form-data uploads because Expo SDK 58's
 * global `fetch` (`expo/fetch`) rejects React Native `{ uri, name, type }`
 * FormData parts (`Unsupported FormDataPart implementation`).
 */
function postMultipartFormData(
  url: string,
  formData: FormData,
  timeoutMs: number,
): Promise<string> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', url);
    xhr.timeout = timeoutMs;
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        resolve(xhr.responseText);
      } else {
        reject(new Error(parseErrorPayload(xhr.responseText, xhr.status, xhr.statusText)));
      }
    };
    xhr.onerror = () => {
      reject(new Error('Network request failed. Check backend URL and Wi-Fi connection.'));
    };
    xhr.ontimeout = () => {
      reject(new Error(`Request timed out after ${Math.round(timeoutMs / 1000)}s`));
    };
    xhr.send(formData);
  });
}

export class MockDetectionService implements DetectionService {
  readonly kind = 'mock' as const;

  async listDetections(missionId?: string): Promise<PotholeDetection[]> {
    if (!missionId) return [...mockDetections];
    return mockDetections.filter((d) => d.missionId === missionId);
  }

  subscribe(_listener: DetectionListener): () => void {
    return () => undefined;
  }
}

export class RealDetectionService implements DetectionService {
  readonly kind = 'real' as const;
  private baseUrl = '';
  private listeners = new Set<DetectionListener>();
  private history: PotholeDetection[] = [];

  setBaseUrl(url: string): void {
    this.baseUrl = normalizeBaseUrl(url);
  }

  getBaseUrl(): string {
    return this.baseUrl;
  }

  async checkHealth(baseUrlOverride?: string): Promise<HealthStatus> {
    const base = normalizeBaseUrl(baseUrlOverride ?? this.baseUrl);
    if (!base) {
      throw new Error('Backend URL is not configured.');
    }
    const res = await fetchWithTimeout(`${base}/health`, { method: 'GET' }, HEALTH_TIMEOUT_MS);
    if (!res.ok) {
      throw new Error(await parseErrorMessage(res));
    }
    return (await res.json()) as HealthStatus;
  }

  async getModelStatus(baseUrlOverride?: string): Promise<ModelStatus> {
    const base = normalizeBaseUrl(baseUrlOverride ?? this.baseUrl);
    if (!base) {
      throw new Error('Backend URL is not configured.');
    }
    const res = await fetchWithTimeout(`${base}/api/v1/model/status`, { method: 'GET' }, HEALTH_TIMEOUT_MS);
    if (!res.ok) {
      throw new Error(await parseErrorMessage(res));
    }
    return (await res.json()) as ModelStatus;
  }

  async predictImage(
    image: ImageUploadInput,
    options?: {
      baseUrl?: string;
      conf?: number;
      missionId?: string;
      latitude?: number;
      longitude?: number;
    },
  ): Promise<PredictionResponse> {
    const base = normalizeBaseUrl(options?.baseUrl ?? this.baseUrl);
    if (!base) {
      throw new Error('Backend URL is not configured. Set it in Settings first.');
    }

    const formData = new FormData();
    const fileName = image.fileName || 'road_scan.jpg';
    const mimeType = image.mimeType || 'image/jpeg';

    if (Platform.OS === 'web') {
      if (image.webFile) {
        formData.append('file', image.webFile, fileName);
      } else {
        const blobRes = await fetch(image.uri);
        const blob = await blobRes.blob();
        formData.append('file', blob, fileName);
      }
    } else {
      formData.append('file', {
        uri: image.uri,
        name: fileName,
        type: mimeType,
      } as unknown as Blob);
    }

    formData.append('conf', String(options?.conf ?? 0.25));
    formData.append('mission_id', options?.missionId ?? 'MSN-LIVE');
    if (typeof options?.latitude === 'number' && Number.isFinite(options.latitude)) {
      formData.append('latitude', String(options.latitude));
    }
    if (typeof options?.longitude === 'number' && Number.isFinite(options.longitude)) {
      formData.append('longitude', String(options.longitude));
    }

    const responseText = await postMultipartFormData(
      `${base}/api/v1/predict`,
      formData,
      PREDICT_TIMEOUT_MS,
    );

    const raw = JSON.parse(responseText) as PredictionResponse;
    const validDetections = (Array.isArray(raw.detections) ? raw.detections : [])
      .filter(isValidDetection)
      .map(sanitizeDetection);

    if (validDetections.length > 0) {
      this.history = deduplicateDetections([...validDetections, ...this.history]);
      for (const det of validDetections) {
        for (const listener of this.listeners) {
          listener(det);
        }
      }
    }

    return {
      ...raw,
      detections: validDetections,
      boxes: Array.isArray(raw.boxes) ? raw.boxes : [],
    };
  }

  async listDetections(missionId?: string): Promise<PotholeDetection[]> {
    if (!this.baseUrl) {
      return missionId ? this.history.filter((d) => d.missionId === missionId) : [...this.history];
    }

    const query = missionId ? `?mission_id=${encodeURIComponent(missionId)}` : '';
    const res = await fetchWithTimeout(
      `${this.baseUrl}/api/v1/detections${query}`,
      { method: 'GET' },
      HEALTH_TIMEOUT_MS,
    );
    if (!res.ok) {
      throw new Error(await parseErrorMessage(res));
    }
    const payload = (await res.json()) as { detections?: unknown[] };
    const valid = (Array.isArray(payload.detections) ? payload.detections : [])
      .filter(isValidDetection)
      .map(sanitizeDetection);
    this.history = deduplicateDetections(valid);
    return [...this.history];
  }

  subscribe(listener: DetectionListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }
}

export const realDetectionService = new RealDetectionService();
export const detectionService: DetectionService = realDetectionService;
