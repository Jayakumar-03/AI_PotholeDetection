import { StyleSheet, Text, View } from 'react-native';
import { palette, spacing, type } from '../theme';

interface Props {
  label: string;
  value: string;
}

/** Mono label/value row with a hairline divider. */
export function TelemetryRow({ label, value }: Props) {
  return (
    <View style={styles.wrap}>
      <Text style={styles.label}>{label}</Text>
      <Text style={styles.value} numberOfLines={1}>
        {value}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline',
    gap: spacing.m,
    paddingVertical: spacing.s,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: palette.line,
  },
  label: { ...type.micro, color: palette.charcoal, flexShrink: 0 },
  value: { ...type.monoValue, color: palette.ink, textAlign: 'right', flex: 1 },
});
