/**
 * HELIOS app state — integrated with RealDetectionService.
 *
 * Drone telemetry/commands remain in demo mode (`DroneService` is simulated).
 * AI pothole detection connects to the configured FastAPI YOLO26n backend
 * without using mock detection data once real integration is active.
 */
import { createContext, useCallback, useContext, useState, type ReactNode } from 'react';
import { realDetectionService } from '../services/DetectionService';
import type {
  ConnectionStatus,
  ImageUploadInput,
  ModelStatus,
  PotholeDetection,
  PredictionResponse,
} from '../types';

interface AppStateValue {
  /** Drone flight control remains locked in demo mode (no hardware link). */
  readonly demoMode: true;
  readonly connectionStatus: ConnectionStatus;
  readonly backendUrl: string;
  setBackendUrl: (url: string) => void;
  readonly realIntegrationAvailable: boolean;
  readonly modelStatus: ModelStatus | null;
  readonly backendError: string | null;
  readonly detections: PotholeDetection[];
  readonly lastPrediction: PredictionResponse | null;
  readonly lastImageUri: string | null;
  readonly isAnalyzing: boolean;
  testBackendConnection: (urlOverride?: string) => Promise<{ ok: boolean; error?: string }>;
  runDetection: (image: ImageUploadInput, conf?: number) => Promise<PredictionResponse>;
  refreshDetections: () => Promise<void>;
  clearScanError: () => void;
}

const AppStateContext = createContext<AppStateValue | null>(null);

function mergeDetections(incoming: PotholeDetection[], existing: PotholeDetection[]): PotholeDetection[] {
  const seen = new Set<string>();
  const merged: PotholeDetection[] = [];
  for (const item of [...incoming, ...existing]) {
    if (!seen.has(item.id)) {
      seen.add(item.id);
      merged.push(item);
    }
  }
  return merged;
}

export function AppProvider({ children }: { children: ReactNode }) {
  const [backendUrl, setBackendUrlState] = useState('');
  const [connectionStatus, setConnectionStatus] = useState<ConnectionStatus>('demo');
  const [modelStatus, setModelStatus] = useState<ModelStatus | null>(null);
  const [backendError, setBackendError] = useState<string | null>(null);
  const [detections, setDetections] = useState<PotholeDetection[]>([]);
  const [lastPrediction, setLastPrediction] = useState<PredictionResponse | null>(null);
  const [lastImageUri, setLastImageUri] = useState<string | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);

  const setBackendUrl = useCallback((url: string) => {
    const normalized = url.trim().replace(/\/+$/, '');
    setBackendUrlState(normalized);
    realDetectionService.setBaseUrl(normalized);
    if (!normalized) {
      setConnectionStatus('demo');
      setModelStatus(null);
      setBackendError(null);
    }
  }, []);

  const testBackendConnection = useCallback(
    async (urlOverride?: string): Promise<{ ok: boolean; error?: string }> => {
      const target = (urlOverride ?? backendUrl).trim().replace(/\/+$/, '');
      if (!target) {
        const msg = 'Backend URL is not set.';
        setConnectionStatus('demo');
        setBackendError(msg);
        return { ok: false, error: msg };
      }

      realDetectionService.setBaseUrl(target);
      setConnectionStatus('connecting');
      setBackendError(null);

      try {
        const health = await realDetectionService.checkHealth(target);
        const status = await realDetectionService.getModelStatus(target);
        setModelStatus(status);

        if (!health.model_loaded || !status.loaded) {
          const msg = status.error || 'Backend reachable, but YOLO26n model is not loaded.';
          setConnectionStatus('link-lost');
          setBackendError(msg);
          return { ok: false, error: msg };
        }

        const remoteHistory = await realDetectionService.listDetections();
        setDetections((prev) => mergeDetections(remoteHistory, prev));
        setConnectionStatus('connected-real');
        return { ok: true };
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Unable to reach FastAPI backend.';
        setConnectionStatus('link-lost');
        setModelStatus(null);
        setBackendError(message);
        return { ok: false, error: message };
      }
    },
    [backendUrl],
  );

  const refreshDetections = useCallback(async () => {
    if (!backendUrl) return;
    try {
      const remoteHistory = await realDetectionService.listDetections();
      setDetections((prev) => mergeDetections(remoteHistory, prev));
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to fetch detections.';
      setBackendError(message);
    }
  }, [backendUrl]);

  const runDetection = useCallback(
    async (image: ImageUploadInput, conf = 0.25): Promise<PredictionResponse> => {
      if (!backendUrl) {
        const err = new Error('Backend URL is not set. Open Settings to configure your FastAPI URL.');
        setBackendError(err.message);
        throw err;
      }

      setIsAnalyzing(true);
      setBackendError(null);
      setLastImageUri(image.uri);
      setLastPrediction(null);

      try {
        const result = await realDetectionService.predictImage(image, {
          baseUrl: backendUrl,
          conf,
          missionId: 'MSN-LIVE',
        });
        setLastPrediction(result);
        setConnectionStatus('connected-real');
        if (result.detections.length > 0) {
          setDetections((prev) => mergeDetections(result.detections, prev));
        }
        return result;
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Inference request failed.';
        setBackendError(message);
        setConnectionStatus('link-lost');
        throw err;
      } finally {
        setIsAnalyzing(false);
      }
    },
    [backendUrl],
  );

  const clearScanError = useCallback(() => {
    setBackendError(null);
  }, []);

  return (
    <AppStateContext.Provider
      value={{
        demoMode: true,
        connectionStatus,
        backendUrl,
        setBackendUrl,
        realIntegrationAvailable: true,
        modelStatus,
        backendError,
        detections,
        lastPrediction,
        lastImageUri,
        isAnalyzing,
        testBackendConnection,
        runDetection,
        refreshDetections,
        clearScanError,
      }}>
      {children}
    </AppStateContext.Provider>
  );
}

export function useAppState(): AppStateValue {
  const v = useContext(AppStateContext);
  if (!v) throw new Error('useAppState must be used inside <AppProvider>.');
  return v;
}
