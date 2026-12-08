/**
 * 6. Settings — Backend URL capture + real detection connection check.
 *
 * Drone control remains locked in demo mode. Saving a FastAPI URL validates
 * and tests `/health` + `/api/v1/model/status` against the YOLO26n backend.
 */
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { DataPanel } from '@/src/components/DataPanel';
import { DemoBanner } from '@/src/components/DemoBanner';
import { SectionHeading } from '@/src/components/SectionHeading';
import { StatusDot, type StatusTone } from '@/src/components/StatusDot';
import { TelemetryRow } from '@/src/components/TelemetryRow';
import { detectionService } from '@/src/services/DetectionService';
import { droneService } from '@/src/services/DroneService';
import { useAppState } from '@/src/state/AppContext';
import { palette, shared, spacing, type } from '@/src/theme';

const URL_RE = /^https?:\/\/[^/\s]+(:\d+)?(\/\S*)?$/i;

function normalize(raw: string): string {
  return raw.trim().replace(/\/+$/, '');
}

function connectionLabel(status: string, modelLoaded: boolean): { tone: StatusTone; text: string } {
  switch (status) {
    case 'connected-real':
      return { tone: 'ok', text: modelLoaded ? 'CONNECTED (YOLO26N)' : 'CONNECTED' };
    case 'connecting':
      return { tone: 'warn', text: 'CONNECTING…' };
    case 'link-lost':
      return { tone: 'bad', text: 'UNREACHABLE / ERROR' };
    default:
      return { tone: 'idle', text: 'NOT CONFIGURED' };
  }
}

