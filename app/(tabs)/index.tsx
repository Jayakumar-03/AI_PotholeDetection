/**
 * 1. Mission Control — Stage 2 dashboard.
 * Live mock telemetry via DroneService subscription; stats and ledgers from
 * mock data. Demo only — no commands, no network, no backend.
 */
import { useEffect, useState } from 'react';
import { Link } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { DataPanel } from '@/src/components/DataPanel';
import { DemoBanner } from '@/src/components/DemoBanner';
import { HeliosHeader } from '@/src/components/HeliosHeader';
import { SectionHeading } from '@/src/components/SectionHeading';
import { StatusDot, type StatusTone } from '@/src/components/StatusDot';
import { TelemetryRow } from '@/src/components/TelemetryRow';
import { TEST_GRID_NOTE, mockMissions } from '@/src/mocks';
import { droneService } from '@/src/services/DroneService';
import { useAppState } from '@/src/state/AppContext';
import { palette, shared, spacing, type } from '@/src/theme';
import type { DetectionSeverity, DroneTelemetry, MissionStatus } from '@/src/types';

const NAV: { href: '/detect' | '/control' | '/map' | '/reports' | '/settings'; code: string; label: string }[] = [
  { href: '/detect', code: 'DT', label: 'LIVE DETECTION' },
  { href: '/control', code: 'DR', label: 'DRONE CONTROL' },
  { href: '/map', code: 'MP', label: 'INSPECTION MAP' },
  { href: '/reports', code: 'RP', label: 'REPORTS + HISTORY' },
  { href: '/settings', code: 'ST', label: 'SETTINGS' },
];

function sevTone(s: DetectionSeverity): StatusTone {
  switch (s) {
    case 'CRITICAL':
      return 'bad';
    case 'HIGH':
      return 'warn';
    default:
      return 'idle';
  }
}

function missionTone(s: MissionStatus): StatusTone {
  switch (s) {
    case 'ACTIVE':
      return 'ok';
    case 'PLANNED':
      return 'warn';
    case 'ABORTED':
      return 'bad';
    default:
      return 'idle';
  }
}

function clock(iso: string): string {
  return `${iso.slice(11, 19)} UTC`;
}

