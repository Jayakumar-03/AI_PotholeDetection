/**
 * 5. Reports & History — Stage 4.
 * Every figure derives from mockMissions / mockDetections only. Nothing is
 * invented: durations appear solely where endedAt exists, distances use the
 * missions' own distanceM. All data labelled simulated.
 */
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { DataPanel } from '@/src/components/DataPanel';
import { DemoBanner } from '@/src/components/DemoBanner';
import { SectionHeading } from '@/src/components/SectionHeading';
import { StatusDot, type StatusTone } from '@/src/components/StatusDot';
import { TelemetryRow } from '@/src/components/TelemetryRow';
import { TEST_GRID_NOTE, mockMissions } from '@/src/mocks';
import { useAppState } from '@/src/state/AppContext';
import { palette, shared, spacing, type } from '@/src/theme';
import type { DetectionSeverity, MissionStatus } from '@/src/types';

const toneFor: Record<MissionStatus, StatusTone> = {
  ACTIVE: 'ok',
  COMPLETED: 'idle',
  PLANNED: 'warn',
  ABORTED: 'bad',
};

const SEVERITIES: DetectionSeverity[] = ['CRITICAL', 'HIGH', 'MEDIUM', 'LOW'];

const sevBar: Record<DetectionSeverity, string> = {
  CRITICAL: palette.bad,
  HIGH: palette.ember,
  MEDIUM: palette.sun,
  LOW: palette.muted,
};

function formatDistance(m: number): string {
  if (m >= 1000) return `${(m / 1000).toFixed(2)} KM`;
  return `${m.toFixed(0)} M`;
}

function formatDuration(startedAt: string, endedAt: string | null): string {
  if (!endedAt) return '—';
  const mins = Math.round((new Date(endedAt).getTime() - new Date(startedAt).getTime()) / 60000);
  if (mins < 60) return `${mins} MIN`;
  return `${Math.floor(mins / 60)} H ${mins % 60} MIN`;
}

export default function ReportsScreen() {
  const { detections } = useAppState();
  const [sel, setSel] = useState<string | null>(null);

  const missions = mockMissions;
  const totalDet = detections.length;
  const sevCounts = SEVERITIES.map((s) => ({ s, n: detections.filter((d) => d.severity === s).length }));
  const meanConf = totalDet > 0 ? detections.reduce((n, d) => n + d.confidence, 0) / totalDet : 0;
  const totalDist = missions.reduce((n, m) => n + m.distanceM, 0);
  const finished = missions.filter((m) => m.endedAt !== null);
  const totalMins = finished.reduce(
    (n, m) => n + Math.round((new Date(m.endedAt as string).getTime() - new Date(m.startedAt).getTime()) / 60000),
    0,
  );

  return (
    <SafeAreaView style={shared.screen}>
      <ScrollView contentContainerStyle={shared.screenPad}>
        <DemoBanner />

        <SectionHeading index="01" title="SUMMARY" meta="MIXED" />
        <DataPanel label="FLEET & AI TOTALS">
          <TelemetryRow label="MISSIONS" value={String(missions.length)} />
          <TelemetryRow label="COMPLETED" value={String(missions.filter((m) => m.status === 'COMPLETED').length)} />
          <TelemetryRow label="DETECTIONS" value={String(totalDet)} />
          <TelemetryRow label="MEAN CONFIDENCE" value={totalDet > 0 ? `${Math.round(meanConf * 100)} %` : '—'} />
          <TelemetryRow label="DISTANCE FLOWN" value={formatDistance(totalDist)} />
          <TelemetryRow label="LOGGED FLIGHT TIME" value={finished.length > 0 ? `${totalMins} MIN` : '—'} />
        </DataPanel>

        <SectionHeading index="02" title="SEVERITY BREAKDOWN" meta="YOLO26N" />
        <DataPanel label={`${totalDet} DETECTIONS BY SEVERITY`}>
          {totalDet > 0 ? (
            sevCounts.map(({ s, n }) => (
              <View key={s}>
                <TelemetryRow label={s} value={String(n)} />
                <View style={styles.barTrack}>
                  <View style={[styles.barFill, { backgroundColor: sevBar[s], width: `${Math.round((n / totalDet) * 100)}%` }]} />
                </View>
              </View>
            ))
          ) : (
            <StatusDot tone="idle" label="NO DETECTIONS LOGGED" />
          )}
        </DataPanel>

        <SectionHeading index="03" title="MISSION HISTORY" meta={`MOCK (${missions.length})`} />
        {missions.length === 0 ? (
          <DataPanel label="MISSIONS">
            <StatusDot tone="idle" label="NO MISSIONS LOGGED" />
          </DataPanel>
        ) : (
          missions.map((m) => {
            const open = sel === m.id;
            const linked = detections.filter((d) => d.missionId === m.id);
            return (
              <View key={m.id}>
                <Pressable
                  onPress={() => setSel(open ? null : m.id)}
                  style={[styles.mRow, open && styles.mRowOpen]}
                  accessibilityRole="button"
                  accessibilityLabel={`Mission ${m.id}, ${m.status}, select for details`}>
                  <StatusDot tone={toneFor[m.status]} label={m.status} />
                  <View style={styles.mMeta}>
                    <Text style={styles.mName}>{m.name}</Text>
                    <Text style={styles.mSub}>
                      {m.id} · {m.detectionCount} DETECTIONS · {formatDistance(m.distanceM)}
                    </Text>
                  </View>
                  <Text style={styles.mArrow}>{open ? '−' : '+'}</Text>
                </Pressable>
                {open && (
                  <DataPanel label={`${m.id} — DETAIL`}>
                    <TelemetryRow label="STARTED" value={`${m.startedAt.slice(0, 10)} ${m.startedAt.slice(11, 16)} UTC`} />
                    <TelemetryRow label="ENDED" value={m.endedAt ? `${m.endedAt.slice(0, 10)} ${m.endedAt.slice(11, 16)} UTC` : 'IN PROGRESS / —'} />
                    <TelemetryRow label="DURATION" value={formatDuration(m.startedAt, m.endedAt)} />
                    <TelemetryRow label="DISTANCE" value={formatDistance(m.distanceM)} />
                    <TelemetryRow label="LINKED DETECTIONS" value={String(linked.length)} />
                    {linked.map((d) => (
                      <TelemetryRow
                        key={d.id}
                        label={`${d.id} · ${d.severity}`}
                        value={`${(d.confidence * 100).toFixed(0)} %`}
                      />
                    ))}
                  </DataPanel>
                )}
              </View>
            );
          })
        )}

        <Text style={styles.foot}>ALL FIGURES SIMULATED — {TEST_GRID_NOTE}</Text>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  barTrack: {
    height: 6,
    backgroundColor: palette.paperDeep,
    borderWidth: 1,
    borderColor: palette.line,
    borderRadius: 2,
    marginBottom: spacing.s,
    overflow: 'hidden',
  },
  barFill: { height: '100%' },
  mRow: {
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
  mRowOpen: { borderColor: palette.ember, borderWidth: 1.5 },
  mMeta: { flex: 1, gap: 2 },
  mName: { ...type.section, color: palette.ink, fontSize: 14 },
  mSub: { ...type.micro, color: palette.muted, fontSize: 10 },
  mArrow: { ...type.monoValue, color: palette.ember },
  foot: { ...type.micro, color: palette.muted, marginTop: spacing.l },
});
