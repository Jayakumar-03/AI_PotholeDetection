/**
 * HELIOS design tokens — Stage 1 foundation.
 *
 * Visual identity (from HELIOS reference):
 * warm ivory surfaces, ember-orange / sun-yellow accents, selective hot-pink,
 * black + charcoal type, hairline dividers, mono technical labels.
 *
 * Deliberately NOT included: gradients (no gradient library installed —
 * use ember/sun as solid accents until one is justified), shadows,
 * glassmorphism, rounded-card excess.
 */
import { StyleSheet } from 'react-native';

export const palette = {
  paper: '#F3EDDF',
  card: '#FAF6EB',
  paperDeep: '#E7DCC2',
  ink: '#16130E',
  charcoal: '#57503F',
  muted: '#8C8471',
  line: '#D6C9AC',
  ember: '#EA580C',
  sun: '#E79B0C',
  pink: '#FF2E88',
  well: '#121114',
  wellInk: '#F3EDDF',
  ok: '#15803D',
  warn: '#B45309',
  bad: '#C22626',
} as const;

export type PaletteKey = keyof typeof palette;

/**
 * Gradient endpoints for future use. expo-linear-gradient is NOT installed
 * (Stage 1 minimal-deps rule); render ember/sun as solid blocks for now.
 */
export const gradientPair = { from: palette.ember, to: palette.sun } as const;

export const spacing = { xs: 4, s: 8, m: 16, l: 24, xl: 32 } as const;

export const radius = { sharp: 2, panel: 4 } as const;

export const fonts = { mono: 'SpaceMono' } as const;

export const type = {
  masthead: { fontSize: 32, fontWeight: '900' as const, letterSpacing: -0.5 },
  title: { fontSize: 20, fontWeight: '800' as const },
  section: { fontSize: 15, fontWeight: '800' as const, letterSpacing: 0.5 },
  body: { fontSize: 14, fontWeight: '400' as const },
  micro: {
    fontFamily: fonts.mono,
    fontSize: 11,
    fontWeight: '400' as const,
    letterSpacing: 1,
  },
  monoValue: { fontFamily: fonts.mono, fontSize: 13, fontWeight: '700' as const },
} as const;

export const shared = StyleSheet.create({
  screen: { flex: 1, backgroundColor: palette.paper },
  screenPad: { padding: spacing.m, paddingBottom: spacing.xl },
  hairline: { height: StyleSheet.hairlineWidth, backgroundColor: palette.line },
  well: {
    backgroundColor: palette.well,
    borderRadius: radius.sharp,
    padding: spacing.m,
  },
});
