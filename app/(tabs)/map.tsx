/**
 * 4. Inspection Map — Zoomable Campus / Region survey map with extensible regions.
 *
 * Displays the active survey region map (currently VIT Chennai) inside
 * `ZoomableMapView` and prepares coordinate projection (`projectGeoToMapPct`)
 * for future drone geotagging and additional survey regions via `src/maps/regions.ts`.
 */
import { Link } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View, type DimensionValue } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { DataPanel } from '@/src/components/DataPanel';
import { DemoBanner } from '@/src/components/DemoBanner';
import { HeliosHeader } from '@/src/components/HeliosHeader';
import { SectionHeading } from '@/src/components/SectionHeading';
import { StatusDot } from '@/src/components/StatusDot';
import { TelemetryRow } from '@/src/components/TelemetryRow';
import { VectorRegionMap } from '@/src/components/VectorRegionMap';
import { ZoomableMapView } from '@/src/components/ZoomableMapView';
import { DEFAULT_MAP_REGION, MAP_REGIONS, projectGeoToMapPct } from '@/src/maps/regions';
import { mockTelemetrySnapshot } from '@/src/mocks';
import { useAppState } from '@/src/state/AppContext';
import { palette, shared, spacing, type } from '@/src/theme';
import type { DetectionSeverity } from '@/src/types';

const sevColor: Record<DetectionSeverity, string> = {
  CRITICAL: palette.bad,
  HIGH: palette.ember,
  MEDIUM: palette.sun,
  LOW: palette.muted,
};

const t = mockTelemetrySnapshot;

function clock(iso: string): string {
  return `${iso.slice(11, 19)} UTC`;
}

function hasGps(lat: number, lon: number): boolean {
  return lat !== 0 || lon !== 0;
}

