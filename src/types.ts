/**
 * HELIOS shared contracts — Stage 1 foundation.
 *
 * These interfaces are the integration boundary between the mobile app,
 * the AI model team, and the drone hardware team. Field names and units
 * are fixed here; transport (REST endpoints, WebSocket frames, hardware
 * protocol) is intentionally NOT defined — that belongs to the teams
 * that own those systems.
 */

/** Transport state. 'connected-real' must only be used by a verified real integration. */
export type ConnectionStatus = 'demo' | 'connecting' | 'connected-real' | 'link-lost';

export type FlightMode = 'STANDBY' | 'MANUAL' | 'AUTO_MISSION' | 'RTL' | 'UNKNOWN';

export interface DroneTelemetry {
  droneId: string;
  /** ISO-8601 timestamp of the sample. */
  timestamp: string;
  /** 0–100. */
  batteryPct: number;
  /** metres above take-off point. */
  altitudeM: number;
  /** metres per second. */
  speedMs: number;
  latitude: number;
  longitude: number;
  /** 0–100 radio link quality estimate. */
  linkQualityPct: number;
  mode: FlightMode;
  armed: boolean;
}

export type DetectionSeverity = 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';

export interface PotholeDetection {
  id: string;
  missionId: string;
  /** ISO-8601 timestamp of detection. */
  timestamp: string;
  latitude: number;
  longitude: number;
  /** 0–1 model confidence. */
  confidence: number;
  severity: DetectionSeverity;
}

export type MissionStatus = 'PLANNED' | 'ACTIVE' | 'COMPLETED' | 'ABORTED';

export interface Mission {
  id: string;
  name: string;
  status: MissionStatus;
  /** ISO-8601. */
  startedAt: string;
  /** ISO-8601 or null while PLANNED/ACTIVE. */
  endedAt: string | null;
  detectionCount: number;
  /** metres flown. */
  distanceM: number;
}

export type FlightCommandType = 'TAKEOFF' | 'LAND' | 'HOVER' | 'GOTO' | 'RTL' | 'DISARM';

export interface FlightCommand {
  type: FlightCommandType;
  params?: {
    latitude?: number;
    longitude?: number;
    altitudeM?: number;
  };
}

export type FlightCommandRefusal =
  | 'DEMO_MODE'
  | 'NOT_CONNECTED'
  | 'TRANSPORT_MISSING';

export interface FlightCommandResult {
  ok: boolean;
  /** 'ACCEPTED' only from a verified real integration. Mock/Stage-1 always refuses. */
  reason: 'ACCEPTED' | FlightCommandRefusal;
  message: string;
}

export interface BoundingBoxPct {
  left: number;
  top: number;
  width: number;
  height: number;
}

export interface DetectionBox {
  detection_id: string;
  label: string;
  confidence: number;
  severity: DetectionSeverity;
  xyxy: [number, number, number, number];
  pct: BoundingBoxPct;
}

export interface GpsInfo {
  latitude: number | null;
  longitude: number | null;
  source: 'exif' | 'request' | 'none';
}

export interface PredictionResponse {
  prediction_id: string;
  timestamp: string;
  inference_ms: number;
  image_width: number;
  image_height: number;
  conf_threshold: number;
  detection_count: number;
  gps: GpsInfo;
  boxes: DetectionBox[];
  detections: PotholeDetection[];
}

export interface HealthStatus {
  status: 'ok' | 'degraded';
  model_loaded: boolean;
  timestamp: string;
}

export interface ModelStatus {
  loaded: boolean;
  model_name: string;
  weights_file: string;
  task: string | null;
  classes: Record<string, string> | null;
  imgsz: number;
  default_conf: number;
  device: string;
  error?: string | null;
  metadata?: Record<string, unknown> | null;
}

export interface ImageUploadInput {
  uri: string;
  fileName?: string | null;
  mimeType?: string | null;
  webFile?: Blob | File | null;
}
