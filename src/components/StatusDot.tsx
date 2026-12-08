import { StyleSheet, Text, View } from 'react-native';
import { palette, type } from '../theme';

export type StatusTone = 'ok' | 'warn' | 'bad' | 'idle';

const dots: Record<StatusTone, string> = {
  ok: palette.ok,
  warn: palette.warn,
  bad: palette.bad,
  idle: palette.muted,
};

interface Props {
  tone: StatusTone;
  label: string;
}

export function StatusDot({ tone, label }: Props) {
  return (
    <View style={styles.wrap}>
      <View style={[styles.dot, { backgroundColor: dots[tone] }]} />
      <Text style={styles.label}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  dot: { width: 9, height: 9, borderRadius: 5 },
  label: { ...type.micro, color: palette.ink },
});
