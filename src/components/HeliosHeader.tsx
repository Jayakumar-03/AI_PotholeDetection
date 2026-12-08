import { StyleSheet, Text, View } from 'react-native';
import { palette, spacing, type } from '../theme';

interface Props {
  /** Screen title, e.g. "MISSION CONTROL". */
  title: string;
  /** Engineering index tag, e.g. "HL-01". */
  index: string;
  /** Right-aligned meta line, e.g. "FIELD UNIT 01". */
  meta?: string;
}

/** HELIOS masthead: brand strip + bold editorial title. Replaces default nav headers on tabs. */
export function HeliosHeader({ title, index, meta }: Props) {
  return (
    <View style={styles.wrap}>
      <View style={styles.brandRow}>
        <View style={styles.tick} />
        <Text style={styles.brand}>HELIOS // ROAD INTELLIGENCE</Text>
        <Text style={styles.index}>{index}</Text>
      </View>
      <Text style={styles.title}>{title}</Text>
      {meta ? <Text style={styles.meta}>{meta}</Text> : null}
      <View style={styles.rule} />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { paddingTop: spacing.s },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.s },
  tick: { width: 22, height: 8, backgroundColor: palette.ember },
  brand: { ...type.micro, color: palette.charcoal, flex: 1 },
  index: { ...type.micro, color: palette.ember },
  title: { ...type.masthead, color: palette.ink, marginTop: spacing.s },
  meta: { ...type.micro, color: palette.muted, marginTop: spacing.xs },
  rule: { height: 2, backgroundColor: palette.ink, marginTop: spacing.s },
});
