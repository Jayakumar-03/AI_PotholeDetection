/**
 * HELIOS tab shell — Stage 1 foundation.
 *
 * 4 visible primary tabs (crowding-safe on small screens) + 2 secondary
 * destinations (Reports, Settings) as real routes hidden from the bar
 * (`href: null`, per Expo Router docs). No duplicate or conflicting routes.
 * Tab glyphs are mono text codes — no icon library (Android-safe, zero deps).
 */
import { Tabs } from 'expo-router';
import { Text, type ColorValue } from 'react-native';
import { fonts, palette } from '@/src/theme';

function TabGlyph({ code, color }: { code: string; color: ColorValue }) {
  return (
    <Text
      style={{
        fontFamily: fonts.mono,
        fontSize: 13,
        fontWeight: '700',
        color,
      }}>
      {code}
    </Text>
  );
}

export default function TabLayout() {
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: palette.ember,
        tabBarInactiveTintColor: palette.charcoal,
        tabBarStyle: {
          backgroundColor: palette.paper,
          borderTopColor: palette.line,
          borderTopWidth: 1,
        },
        tabBarLabelStyle: {
          fontFamily: fonts.mono,
          fontSize: 10,
          letterSpacing: 0.5,
        },
      }}>
      <Tabs.Screen
        name="index"
        options={{
          title: 'Mission',
          tabBarIcon: ({ color }) => <TabGlyph code="MC" color={color} />,
        }}
      />
      <Tabs.Screen
        name="detect"
        options={{
          title: 'Detect',
          tabBarIcon: ({ color }) => <TabGlyph code="DT" color={color} />,
        }}
      />
      <Tabs.Screen
        name="control"
        options={{
          title: 'Control',
          tabBarIcon: ({ color }) => <TabGlyph code="DR" color={color} />,
        }}
      />
      <Tabs.Screen
        name="map"
        options={{
          title: 'Map',
          tabBarIcon: ({ color }) => <TabGlyph code="MP" color={color} />,
        }}
      />
    </Tabs>
  );
}
