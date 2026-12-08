import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { palette, radius, spacing, type } from '../theme';

interface Props {
  /** Micro label strip, e.g. "SYSTEM". */
  label: string;
  children: ReactNode;
}

/** Square technical panel with a labelled header strip. Light or dark. */
export function DataPanel({ label, children }: Props) {
  return (
    <View style={styles.box}>
      <View style={styles.strip}>
        <Text style={styles.label}>{label}</Text>
      </View>
      <View style={styles.body}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    backgroundColor: palette.card,
    borderWidth: 1,
    borderColor: palette.line,
    borderRadius: radius.panel,
    marginTop: spacing.s,
  },
  strip: {
    borderBottomWidth: 1,
    borderBottomColor: palette.line,
    paddingVertical: spacing.s,
    paddingHorizontal: spacing.m,
  },
  label: { ...type.micro, color: palette.charcoal },
  body: { padding: spacing.m },
});
