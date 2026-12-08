/**
 * 3. Drone Control — Stage 3 operations interface.
 *
 * SAFETY: demo only. Telemetry is simulated via MockDroneService. Every
 * command button calls `sendFlightCommand`, which REFUSES with DEMO_MODE —
 * the mock owns no transport, so no command can ever leave the app. Taps
 * surface the refusal honestly instead of pretending to fly.
 */
import { useEffect, useState } from 'react';
import { Link } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { DataPanel } from '@/src/components/DataPanel';
import { DemoBanner } from '@/src/components/DemoBanner';
import { HeliosHeader } from '@/src/components/HeliosHeader';
import { SectionHeading } from '@/src/components/SectionHeading';
import { StatusDot } from '@/src/components/StatusDot';
import { TelemetryRow } from '@/src/components/TelemetryRow';
import { droneService } from '@/src/services/DroneService';
import { palette, shared, spacing, type } from '@/src/theme';
import type { DroneTelemetry, FlightCommandType } from '@/src/types';

const COMMANDS: { cmd: FlightCommandType; code: string; blurb: string }[] = [
  { cmd: 'TAKEOFF', code: 'TO', blurb: 'CLIMB TO 25 M (SIM)' },
  { cmd: 'HOVER', code: 'HO', blurb: 'HOLD POSITION (SIM)' },
  { cmd: 'GOTO', code: 'GO', blurb: 'NEXT WAYPOINT (SIM)' },
  { cmd: 'RTL', code: 'RT', blurb: 'RETURN TO LAUNCH (SIM)' },
  { cmd: 'LAND', code: 'LA', blurb: 'DESCEND + DISARM (SIM)' },
];

export default function ControlScreen() {
  const [tele, setTele] = useState<DroneTelemetry | null>(null);
  const [result, setResult] = useState<{ cmd: FlightCommandType; message: string } | null>(null);

  useEffect(() => {
    let off: (() => void) | undefined;
    droneService.getSnapshot().then(setTele);
    off = droneService.subscribe(setTele);
    return () => off?.();
  }, []);

  async function onCommand(cmd: FlightCommandType) {
    // Mock transport: always refuses with DEMO_MODE. Nothing is transmitted.
    const r = await droneService.sendFlightCommand({ type: cmd });
    setResult({ cmd, message: r.message });
  }

  return (
    <SafeAreaView style={shared.screen}>
      <ScrollView contentContainerStyle={shared.screenPad}>
        <HeliosHeader title="DRONE CONTROL" index="HL-03" meta="COMMAND LINK // DEMO ONLY" />
        <DemoBanner />

        <SectionHeading index="01" title="LINK STATUS" meta="SIMULATED" />
        <DataPanel label="COMMAND LINK">
          <StatusDot tone="idle" label="DEMO LINK — NO REAL DRONE" />
          <View style={styles.gap} />
          <TelemetryRow label="UNIT" value={tele ? tele.droneId : 'HL-DEMO-01'} />
          <TelemetryRow label="TRANSPORT" value="NONE — MOCK ONLY" />
          <TelemetryRow label="REAL LINK" value="NOT CONNECTED" />
        </DataPanel>

        <SectionHeading index="02" title="TELEMETRY" meta={tele ? 'LIVE MOCK · 2S' : 'ACQUIRING'} />
        <DataPanel label="FLIGHT STATE">
          {tele ? (
            <>
              <TelemetryRow label="MODE" value={tele.mode} />
              <TelemetryRow label="ARMED" value={tele.armed ? 'YES (SIM)' : 'NO'} />
              <TelemetryRow label="BATTERY" value={`${tele.batteryPct.toFixed(0)} %`} />
              <View style={styles.barTrack}>
                <View style={[styles.barFill, { width: `${Math.round(tele.batteryPct)}%` }]} />
              </View>
              <TelemetryRow label="ALTITUDE" value={`${tele.altitudeM.toFixed(1)} M`} />
              <TelemetryRow label="SPEED" value={`${tele.speedMs.toFixed(1)} M/S`} />
              <TelemetryRow label="LINK QUALITY" value={`${tele.linkQualityPct} %`} />
            </>
          ) : (
            <StatusDot tone="idle" label="ACQUIRING TELEMETRY…" />
          )}
        </DataPanel>

        <SectionHeading index="03" title="COMMANDS" meta="SIMULATED" />
        {COMMANDS.map((c) => (
          <Pressable
            key={c.cmd}
            onPress={() => onCommand(c.cmd)}
            style={styles.cmdBtn}
            accessibilityRole="button"
            accessibilityLabel={`${c.cmd}, demo control — issues no real command`}>
            <Text style={styles.cmdCode}>{c.code}</Text>
            <View style={styles.cmdMeta}>
              <Text style={styles.cmdLabel}>{c.cmd}</Text>
              <Text style={styles.cmdBlurb}>{c.blurb}</Text>
            </View>
            <Text style={styles.cmdSim}>SIM</Text>
          </Pressable>
        ))}

        <DataPanel label="LAST COMMAND RESULT">
          {result ? (
            <>
              <StatusDot tone="warn" label={`BLOCKED — ${result.cmd} NOT ISSUED`} />
              <View style={styles.gap} />
              <Text style={styles.resultMsg}>{result.message}</Text>
            </>
          ) : (
            <StatusDot tone="idle" label="NO COMMAND SENT THIS SESSION" />
          )}
        </DataPanel>
        <Text style={styles.note}>
          REAL FLIGHT COMMANDS UNAVAILABLE UNTIL A VERIFIED REAL INTEGRATION EXISTS.
        </Text>

        <Link href="/settings" style={styles.link}>
          CONNECTION SETTINGS →
        </Link>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  gap: { height: spacing.s },
  barTrack: {
    height: 6,
    backgroundColor: palette.paperDeep,
    borderWidth: 1,
    borderColor: palette.line,
    borderRadius: 2,
    marginVertical: spacing.s,
    overflow: 'hidden',
  },
  barFill: { height: '100%', backgroundColor: palette.ember },
  cmdBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.m,
    backgroundColor: palette.card,
    borderWidth: 1.5,
    borderColor: palette.ember,
    borderRadius: 4,
    minHeight: 56,
    paddingVertical: spacing.m,
    paddingHorizontal: spacing.m,
    marginTop: spacing.s,
  },
  cmdCode: { ...type.monoValue, color: palette.ember },
  cmdMeta: { flex: 1, gap: 2 },
  cmdLabel: { ...type.section, color: palette.ink },
  cmdBlurb: { ...type.micro, color: palette.muted, fontSize: 10 },
  cmdSim: { ...type.micro, fontSize: 10, color: palette.paper, backgroundColor: palette.ink, paddingHorizontal: 6, paddingVertical: 3 },
  resultMsg: { ...type.micro, color: palette.charcoal, lineHeight: 16 },
  note: { ...type.micro, color: palette.bad, marginTop: spacing.m },
  link: { ...type.micro, color: palette.ember, marginTop: spacing.l },
});
