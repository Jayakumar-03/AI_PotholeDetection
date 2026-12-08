/**
 * 2. Live Detection — Real YOLO26n inference via FastAPI backend.
 *
 * Preserves the HELIOS viewfinder, Analysis DataPanel, and Recent Detections
 * layout while capturing/selecting road images via expo-image-picker and
 * rendering actual backend predictions.
 */
import * as ImagePicker from 'expo-image-picker';
import { Link } from 'expo-router';
import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type DimensionValue,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { DataPanel } from '@/src/components/DataPanel';
import { DemoBanner } from '@/src/components/DemoBanner';
import { HeliosHeader } from '@/src/components/HeliosHeader';
import { SectionHeading } from '@/src/components/SectionHeading';
import { StatusDot, type StatusTone } from '@/src/components/StatusDot';
import { TelemetryRow } from '@/src/components/TelemetryRow';
import { useAppState } from '@/src/state/AppContext';
import { palette, shared, spacing, type } from '@/src/theme';
import type { DetectionBox, DetectionSeverity, ImageUploadInput } from '@/src/types';

const WELL_ASPECT = 16 / 10;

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

function clock(iso: string): string {
  return `${iso.slice(11, 19)} UTC`;
}

/** Viewfinder corner bracket. */
function Corner({ style }: { style: object }) {
  return <View style={[styles.corner, style]} />;
}

/** Real YOLO26n bounding box overlay positioned in image percentage coordinates. */
function DetectionBoxOverlay({ box }: { box: DetectionBox }) {
  const borderColor = box.severity === 'CRITICAL' ? palette.bad : palette.ember;
  return (
    <View
      style={[
        styles.box,
        {
          borderColor,
          left: `${box.pct.left}%` as DimensionValue,
          top: `${box.pct.top}%` as DimensionValue,
          width: `${box.pct.width}%` as DimensionValue,
          height: `${box.pct.height}%` as DimensionValue,
        },
      ]}
    />
  );
}

