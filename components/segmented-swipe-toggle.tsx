import * as Haptics from 'expo-haptics';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  type GestureResponderEvent,
  type LayoutChangeEvent,
  PanResponder,
  type PanResponderGestureState,
  Platform,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';

import { useAppTheme } from '@/context/ThemeContext';

export type SegmentedSwipeSide = 'left' | 'right';

export interface SegmentedSwipeToggleProps {
  leftLabel: string;
  rightLabel: string;
  leftTestID?: string;
  rightTestID?: string;
  value: SegmentedSwipeSide;
  onChange: (next: SegmentedSwipeSide) => void;
}

const TRACK_BORDER_WIDTH = 1;
const TRACK_PADDING = 4;
const TRACK_HORIZONTAL_INSET = (TRACK_BORDER_WIDTH + TRACK_PADDING) * 2;
const SWIPE_ACTIVATION_DX = 6;
const SWIPE_DISTANCE_RATIO = 0.35;
const SWIPE_VELOCITY_THRESHOLD = 0.3;

const triggerLightHaptic = () => {
  if (Platform.OS !== 'web') {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  }
};

/**
 * Full-width segmented pill toggle with a sliding thumb that responds to both
 * taps and horizontal swipe gestures.
 */
export function SegmentedSwipeToggle({
  leftLabel,
  rightLabel,
  leftTestID,
  rightTestID,
  value,
  onChange,
}: SegmentedSwipeToggleProps) {
  const { colors, radius, fonts } = useAppTheme();
  const [trackWidth, setTrackWidth] = useState(0);
  const [translateX] = useState(() => new Animated.Value(0));

  const segmentWidth = trackWidth > TRACK_HORIZONTAL_INSET
    ? (trackWidth - TRACK_HORIZONTAL_INSET) / 2
    : 0;
  const hasMeasured = segmentWidth > 0;
  const thumbRadius = Math.max(radius.pill - 2, 4);

  const valueRef = useRef(value);
  const segmentWidthRef = useRef(segmentWidth);
  const onChangeRef = useRef(onChange);
  const isDraggingRef = useRef(false);
  const prevValueRef = useRef(value);
  const prevSegmentWidthRef = useRef(segmentWidth);

  useEffect(() => {
    valueRef.current = value;
  }, [value]);

  useEffect(() => {
    segmentWidthRef.current = segmentWidth;
  }, [segmentWidth]);

  useEffect(() => {
    onChangeRef.current = onChange;
  }, [onChange]);

  useEffect(() => {
    const prevValue = prevValueRef.current;
    const prevWidth = prevSegmentWidthRef.current;
    prevValueRef.current = value;
    prevSegmentWidthRef.current = segmentWidth;

    if (segmentWidth <= 0 || isDraggingRef.current) return;

    const targetX = value === 'right' ? segmentWidth : 0;

    if (prevWidth <= 0 || prevWidth !== segmentWidth) {
      translateX.setValue(targetX);
      return;
    }

    if (prevValue !== value) {
      Animated.spring(translateX, {
        toValue: targetX,
        useNativeDriver: true,
        tension: 120,
        friction: 16,
      }).start();
    }
  }, [value, segmentWidth, translateX]);

  const handleLayout = (event: LayoutChangeEvent) => {
    const nextWidth = event.nativeEvent.layout.width;
    const nextSegmentWidth =
      nextWidth > TRACK_HORIZONTAL_INSET ? (nextWidth - TRACK_HORIZONTAL_INSET) / 2 : 0;

    // Position thumb before it mounts so initial render on 'right' does not flash at 0.
    if (nextSegmentWidth > 0 && segmentWidthRef.current <= 0) {
      translateX.setValue(valueRef.current === 'right' ? nextSegmentWidth : 0);
    }

    segmentWidthRef.current = nextSegmentWidth;
    setTrackWidth(nextWidth);
  };

  const handleSelect = (next: SegmentedSwipeSide) => {
    if (next === value) return;
    triggerLightHaptic();
    onChange(next);
  };

  const panResponder = useMemo(() => {
    const shouldClaimHorizontalSwipe = (
      _evt: GestureResponderEvent,
      gestureState: PanResponderGestureState
    ) =>
      segmentWidthRef.current > 0 &&
      Math.abs(gestureState.dx) > SWIPE_ACTIVATION_DX &&
      Math.abs(gestureState.dx) > Math.abs(gestureState.dy);

    const finishDrag = (gestureState: PanResponderGestureState) => {
      isDraggingRef.current = false;
      const sw = segmentWidthRef.current;
      if (sw <= 0) return;

      const current = valueRef.current;
      const { dx, vx } = gestureState;
      let next: SegmentedSwipeSide = current;

      if (current === 'left') {
        if (dx > sw * SWIPE_DISTANCE_RATIO || vx > SWIPE_VELOCITY_THRESHOLD) {
          next = 'right';
        }
      } else if (dx < -sw * SWIPE_DISTANCE_RATIO || vx < -SWIPE_VELOCITY_THRESHOLD) {
        next = 'left';
      }

      if (next !== current) {
        triggerLightHaptic();
        onChangeRef.current(next);
      }

      Animated.spring(translateX, {
        toValue: next === 'right' ? sw : 0,
        useNativeDriver: true,
        tension: 120,
        friction: 16,
      }).start();
    };

    return PanResponder.create({
      onStartShouldSetPanResponder: () => false,
      onMoveShouldSetPanResponder: shouldClaimHorizontalSwipe,
      onMoveShouldSetPanResponderCapture: shouldClaimHorizontalSwipe,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: () => {
        isDraggingRef.current = true;
        translateX.stopAnimation();
      },
      onPanResponderMove: (_evt, gestureState) => {
        const sw = segmentWidthRef.current;
        if (sw <= 0) return;
        const baseX = valueRef.current === 'right' ? sw : 0;
        const clamped = Math.max(0, Math.min(sw, baseX + gestureState.dx));
        translateX.setValue(clamped);
      },
      onPanResponderRelease: (_evt, gestureState) => finishDrag(gestureState),
      onPanResponderTerminate: (_evt, gestureState) => finishDrag(gestureState),
    });
  }, [translateX]);

  const segments: { side: SegmentedSwipeSide; label: string; testID?: string }[] = [
    { side: 'left', label: leftLabel, testID: leftTestID },
    { side: 'right', label: rightLabel, testID: rightTestID },
  ];

  return (
    <View
      onLayout={handleLayout}
      accessibilityRole="tablist"
      style={[
        styles.track,
        {
          backgroundColor: colors.panel,
          borderColor: colors.border,
          borderRadius: radius.pill,
        },
      ]}
      {...panResponder.panHandlers}
    >
      {hasMeasured && (
        <Animated.View
          pointerEvents="none"
          style={[
            styles.thumb,
            {
              width: segmentWidth,
              backgroundColor: colors.primaryBtnBg,
              borderRadius: thumbRadius,
              transform: [{ translateX }],
            },
          ]}
        />
      )}

      {segments.map(({ side, label, testID }) => {
        const isActive = value === side;
        return (
          <TouchableOpacity
            key={side}
            testID={testID}
            accessibilityRole="tab"
            accessibilityState={{ selected: isActive }}
            onPress={() => handleSelect(side)}
            activeOpacity={0.85}
            style={[
              styles.segment,
              !hasMeasured && isActive && {
                backgroundColor: colors.primaryBtnBg,
                borderRadius: thumbRadius,
              },
            ]}
          >
            <Text
              numberOfLines={1}
              style={[
                styles.label,
                {
                  fontFamily: isActive ? fonts.bodyBold : fonts.body,
                  color: isActive ? colors.primaryBtnText : colors.textMuted,
                },
              ]}
            >
              {label}
            </Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  track: {
    width: '100%',
    height: 44,
    padding: TRACK_PADDING,
    borderWidth: TRACK_BORDER_WIDTH,
    flexDirection: 'row',
    alignItems: 'center',
    position: 'relative',
  },
  thumb: {
    position: 'absolute',
    top: TRACK_PADDING,
    bottom: TRACK_PADDING,
    left: TRACK_PADDING,
  },
  segment: {
    flex: 1,
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 1,
    paddingHorizontal: 12,
  },
  label: {
    fontSize: 14,
    letterSpacing: -0.2,
  },
});
