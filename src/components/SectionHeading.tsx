import { StyleSheet, Text, View } from 'react-native';
import { palette, spacing, type } from '../theme';

interface Props {
  /** Section number, e.g. "01". */
  index: string;
  title: string;
  /** Right-aligned technical meta, e.g. "MOCK" / "LOCKED". */
  meta?: string;
}

export function SectionHeading({ index, title, meta }: Props) {
  return (
    <View style={styles.wrap}>
      <Text style={styles.index}>{index}</Text>
      <Text style={styles.title}>{title}</Text>
      <View style={styles.rule} />
      {meta ? <Text style={styles.meta}>{meta}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.s,
    marginTop: spacing.l,
    marginBottom: spacing.s,
  },
  index: { ...type.micro, color: palette.ember },
  title: { ...type.section, color: palette.ink, flexShrink: 1 },
  rule: { flex: 1, height: 1, backgroundColor: palette.line },
  meta: { ...type.micro, color: palette.muted },
});
