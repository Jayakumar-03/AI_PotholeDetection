import { StyleSheet, Text, View } from 'react-native';
import { useAppState } from '../state/AppContext';
import { palette, spacing, type } from '../theme';

/** Persistent status banner rendered at the top of every screen. */
export function DemoBanner() {
  const { connectionStatus } = useAppState();
  const aiLive = connectionStatus === 'connected-real';

  return (
    <View style={styles.wrap} accessibilityRole="alert">
      <View style={[styles.bar, aiLive && styles.barLive]} />
      <View style={styles.body}>
        <Text style={styles.line1}>
          {aiLive ? 'AI DETECTION LIVE · YOLO26N' : 'DEMO MODE · DRONE SIMULATED'}
        </Text>
        <Text style={[styles.line2, aiLive && styles.line2Live]}>NO REAL FLIGHT COMMANDS</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    flexDirection: 'row',
    backgroundColor: palette.ink,
    borderRadius: 2,
    marginTop: spacing.m,
    overflow: 'hidden',
  },
  bar: { width: 6, backgroundColor: palette.pink },
  barLive: { backgroundColor: palette.ok },
  body: { paddingVertical: spacing.s, paddingHorizontal: spacing.m },
  line1: { ...type.micro, color: palette.wellInk },
  line2: { ...type.micro, color: palette.pink, marginTop: 2 },
  line2Live: { color: palette.sun },
});
