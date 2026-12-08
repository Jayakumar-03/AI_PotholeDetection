/**
 * HELIOS mock data — Stage 1 foundation.
 *
 * All values are SIMULATED for UI development. Coordinates belong to an
 * explicitly fake "test grid", not a real survey site. Nothing here may be
 * treated as a real telemetry feed, camera URL, or backend response.
 */
import type { DroneTelemetry, Mission, PotholeDetection } from './types';

export const TEST_GRID_NOTE = 'SIMULATED TEST GRID — NOT A REAL SURVEY SITE';

export const mockTelemetrySnapshot: DroneTelemetry = {
  droneId: 'HL-DEMO-01',
  timestamp: '2026-10-11T10:30:00.000Z',
  batteryPct: 78,
  altitudeM: 24.5,
  speedMs: 3.2,
  latitude: 12.9716,
  longitude: 77.5946,
  linkQualityPct: 92,
  mode: 'AUTO_MISSION',
  armed: true,
};

export const mockDetections: PotholeDetection[] = [
  {
    id: 'DET-0001',
    missionId: 'MSN-001',
    timestamp: '2026-10-11T10:24:12.000Z',
    latitude: 12.9719,
    longitude: 77.5949,
    confidence: 0.91,
    severity: 'HIGH',
  },
  {
    id: 'DET-0002',
    missionId: 'MSN-001',
    timestamp: '2026-10-11T10:26:03.000Z',
    latitude: 12.9721,
    longitude: 77.5952,
    confidence: 0.76,
    severity: 'MEDIUM',
  },
  {
    id: 'DET-0003',
    missionId: 'MSN-002',
    timestamp: '2026-10-10T15:02:44.000Z',
    latitude: 12.9708,
    longitude: 77.5938,
    confidence: 0.64,
    severity: 'LOW',
  },
  {
    id: 'DET-0004',
    missionId: 'MSN-002',
    timestamp: '2026-10-10T15:05:31.000Z',
    latitude: 12.9704,
    longitude: 77.5935,
    confidence: 0.88,
    severity: 'CRITICAL',
  },
];

export const mockMissions: Mission[] = [
  {
    id: 'MSN-001',
    name: 'Sector 7 — arterials',
    status: 'ACTIVE',
    startedAt: '2026-10-11T10:15:00.000Z',
    endedAt: null,
    detectionCount: 2,
    distanceM: 1840,
  },
  {
    id: 'MSN-002',
    name: 'Sector 4 — service lanes',
    status: 'COMPLETED',
    startedAt: '2026-10-10T14:45:00.000Z',
    endedAt: '2026-10-10T15:20:00.000Z',
    detectionCount: 2,
    distanceM: 2310,
  },
  {
    id: 'MSN-003',
    name: 'Sector 9 — planned',
    status: 'PLANNED',
    startedAt: '2026-10-12T09:00:00.000Z',
    endedAt: null,
    detectionCount: 0,
    distanceM: 0,
  },
];