export default function SettingsScreen() {
  const app = useAppState();
  const [draft, setDraft] = useState(app.backendUrl);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const [testing, setTesting] = useState(false);

  async function onSaveAndTest() {
    const url = normalize(draft);
    if (!URL_RE.test(url)) {
      setFeedback({ ok: false, text: 'INVALID — USE HTTP:// OR HTTPS:// + HOST, E.G. HTTP://192.168.0.10:8000' });
      return;
    }
    app.setBackendUrl(url);
    setDraft(url);
    setTesting(true);
    setFeedback({ ok: true, text: 'TESTING CONNECTION TO FASTAPI BACKEND…' });
    const res = await app.testBackendConnection(url);
    setTesting(false);
    if (res.ok) {
      setFeedback({ ok: true, text: 'CONNECTED — YOLO26N MODEL LOADED AND READY FOR INFERENCE' });
    } else {
      setFeedback({
        ok: false,
        text: res.error || 'SAVED URL, BUT BACKEND /HEALTH CHECK FAILED',
      });
    }
  }

  async function onRetest() {
    if (!app.backendUrl) return;
    setTesting(true);
    const res = await app.testBackendConnection(app.backendUrl);
    setTesting(false);
    setFeedback(
      res.ok
        ? { ok: true, text: 'BACKEND HEALTHY — YOLO26N READY' }
        : { ok: false, text: res.error || 'BACKEND UNREACHABLE' },
    );
  }

  const conn = connectionLabel(app.connectionStatus, Boolean(app.modelStatus?.loaded));

  return (
    <SafeAreaView style={shared.screen}>
      <KeyboardAvoidingView
        style={styles.kav}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={shared.screenPad} keyboardShouldPersistTaps="handled">
          <DemoBanner />

          <SectionHeading index="01" title="BACKEND URL" meta="FASTAPI" />
          <DataPanel label="FASTAPI BASE URL">
            <Text style={styles.hint}>ENTER YOUR FASTAPI SERVER URL (LAN IP FOR PHONE, 10.0.2.2 FOR ANDROID EMULATOR)</Text>
            <TextInput
              value={draft}
              onChangeText={(v) => {
                setDraft(v);
                setFeedback(null);
              }}
              placeholder="http://192.168.0.10:8000"
              placeholderTextColor={palette.muted}
              autoCapitalize="none"
              autoCorrect={false}
              keyboardType="url"
              style={styles.input}
              accessibilityLabel="Backend base URL"
            />
            <Pressable
              onPress={onSaveAndTest}
              disabled={testing}
              style={[styles.save, testing && styles.btnDisabled]}
              accessibilityRole="button"
              accessibilityLabel="Save and test backend URL">
              <Text style={styles.saveLabel}>{testing ? 'CONNECTING…' : 'SAVE & CONNECT'}</Text>
            </Pressable>
            {app.backendUrl ? (
              <Pressable
                onPress={onRetest}
                disabled={testing}
                style={[styles.retest, testing && styles.btnDisabled]}
                accessibilityRole="button"
                accessibilityLabel="Test backend connection">
                <Text style={styles.retestLabel}>TEST CONNECTION</Text>
              </Pressable>
            ) : null}
            {feedback ? (
              <Text style={[styles.feedback, { color: feedback.ok ? palette.ok : palette.bad }]}>{feedback.text}</Text>
            ) : null}
            <View style={styles.gap} />
            <TelemetryRow label="SAVED VALUE" value={app.backendUrl || '(NOT SET)'} />
          </DataPanel>
          <Text style={styles.note}>SETTINGS RESET WHEN THE APP RESTARTS — STORED IN MEMORY ONLY</Text>

          <SectionHeading index="02" title="INTEGRATION STATUS" meta={app.connectionStatus === 'connected-real' ? 'LIVE' : 'STANDBY'} />
          <DataPanel label="SERVICE BOUNDARIES">
            <StatusDot tone={conn.tone} label={conn.text} />
            <View style={styles.gap} />
            <TelemetryRow label="DRONE SERVICE" value={droneService.kind.toUpperCase()} />
            <TelemetryRow label="DETECTION SERVICE" value={detectionService.kind.toUpperCase()} />
            <TelemetryRow label="BACKEND" value={conn.text} />
            <TelemetryRow
              label="MODEL WEIGHTS"
              value={app.modelStatus?.loaded ? `${app.modelStatus.weights_file} (${app.modelStatus.device})` : '—'}
            />
            {app.backendError ? <Text style={styles.errText}>{app.backendError}</Text> : null}
          </DataPanel>

          <SectionHeading index="03" title="DRONE DEMO MODE" meta="LOCKED" />
          <DataPanel label="FLIGHT CONTROL GUARD">
            <StatusDot tone="idle" label="DRONE COMMANDS — LOCKED IN DEMO MODE" />
            <View style={styles.gap} />
            <Text style={styles.body}>
              AI POTHOLE DETECTION USES THE FASTAPI YOLO26N BACKEND ONCE CONFIGURED ABOVE.
              DRONE TELEMETRY AND FLIGHT COMMANDS REMAIN SIMULATED UNTIL HARDWARE INTEGRATION.
            </Text>
          </DataPanel>

          <SectionHeading index="04" title="PREFERENCES" meta="FIXED" />
          <DataPanel label="APP PREFERENCES">
            <TelemetryRow label="UNITS" value="METRIC (FIXED)" />
            <TelemetryRow label="THEME" value="HELIOS IVORY (FIXED)" />
          </DataPanel>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  kav: { flex: 1 },
  gap: { height: spacing.s },
  hint: { ...type.micro, color: palette.muted, fontSize: 10, marginBottom: spacing.s },
  input: {
    ...type.monoValue,
    color: palette.ink,
    backgroundColor: palette.paper,
    borderWidth: 1,
    borderColor: palette.charcoal,
    borderRadius: 4,
    minHeight: 52,
    paddingHorizontal: spacing.m,
    paddingVertical: spacing.s,
  },
  save: {
    backgroundColor: palette.ember,
    borderRadius: 4,
    minHeight: 52,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: spacing.m,
  },
  saveLabel: { ...type.section, color: palette.paper },
  retest: {
    borderWidth: 1.5,
    borderColor: palette.ink,
    borderRadius: 4,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: spacing.s,
  },
  retestLabel: { ...type.section, color: palette.ink, fontSize: 13 },
  btnDisabled: { opacity: 0.6 },
  feedback: { ...type.micro, fontSize: 10, marginTop: spacing.s, lineHeight: 15 },
  errText: { ...type.micro, fontSize: 10, color: palette.bad, marginTop: spacing.s, lineHeight: 15 },
  body: { ...type.micro, color: palette.charcoal, lineHeight: 16 },
  note: { ...type.micro, color: palette.warn, marginTop: spacing.m, lineHeight: 15 },
});