export default function MapScreen() {
  const { detections } = useAppState();
  const [sel, setSel] = useState<string | null>(null);
  const [regionId, setRegionId] = useState(DEFAULT_MAP_REGION.id);
  const [mapZoomed, setMapZoomed] = useState(false);

  const activeRegion = MAP_REGIONS.find((r) => r.id === regionId) ?? DEFAULT_MAP_REGION;
  const droneProjected = projectGeoToMapPct(t.latitude, t.longitude, activeRegion);
  const plottedDetections = detections
    .filter((d) => hasGps(d.latitude, d.longitude))
    .map((d) => ({
      detection: d,
      pos: projectGeoToMapPct(d.latitude, d.longitude, activeRegion),
    }))
    .filter((item): item is { detection: (typeof detections)[number]; pos: { leftPct: number; topPct: number } } =>
      item.pos !== null,
    );

  return (
    <SafeAreaView style={shared.screen}>
      <ScrollView contentContainerStyle={shared.screenPad} scrollEnabled={!mapZoomed}>
        <HeliosHeader
          title="INSPECTION MAP"
          index="HL-04"
          meta={`${activeRegion.name.toUpperCase()} // ${activeRegion.subtitle}`}
        />
        <DemoBanner />

        {MAP_REGIONS.length > 1 ? (
          <View style={styles.regionRow}>
            {MAP_REGIONS.map((region) => {
              const active = region.id === activeRegion.id;
              return (
                <Pressable
                  key={region.id}
                  onPress={() => setRegionId(region.id)}
                  style={[styles.regionChip, active && styles.regionChipActive]}
                  accessibilityRole="button"
                  accessibilityLabel={`Select ${region.name} map region`}>
                  <Text style={[styles.regionChipText, active && styles.regionChipTextActive]}>
                    {region.name.toUpperCase()}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        ) : null}

        <SectionHeading
          index="01"
          title="SURVEY AREA"
          meta={activeRegion.geotagCalibrated ? 'GEOTAG LIVE' : 'PINCH OR + / −'}
        />
        <ZoomableMapView
          aspectRatio={activeRegion.aspectRatio}
          accessibilityLabel={`${activeRegion.name} zoomable vector survey map`}
          onZoomChange={setMapZoomed}
          overlayStatic={
            <>
              <View style={styles.regionBadge}>
                <Text style={styles.regionBadgeText}>{activeRegion.name.toUpperCase()}</Text>
              </View>
              <View style={styles.gridFoot}>
                <Text style={styles.gridFootText}>
                  {activeRegion.geotagCalibrated
                    ? `${activeRegion.name.toUpperCase()} · GEOTAG CALIBRATED`
                    : `${activeRegion.name.toUpperCase()} · GEOTAG PENDING · PINCH / DRAG TO INSPECT`}
                </Text>
              </View>
            </>
          }>
          <VectorRegionMap data={activeRegion.vector} />
          {droneProjected ? (
            <View
              style={[
                styles.drone,
                {
                  left: `${droneProjected.leftPct.toFixed(1)}%` as DimensionValue,
                  top: `${droneProjected.topPct.toFixed(1)}%` as DimensionValue,
                },
              ]}>
              <Text style={styles.droneText}>D</Text>
            </View>
          ) : null}

          {plottedDetections.map(({ detection: d, pos }) => {
            const selected = sel === d.id;
            return (
              <Pressable
                key={d.id}
                onPress={() => setSel(selected ? null : d.id)}
                hitSlop={10}
                style={[
                  styles.marker,
                  {
                    left: `${pos.leftPct.toFixed(1)}%` as DimensionValue,
                    top: `${pos.topPct.toFixed(1)}%` as DimensionValue,
                  },
                ]}
                accessibilityRole="button"
                accessibilityLabel={`Detection ${d.id}, ${d.severity}, select to highlight`}>
                <View
                  style={[
                    styles.dot,
                    { backgroundColor: sevColor[d.severity] },
                    selected && styles.dotSelected,
                  ]}
                />
              </Pressable>
            );
          })}
        </ZoomableMapView>

        <View style={styles.legend}>
          <View style={styles.legendItem}>
            <View style={styles.legendDrone}>
              <Text style={styles.legendDroneText}>D</Text>
            </View>
            <Text style={styles.legendLabel}>DRONE (PENDING GPS)</Text>
          </View>
          {(Object.keys(sevColor) as DetectionSeverity[]).map((s) => (
            <View key={s} style={styles.legendItem}>
              <View style={[styles.legendDot, { backgroundColor: sevColor[s] }]} />
              <Text style={styles.legendLabel}>{s}</Text>
            </View>
          ))}
        </View>

        <SectionHeading index="02" title="DETECTIONS" meta={`REAL (${detections.length})`} />
        {detections.length > 0 ? (
          detections.map((d) => {
            const selected = sel === d.id;
            const coordLabel = hasGps(d.latitude, d.longitude)
              ? `${d.latitude.toFixed(4)},${d.longitude.toFixed(4)}`
              : 'NO EXIF GPS';
            return (
              <Pressable
                key={d.id}
                onPress={() => setSel(selected ? null : d.id)}
                style={[styles.detRow, selected && styles.detRowSelected]}
                accessibilityRole="button"
                accessibilityLabel={`Detection ${d.id}, select to highlight`}>
                <StatusDot
                  tone={d.severity === 'CRITICAL' ? 'bad' : d.severity === 'HIGH' ? 'warn' : 'idle'}
                  label={d.severity}
                />
                <View style={styles.detMeta}>
                  <Text style={styles.detId}>{d.id}</Text>
                  <Text style={styles.detSub}>
                    {(d.confidence * 100).toFixed(0)}% · {coordLabel} · {clock(d.timestamp)}
                  </Text>
                </View>
              </Pressable>
            );
          })
        ) : (
          <DataPanel label="DETECTIONS">
            <StatusDot tone="idle" label="NO REAL DETECTIONS LOGGED YET" />
          </DataPanel>
        )}

        <DataPanel label={`REGION — ${activeRegion.name.toUpperCase()}`}>
          <TelemetryRow label="ACTIVE AREA" value={activeRegion.name.toUpperCase()} />
          <TelemetryRow
            label="GEOTAG MAPPING"
            value={activeRegion.geotagCalibrated ? 'CALIBRATED' : 'PENDING DRONE GPS'}
          />
          <TelemetryRow label="DRONE UNIT" value={`${t.droneId} (SIMULATED)`} />
        </DataPanel>

        <Link href="/reports" style={styles.link}>
          OPEN REPORTS + HISTORY →
        </Link>
        <Text style={styles.foot}>
          DEMO SECTOR MAP: {activeRegion.name.toUpperCase()} · DRONE GEOTAG MAPPING READY FOR FUTURE CALIBRATION
        </Text>
      </ScrollView>
    </SafeAreaView>
  );
}

const MARKER = 26;

const styles = StyleSheet.create({
  regionRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.s,
    marginTop: spacing.m,
  },
  regionChip: {
    borderWidth: 1,
    borderColor: palette.line,
    backgroundColor: palette.card,
    borderRadius: 4,
    paddingHorizontal: spacing.m,
    paddingVertical: spacing.s,
  },
  regionChipActive: {
    borderColor: palette.ember,
    backgroundColor: palette.ink,
  },
  regionChipText: { ...type.micro, fontSize: 10, color: palette.charcoal },
  regionChipTextActive: { color: palette.paper },
  regionBadge: {
    position: 'absolute',
    top: 8,
    left: 8,
    backgroundColor: palette.ink,
    borderWidth: 1,
    borderColor: palette.ember,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  regionBadgeText: { ...type.micro, fontSize: 10, color: palette.paper },
  drone: {
    position: 'absolute',
    width: 22,
    height: 22,
    marginLeft: -11,
    marginTop: -11,
    backgroundColor: palette.ink,
    borderWidth: 2,
    borderColor: palette.ember,
    alignItems: 'center',
    justifyContent: 'center',
  },
  droneText: { fontFamily: 'SpaceMono', fontSize: 11, fontWeight: '700', color: palette.paper },
  marker: {
    position: 'absolute',
    width: MARKER,
    height: MARKER,
    marginLeft: -MARKER / 2,
    marginTop: -MARKER / 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dot: { width: 16, height: 16, borderRadius: 8 },
  dotSelected: { borderWidth: 2, borderColor: palette.ink, width: 20, height: 20, borderRadius: 10 },
  gridFoot: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    paddingVertical: 5,
    paddingHorizontal: 8,
    backgroundColor: 'rgba(22,19,14,0.84)',
  },
  gridFootText: { ...type.micro, fontSize: 10, color: palette.wellInk },
  legend: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.m, marginTop: spacing.m },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  legendDrone: {
    width: 14,
    height: 14,
    backgroundColor: palette.ink,
    borderWidth: 1.5,
    borderColor: palette.ember,
    alignItems: 'center',
    justifyContent: 'center',
  },
  legendDroneText: { fontFamily: 'SpaceMono', fontSize: 8, fontWeight: '700', color: palette.paper },
  legendDot: { width: 10, height: 10, borderRadius: 5 },
  legendLabel: { ...type.micro, fontSize: 10, color: palette.charcoal },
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
  detRowSelected: { borderColor: palette.ember, borderWidth: 1.5 },
  detMeta: { flex: 1, gap: 2 },
  detId: { ...type.section, color: palette.ink, fontSize: 14 },
  detSub: { ...type.micro, color: palette.muted, fontSize: 10 },
  link: { ...type.micro, color: palette.ember, marginTop: spacing.l },
  foot: { ...type.micro, color: palette.muted, marginTop: spacing.m },
});
