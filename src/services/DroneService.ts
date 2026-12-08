/**
 * Drone communication boundary — Stage 1 foundation.
 *
 * Only the interface + a mock implementation exist. There is NO real
 * transport here: no hardware protocol, no serial/BLE/MAVLink handling,
 * no backend URL. A RealDroneService may only be added at the integration
 * stage, and only against a protocol specified by the drone team.
 */
import { mockTelemetrySnapshot } from '../mocks';
import type {
  DroneTelemetry,
  FlightCommand,
  FlightCommandResult,
} from '../types';

export type TelemetryListener = (t: DroneTelemetry) => void;

export interface DroneService {
  readonly kind: 'mock' | 'real';
  getSnapshot(): Promise<DroneTelemetry>;
  /** Returns an unsubscribe function. */
  subscribe(listener: TelemetryListener): () => void;
  sendFlightCommand(command: FlightCommand): Promise<FlightCommandResult>;
}

let seq = 0;

function jittered(base: DroneTelemetry): DroneTelemetry {
  seq += 1;
  return {
    ...base,
    timestamp: new Date().toISOString(),
    batteryPct: Math.max(0, base.batteryPct - seq * 0.1),
    altitudeM: base.altitudeM + Math.sin(seq / 3) * 0.6,
    speedMs: Math.max(0, base.speedMs + Math.cos(seq / 2) * 0.4),
  };
}

export class MockDroneService implements DroneService {
  readonly kind = 'mock' as const;

  async getSnapshot(): Promise<DroneTelemetry> {
    return jittered(mockTelemetrySnapshot);
  }

  subscribe(listener: TelemetryListener): () => void {
    const id = setInterval(() => listener(jittered(mockTelemetrySnapshot)), 2000);
    return () => clearInterval(id);
  }

  async sendFlightCommand(command: FlightCommand): Promise<FlightCommandResult> {
    // DEMO GUARD: the mock owns no transport, so no command can leave the app.
    return {
      ok: false,
      reason: 'DEMO_MODE',
      message: `Refused ${command.type}: demo mode — simulated only, no flight command issued.`,
    };
  }
}

export const droneService: DroneService = new MockDroneService();
