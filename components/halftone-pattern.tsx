import { createElement } from 'react';
import { Platform, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { Caldera } from '@/constants/theme';

interface CircleSpec {
  cx: number;
  cy: number;
  r: number;
}

const CHROMATIC_WIDTH = 1328;
const CHROMATIC_HEIGHT = 765;
const CHROMATIC_STEP = 26;

const CHROMATIC_CIRCLES: CircleSpec[] = (() => {
  const list: CircleSpec[] = [];
  for (let y = CHROMATIC_STEP / 2; y < CHROMATIC_HEIGHT; y += CHROMATIC_STEP) {
    for (let x = CHROMATIC_STEP / 2; x < CHROMATIC_WIDTH; x += CHROMATIC_STEP) {
      const waveA = Math.sin(x * 0.0062 + y * 0.0042);
      const waveB = Math.cos(x * 0.0038 - y * 0.0072);
      const waveC = Math.sin((x + y) * 0.0032);
      const normalized = (waveA + waveB * 0.8 + waveC * 0.5 + 2.3) / 4.6;
      const clamped = Math.max(0, Math.min(1, normalized));
      const r = +(1.2 + Math.pow(clamped, 1.35) * 10.8).toFixed(2);
      list.push({ cx: x, cy: y, r });
    }
  }
  return list;
})();

const GRAY_WIDTH = 1440;
const GRAY_HEIGHT = 780;
const GRAY_STEP = 30;

const GRAY_CIRCLES: CircleSpec[] = (() => {
  const list: CircleSpec[] = [];
  for (let y = GRAY_STEP / 2; y < GRAY_HEIGHT; y += GRAY_STEP) {
    for (let x = GRAY_STEP / 2; x < GRAY_WIDTH; x += GRAY_STEP) {
      const dx = (x - GRAY_WIDTH * 0.5) / (GRAY_WIDTH * 0.55);
      const dy = (y - GRAY_HEIGHT * 0.5) / (GRAY_HEIGHT * 0.6);
      const radial = Math.max(0, 1 - Math.sqrt(dx * dx + dy * dy));
      const wave = (Math.sin(x * 0.0055 + y * 0.0045) + 1) * 0.5;
      const factor = radial * 0.72 + wave * 0.28;
      const r = +(2.6 + factor * 8.8).toFixed(2);
      list.push({ cx: x, cy: y, r });
    }
  }
  return list;
})();

const NATIVE_DOT_ROWS = Array.from({ length: 10 }, (_, r) => r);
const NATIVE_DOT_COLS = Array.from({ length: 16 }, (_, c) => c);

export function ChromaticHalftone({
  bgColor = Caldera.colors.violet,
  dotColor = Caldera.colors.orange,
  dotOpacity = 1,
  style,
}: {
  bgColor?: string;
  dotColor?: string;
  dotOpacity?: number;
  style?: StyleProp<ViewStyle>;
}) {
  if (Platform.OS === 'web') {
    return (
      <View pointerEvents="none" style={[StyleSheet.absoluteFillObject, { backgroundColor: bgColor }, style]}>
        {createElement(
          'svg',
          {
            viewBox: `0 0 ${CHROMATIC_WIDTH} ${CHROMATIC_HEIGHT}`,
            preserveAspectRatio: 'xMidYMid slice',
            style: {
              position: 'absolute',
              inset: 0,
              width: '100%',
              height: '100%',
              display: 'block',
            },
          },
          createElement('rect', {
            width: CHROMATIC_WIDTH,
            height: CHROMATIC_HEIGHT,
            fill: bgColor,
            style: { transition: 'fill 300ms ease' },
          }),
          createElement(
            'g',
            {
              fill: dotColor,
              fillOpacity: dotOpacity,
              style: { transition: 'fill 300ms ease, fill-opacity 300ms ease' },
            },
            ...CHROMATIC_CIRCLES.map((c, idx) =>
              createElement('circle', { key: idx, cx: c.cx, cy: c.cy, r: c.r })
            )
          )
        )}
      </View>
    );
  }

  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFillObject, styles.nativeGrid, { backgroundColor: bgColor }, style]}>
      {NATIVE_DOT_ROWS.map((row) => (
        <View key={row} style={styles.nativeRow}>
          {NATIVE_DOT_COLS.map((col) => {
            const wave = (Math.sin(col * 0.65 + row * 0.5) + Math.cos(col * 0.35 - row * 0.8) + 2) / 4;
            const size = 6 + wave * 12;
            return (
              <View
                key={col}
                style={{
                  width: size,
                  height: size,
                  borderRadius: size / 2,
                  backgroundColor: dotColor,
                  opacity: dotOpacity,
                }}
              />
            );
          })}
        </View>
      ))}
    </View>
  );
}

export function GrayHalftoneAtmosphere({
  dotColor = 'rgba(7, 6, 7, 0.065)',
  style,
}: {
  dotColor?: string;
  style?: StyleProp<ViewStyle>;
}) {
  if (Platform.OS === 'web') {
    return (
      <View pointerEvents="none" style={[StyleSheet.absoluteFillObject, style]}>
        {createElement(
          'svg',
          {
            viewBox: `0 0 ${GRAY_WIDTH} ${GRAY_HEIGHT}`,
            preserveAspectRatio: 'xMidYMid slice',
            style: {
              position: 'absolute',
              inset: 0,
              width: '100%',
              height: '100%',
              display: 'block',
            },
          },
          createElement(
            'g',
            { fill: dotColor },
            ...GRAY_CIRCLES.map((c, idx) =>
              createElement('circle', { key: idx, cx: c.cx, cy: c.cy, r: c.r })
            )
          )
        )}
      </View>
    );
  }

  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFillObject, styles.nativeGrid, style]}>
      {NATIVE_DOT_ROWS.map((row) => (
        <View key={row} style={styles.nativeRow}>
          {NATIVE_DOT_COLS.map((col) => {
            const wave = (Math.sin(col * 0.55 + row * 0.45) + 1) * 0.5;
            const size = 6 + wave * 10;
            return (
              <View
                key={col}
                style={{
                  width: size,
                  height: size,
                  borderRadius: size / 2,
                  backgroundColor: dotColor,
                }}
              />
            );
          })}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  nativeGrid: {
    justifyContent: 'space-around',
    padding: 8,
    overflow: 'hidden',
  },
  nativeRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'center',
  },
});