export default function DetectScreen() {
  const app = useAppState();
  const { backendUrl, refreshDetections } = app;
  const [localError, setLocalError] = useState<string | null>(null);
  const [selectedAsset, setSelectedAsset] = useState<ImageUploadInput | null>(null);

  useEffect(() => {
    if (backendUrl) {
      refreshDetections();
    }
  }, [backendUrl, refreshDetections]);

  function inferFileName(asset: ImagePicker.ImagePickerAsset): string {
    if (asset.fileName) return asset.fileName;
    const match = /\.([a-zA-Z0-9]+)(?:\?.*)?$/.exec(asset.uri);
    const ext = match?.[1]?.toLowerCase();
    if (ext) return `road_scan.${ext}`;
    return 'road_scan.jpg';
  }

  async function processPickerAsset(asset: ImagePicker.ImagePickerAsset) {
    const fileCandidate = (asset as ImagePicker.ImagePickerAsset & { file?: File }).file ?? null;
    const input: ImageUploadInput = {
      uri: asset.uri,
      fileName: inferFileName(asset),
      mimeType: asset.mimeType ?? 'image/jpeg',
      webFile: fileCandidate,
    };
    setSelectedAsset(input);
    setLocalError(null);
    app.clearScanError();

    try {
      await app.runDetection(input, 0.25);
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : 'Prediction failed.');
    }
  }

  async function onPickLibrary() {
    setLocalError(null);
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        quality: 1,
        exif: true,
      });
      if (result.canceled || !result.assets?.[0]) return;
      await processPickerAsset(result.assets[0]);
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : 'Failed to open image library.');
    }
  }

  async function onCaptureCamera() {
    setLocalError(null);
    try {
      const perm = await ImagePicker.requestCameraPermissionsAsync();
      if (!perm.granted) {
        setLocalError('CAMERA PERMISSION DENIED — GRANT ACCESS IN DEVICE SETTINGS');
        return;
      }
      const result = await ImagePicker.launchCameraAsync({
        mediaTypes: ['images'],
        quality: 1,
        exif: true,
      });
      if (result.canceled || !result.assets?.[0]) return;
      await processPickerAsset(result.assets[0]);
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : 'Camera capture is unavailable on this device.');
    }
  }

  async function onRescan() {
    if (!selectedAsset) return;
    setLocalError(null);
    try {
      await app.runDetection(selectedAsset, 0.25);
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : 'Prediction failed.');
    }
  }

  const pred = app.lastPrediction;
  const activeUri = selectedAsset?.uri ?? app.lastImageUri;
  const boxes = pred?.boxes ?? [];
  const topDet =
    pred && pred.detections.length > 0
      ? [...pred.detections].sort((a, b) => b.confidence - a.confidence)[0]
      : null;
  const ordered = [...app.detections].sort((a, b) => (a.timestamp < b.timestamp ? 1 : -1));
  const activeError = localError || app.backendError;

  const imgAspect =
    pred && pred.image_width > 0 && pred.image_height > 0
      ? pred.image_width / pred.image_height
      : WELL_ASPECT;

  const frameStyle =
    imgAspect >= WELL_ASPECT
      ? { width: '100%' as DimensionValue, aspectRatio: imgAspect }
      : { height: '100%' as DimensionValue, aspectRatio: imgAspect };

  const gpsText =
    pred?.gps?.latitude != null && pred?.gps?.longitude != null
      ? `${pred.gps.latitude.toFixed(5)}, ${pred.gps.longitude.toFixed(5)} (EXIF)`
      : 'NO EXIF GPS';

  return (
    <SafeAreaView style={shared.screen}>
      <ScrollView contentContainerStyle={shared.screenPad}>
        <HeliosHeader
          title="LIVE DETECTION"
          index="HL-02"
          meta={app.connectionStatus === 'connected-real' ? 'CV CHANNEL // YOLO26N LIVE' : 'CV CHANNEL // FASTAPI'}
        />
        <DemoBanner />

        <SectionHeading
          index="01"
          title="ROAD SCAN"
          meta={app.isAnalyzing ? 'INFERRING' : pred ? `${pred.detection_count} HITS` : 'READY'}
        />
        <View style={styles.well} accessibilityLabel="Pothole detection image preview">
          {activeUri ? (
            <View style={[styles.imageFrame, frameStyle]}>
              <Image source={{ uri: activeUri }} style={styles.image} resizeMode="stretch" />
              {boxes.map((b) => (
                <DetectionBoxOverlay key={b.detection_id} box={b} />
              ))}
            </View>
          ) : (
            <>
              <View style={styles.crossH} />
              <View style={styles.crossV} />
              <Corner style={styles.cTL} />
              <Corner style={styles.cTR} />
              <Corner style={styles.cBL} />
              <Corner style={styles.cBR} />
              <View style={styles.idleWrap}>
                <Text style={styles.idleMain}>
                  {app.backendUrl
                    ? 'SELECT OR CAPTURE A ROAD IMAGE TO SCAN'
                    : 'SET FASTAPI BACKEND URL IN SETTINGS'}
                </Text>
              </View>
            </>
          )}

          {app.isAnalyzing ? (
            <View style={styles.loadingOverlay}>
              <ActivityIndicator size="small" color={palette.sun} />
              <Text style={styles.loadingText}>RUNNING YOLO26N INFERENCE…</Text>
            </View>
          ) : null}

          <View style={styles.strip}>
            <Text style={[styles.stripSim, pred ? styles.stripLive : null]}>
              {app.isAnalyzing
                ? 'SCANNING…'
                : pred
                  ? 'YOLO26N LIVE'
                  : app.backendUrl
                    ? 'BACKEND READY'
                    : 'URL NOT SET'}
            </Text>
            <Text style={styles.stripMeta}>
              {pred ? `${pred.detection_count} DETECTED · ${pred.inference_ms.toFixed(0)} MS` : '16:10 FRAME'}
            </Text>
          </View>
        </View>

        <View style={styles.actionRow}>
          <Pressable
            onPress={onPickLibrary}
            disabled={app.isAnalyzing}
            style={[styles.primaryBtn, app.isAnalyzing && styles.btnDisabled]}
            accessibilityRole="button"
            accessibilityLabel="Select road image from library">
            <Text style={styles.primaryBtnText}>SELECT IMAGE</Text>
          </Pressable>
          <Pressable
            onPress={onCaptureCamera}
            disabled={app.isAnalyzing}
            style={[styles.secondaryBtn, app.isAnalyzing && styles.btnDisabled]}
            accessibilityRole="button"
            accessibilityLabel="Capture road photo with camera">
            <Text style={styles.secondaryBtnText}>CAPTURE PHOTO</Text>
          </Pressable>
        </View>

        {selectedAsset && !app.isAnalyzing ? (
          <Pressable
            onPress={onRescan}
            style={styles.rescanBtn}
            accessibilityRole="button"
            accessibilityLabel="Re-run YOLO26n scan on selected image">
            <Text style={styles.rescanBtnText}>RE-RUN SCAN</Text>
          </Pressable>
        ) : null}

        {!app.backendUrl ? (
          <Link href="/settings" asChild>
            <Pressable style={styles.settingsBanner} accessibilityRole="button">
              <Text style={styles.settingsBannerText}>CONFIGURE FASTAPI BACKEND URL IN SETTINGS →</Text>
            </Pressable>
          </Link>
        ) : null}

        <SectionHeading
          index="02"
          title="ANALYSIS"
          meta={app.isAnalyzing ? 'PROCESSING' : pred ? 'YOLO26N' : activeError ? 'ERROR' : 'IDLE'}
        />
        <DataPanel label="CURRENT FRAME (REAL MODEL)">
          {app.isAnalyzing ? (
            <StatusDot tone="warn" label="UPLOADING & RUNNING YOLO26N…" />
          ) : activeError ? (
            <>
              <StatusDot tone="bad" label="INFERENCE FAILED" />
              <View style={styles.gap} />
              <Text style={styles.errMsg}>{activeError}</Text>
            </>
          ) : pred && topDet ? (
            <>
              <StatusDot tone={sevTone(topDet.severity)} label={`${topDet.severity} — ${topDet.id}`} />
              <View style={styles.gap} />
              <TelemetryRow label="TOP CONFIDENCE" value={`${(topDet.confidence * 100).toFixed(1)} %`} />
              <View style={styles.barTrack}>
                <View style={[styles.barFill, { width: `${Math.round(topDet.confidence * 100)}%` }]} />
              </View>
              <TelemetryRow label="POTHOLES FOUND" value={String(pred.detection_count)} />
              <TelemetryRow label="INFERENCE TIME" value={`${pred.inference_ms.toFixed(0)} MS`} />
              <TelemetryRow label="MODEL" value="YOLO26N (best.pt)" />
              <TelemetryRow label="GPS" value={gpsText} />
            </>
          ) : pred ? (
            <>
              <StatusDot tone="ok" label="ROAD CLEAR — 0 POTHOLES DETECTED" />
              <View style={styles.gap} />
              <TelemetryRow label="POTHOLES FOUND" value="0" />
              <TelemetryRow label="INFERENCE TIME" value={`${pred.inference_ms.toFixed(0)} MS`} />
              <TelemetryRow label="MODEL" value="YOLO26N (best.pt)" />
              <TelemetryRow label="GPS" value={gpsText} />
            </>
          ) : (
            <StatusDot tone="idle" label="WAITING FOR IMAGE SCAN" />
          )}
        </DataPanel>

        <SectionHeading index="03" title="RECENT DETECTIONS" meta={`${ordered.length} LOGGED`} />
        {ordered.length > 0 ? (
          ordered.map((d) => (
            <View key={d.id} style={styles.detRow}>
              <StatusDot tone={sevTone(d.severity)} label={d.severity} />
              <View style={styles.detMeta}>
                <Text style={styles.detId}>{d.id}</Text>
                <Text style={styles.detSub}>
                  {clock(d.timestamp)} · {(d.confidence * 100).toFixed(1)}% · {d.missionId}
                </Text>
              </View>
            </View>
          ))
        ) : (
          <DataPanel label="DETECTIONS">
            <StatusDot tone="idle" label="NO REAL DETECTIONS LOGGED YET" />
          </DataPanel>
        )}

        <Link href="/" asChild>
          <Pressable style={styles.back} accessibilityRole="button" accessibilityLabel="Back to mission control">
            <Text style={styles.backArrow}>←</Text>
            <Text style={styles.backLabel}>MISSION CONTROL</Text>
          </Pressable>
        </Link>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  gap: { height: spacing.s },
  well: {
    backgroundColor: palette.well,
    borderRadius: 2,
    borderWidth: 1,
    borderColor: palette.ink,
    aspectRatio: 16 / 10,
    marginTop: spacing.s,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  imageFrame: {
    position: 'relative',
  },
  image: {
    width: '100%',
    height: '100%',
  },
  crossH: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: '50%',
    height: 1,
    backgroundColor: palette.wellInk,
    opacity: 0.18,
  },
  crossV: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: '50%',
    width: 1,
    backgroundColor: palette.wellInk,
    opacity: 0.18,
  },
  corner: { position: 'absolute', width: 22, height: 22, borderColor: palette.sun },
  cTL: { top: 10, left: 10, borderTopWidth: 2, borderLeftWidth: 2 },
  cTR: { top: 10, right: 10, borderTopWidth: 2, borderRightWidth: 2 },
  cBL: { bottom: 34, left: 10, borderBottomWidth: 2, borderLeftWidth: 2 },
  cBR: { bottom: 34, right: 10, borderBottomWidth: 2, borderRightWidth: 2 },
  box: { position: 'absolute', borderWidth: 2, borderColor: palette.ember },
  idleWrap: { position: 'absolute', left: 16, right: 16, alignItems: 'center' },
  idleMain: { ...type.micro, fontSize: 10, color: palette.muted, textAlign: 'center' },
  loadingOverlay: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: 'rgba(18,17,20,0.72)',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.s,
  },
  loadingText: { ...type.micro, fontSize: 10, color: palette.sun },
  strip: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 6,
    paddingHorizontal: 10,
    backgroundColor: 'rgba(0,0,0,0.6)',
  },
  stripSim: { ...type.micro, fontSize: 10, color: palette.pink },
  stripLive: { color: palette.sun },
  stripMeta: { ...type.micro, fontSize: 10, color: palette.wellInk },
  actionRow: {
    flexDirection: 'row',
    gap: spacing.s,
    marginTop: spacing.s,
  },
  primaryBtn: {
    flex: 1,
    backgroundColor: palette.ember,
    borderRadius: 4,
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.s,
  },
  primaryBtnText: { ...type.section, color: palette.paper, fontSize: 13 },
  secondaryBtn: {
    flex: 1,
    backgroundColor: palette.card,
    borderWidth: 1.5,
    borderColor: palette.ink,
    borderRadius: 4,
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.s,
  },
  secondaryBtnText: { ...type.section, color: palette.ink, fontSize: 13 },
  rescanBtn: {
    marginTop: spacing.s,
    borderWidth: 1,
    borderColor: palette.charcoal,
    borderRadius: 4,
    minHeight: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rescanBtnText: { ...type.micro, color: palette.ink, fontSize: 11 },
  btnDisabled: { opacity: 0.55 },
  settingsBanner: {
    marginTop: spacing.s,
    paddingVertical: spacing.s,
    paddingHorizontal: spacing.m,
    backgroundColor: palette.paperDeep,
    borderWidth: 1,
    borderColor: palette.ember,
    borderRadius: 4,
  },
  settingsBannerText: { ...type.micro, fontSize: 10, color: palette.ember },
  errMsg: { ...type.micro, fontSize: 11, color: palette.bad, lineHeight: 16 },
  barTrack: {
    height: 8,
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
  back: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.s,
    borderWidth: 1.5,
    borderColor: palette.ink,
    borderRadius: 4,
    minHeight: 52,
    marginTop: spacing.l,
  },
  backArrow: { ...type.monoValue, color: palette.ink },
  backLabel: { ...type.section, color: palette.ink },
});