export default function MissionControlScreen() {
  const { detections, connectionStatus } = useAppState();
  const [tele, setTele] = useState<DroneTelemetry | null>(null);

  useEffect(() => {
    let off: (() => void) | undefined;
    droneService.getSnapshot().then(setTele);
    off = droneService.subscribe(setTele);
    return () => off?.();
  }, []);

  const activeMission = mockMissions.find((m) => m.status === 'ACTIVE') ?? null;
  const total = detections.length;
  const highSev = detections.filter((d) => d.severity === 'HIGH' || d.severity === 'CRITICAL').length;
  const avgConf = total > 0 ? detections.reduce((n, d) => n + d.confidence, 0) / total : 0;
  const recent = [...detections].sort((a, b) => (a.timestamp < b.timestamp ? 1 : -1)).slice(0, 3);
  const detMeta = connectionStatus === 'connected-real' ? 'YOLO26N' : 'REAL';

  return (
    <SafeAreaView style={shared.screen}>
      <ScrollView contentContainerStyle={shared.screenPad}>
        <HeliosHeader title="MISSION CONTROL" index="HL-01" meta="FIELD UNIT 01 // SECTOR OPS" />
        <DemoBanner />

        <SectionHeading index="01" title="MISSION STATUS" meta="MOCK" />
        {activeMission ? (
          <DataPanel label={`${activeMission.id} — ${activeMission.name.toUpperCase()}`}>
            <StatusDot tone="ok" label="ACTIVE — SIMULATED FLIGHT" />
            <View style={styles.gap} />
            <TelemetryRow label="DETECTIONS" value={String(activeMission.detectionCount)} />
            <TelemetryRow label="DISTANCE FLOWN" value={`${activeMission.distanceM.toFixed(0)} M`} />
            <TelemetryRow label="STARTED" value={activeMission.startedAt.slice(0, 10)} />
          </DataPanel>
        ) : (
          <DataPanel label="MISSIONS">
            <StatusDot tone="warn" label="NO ACTIVE MISSION" />
          </DataPanel>
        )}

        <Link href="/detect" asChild>
          <Pressable style={styles.cta} accessibilityRole="button" accessibilityLabel="Open live detection">
            <Text style={styles.ctaCode}>DT</Text>
            <Text style={styles.ctaLabel}>OPEN LIVE DETECTION</Text>
            <Text style={styles.ctaArrow}>→</Text>
          </Pressable>
        </Link>

        <SectionHeading index="02" title="TELEMETRY" meta={tele ? 'LIVE MOCK · 2S' : 'ACQUIRING'} />
        <DataPanel label={tele ? `UNIT ${tele.droneId}` : 'UNIT —'}>
          {tele ? (
            <>
              <TelemetryRow label="BATTERY" value={`${tele.batteryPct.toFixed(0)} %`} />
              <View style={styles.barTrack}>
                <View style={[styles.barFill, { width: `${Math.round(tele.batteryPct)}%` }]} />
              </View>
              <TelemetryRow label="ALTITUDE" value={`${tele.altitudeM.toFixed(1)} M`} />
              <TelemetryRow label="SPEED" value={`${tele.speedMs.toFixed(1)} M/S`} />
              <TelemetryRow label="LINK QUALITY" value={`${tele.linkQualityPct} %`} />
              <TelemetryRow label="MODE" value={tele.mode} />
            </>
          ) : (
            <StatusDot tone="idle" label="ACQUIRING TELEMETRY…" />
          )}
        </DataPanel>

        <SectionHeading index="03" title="DETECTION STATS" meta={detMeta} />
        <DataPanel label="AI MODEL LOG">
          <TelemetryRow label="TOTAL DETECTIONS" value={String(total)} />
          <TelemetryRow label="HIGH SEVERITY" value={String(highSev)} />
          <TelemetryRow label="MEAN CONFIDENCE" value={total > 0 ? `${Math.round(avgConf * 100)} %` : '—'} />
        </DataPanel>

        <SectionHeading index="04" title="RECENT DETECTIONS" meta={detMeta} />
        {recent.length > 0 ? (
          recent.map((d) => (
            <View key={d.id} style={styles.detRow}>
              <StatusDot tone={sevTone(d.severity)} label={d.severity} />
              <View style={styles.detMeta}>
                <Text style={styles.detId}>{d.id}</Text>
                <Text style={styles.detSub}>
                  {clock(d.timestamp)} · {(d.confidence * 100).toFixed(0)}%
                </Text>
              </View>
            </View>
          ))
        ) : (
          <DataPanel label="DETECTIONS">
            <StatusDot tone="idle" label="NO DETECTIONS LOGGED" />
          </DataPanel>
        )}

        <SectionHeading index="05" title="RECENT MISSIONS" meta="MOCK" />
        {mockMissions.map((m) => (
          <View key={m.id} style={styles.detRow}>
            <StatusDot tone={missionTone(m.status)} label={m.status} />
            <View style={styles.detMeta}>
              <Text style={styles.detId}>{m.name}</Text>
              <Text style={styles.detSub}>
                {m.id} · {m.detectionCount} DETECTIONS
              </Text>
            </View>
          </View>
        ))}

        <SectionHeading index="06" title="NAVIGATE" meta="6 DESTINATIONS" />
        {NAV.map((n) => (
          <Link key={n.href} href={n.href} asChild>
            <Pressable style={styles.navRow}>
              <Text style={styles.navCode}>{n.code}</Text>
              <Text style={styles.navLabel}>{n.label}</Text>
              <Text style={styles.navArrow}>→</Text>
            </Pressable>
          </Link>
        ))}

        <Text style={styles.foot}>{TEST_GRID_NOTE}</Text>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  gap: { height: spacing.s },
  cta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.m,
    backgroundColor: palette.ember,
    borderRadius: 4,
    minHeight: 56,
    paddingVertical: spacing.m,
    paddingHorizontal: spacing.m,
    marginTop: spacing.m,
  },
  ctaCode: { ...type.monoValue, color: palette.paper },
  ctaLabel: { ...type.section, color: palette.paper, flex: 1 },
  ctaArrow: { ...type.monoValue, color: palette.paper },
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
  detRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.m,
    backgroundColor: palette.card,
    borderWidth: 1,
    borderColor: palette.line,
    borderRadius: 4,
    paddingVertical: spacing.m,
    paddingHorizontal: spacing.m,
    marginTop: spacing.s,
  },
  detMeta: { flex: 1, gap: 2 },
  detId: { ...type.section, color: palette.ink, fontSize: 14 },
  detSub: { ...type.micro, color: palette.muted, fontSize: 10 },
  navRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.m,
    backgroundColor: palette.card,
    borderWidth: 1,
    borderColor: palette.line,
    borderRadius: 4,
    paddingVertical: spacing.m,
    paddingHorizontal: spacing.m,
    marginTop: spacing.s,
  },
  navCode: { ...type.monoValue, color: palette.ember },
  navLabel: { ...type.section, color: palette.ink, flex: 1 },
  navArrow: { ...type.monoValue, color: palette.muted },
  foot: { ...type.micro, color: palette.muted, marginTop: spacing.l },
});
