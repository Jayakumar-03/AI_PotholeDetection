import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import {
  Animated,
  PanResponder,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
  type GestureResponderEvent,
  type GestureResponderHandlers,
  type LayoutChangeEvent,
} from 'react-native';
import { palette, spacing, type } from '../theme';

interface Props {
  aspectRatio: number;
  accessibilityLabel?: string;
  onZoomChange?: (isZoomed: boolean) => void;
  overlayStatic?: ReactNode;
  children: ReactNode;
}

const MIN_SCALE = 1;
const MAX_SCALE = 4;
const STEP_SCALE = 0.6;

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

function touchDistance(touches: GestureResponderEvent['nativeEvent']['touches']): number {
  if (touches.length < 2) return 0;
  const [a, b] = touches;
  return Math.hypot(a.pageX - b.pageX, a.pageY - b.pageY);
}

/**
 * Cross-platform pinch/pan/button zoomable map frame using built-in RN
 * PanResponder + Animated (Android, iOS, and Web compatible, zero extra deps).
 */
export function ZoomableMapView({
  aspectRatio,
  accessibilityLabel,
  onZoomChange,
  overlayStatic,
  children,
}: Props) {
  const [zoomPct, setZoomPct] = useState(1);
  const [scaleAnim] = useState(() => new Animated.Value(1));
  const [txAnim] = useState(() => new Animated.Value(0));
  const [tyAnim] = useState(() => new Animated.Value(0));
  const [panHandlers, setPanHandlers] = useState<GestureResponderHandlers>({});

  const sizeRef = useRef({ width: 0, height: 0 });
  const onZoomChangeRef = useRef(onZoomChange);

  useEffect(() => {
    onZoomChangeRef.current = onZoomChange;
  }, [onZoomChange]);

  const stateRef = useRef({
    scale: 1,
    tx: 0,
    ty: 0,
    panStartTx: 0,
    panStartTy: 0,
    pinchStartDist: 0,
    pinchStartScale: 1,
    isPinching: false,
    lastTapMs: 0,
  });

  const applyTransform = useCallback(
    (nextScale: number, nextTx: number, nextTy: number, animate = false) => {
      const clampedScale = clamp(nextScale, MIN_SCALE, MAX_SCALE);
      const { width, height } = sizeRef.current;
      const maxX = Math.max(0, (width * (clampedScale - 1)) / 2);
      const maxY = Math.max(0, (height * (clampedScale - 1)) / 2);
      const tx = clamp(nextTx, -maxX, maxX);
      const ty = clamp(nextTy, -maxY, maxY);

      stateRef.current.scale = clampedScale;
      stateRef.current.tx = tx;
      stateRef.current.ty = ty;

      setZoomPct(Math.round(clampedScale * 10) / 10);
      onZoomChangeRef.current?.(clampedScale > 1.02);

      if (animate) {
        const useNativeDriver = Platform.OS !== 'web';
        Animated.parallel([
          Animated.timing(scaleAnim, { toValue: clampedScale, duration: 180, useNativeDriver }),
          Animated.timing(txAnim, { toValue: tx, duration: 180, useNativeDriver }),
          Animated.timing(tyAnim, { toValue: ty, duration: 180, useNativeDriver }),
        ]).start();
      } else {
        scaleAnim.setValue(clampedScale);
        txAnim.setValue(tx);
        tyAnim.setValue(ty);
      }
    },
    [scaleAnim, txAnim, tyAnim],
  );

  useEffect(() => {
    const responder = PanResponder.create({
      onStartShouldSetPanResponder: (evt) => evt.nativeEvent.touches.length >= 2,
      onMoveShouldSetPanResponder: (evt, gesture) => {
        if (evt.nativeEvent.touches.length >= 2) return true;
        return stateRef.current.scale > 1.02 && (Math.abs(gesture.dx) > 4 || Math.abs(gesture.dy) > 4);
      },
      onPanResponderGrant: (evt) => {
        const touches = evt.nativeEvent.touches;
        if (touches.length >= 2) {
          stateRef.current.isPinching = true;
          stateRef.current.pinchStartDist = touchDistance(touches);
          stateRef.current.pinchStartScale = stateRef.current.scale;
          return;
        }
        stateRef.current.isPinching = false;
        stateRef.current.panStartTx = stateRef.current.tx;
        stateRef.current.panStartTy = stateRef.current.ty;

        const now = evt.nativeEvent.timestamp;
        if (now - stateRef.current.lastTapMs < 280) {
          stateRef.current.lastTapMs = 0;
          if (stateRef.current.scale > 1.15) {
            applyTransform(1, 0, 0, true);
          } else {
            applyTransform(2.4, 0, 0, true);
          }
        } else {
          stateRef.current.lastTapMs = now;
        }
      },
      onPanResponderMove: (evt, gesture) => {
        const touches = evt.nativeEvent.touches;
        if (touches.length >= 2) {
          const dist = touchDistance(touches);
          if (!stateRef.current.isPinching || stateRef.current.pinchStartDist <= 0) {
            stateRef.current.isPinching = true;
            stateRef.current.pinchStartDist = dist;
            stateRef.current.pinchStartScale = stateRef.current.scale;
            return;
          }
          const nextScale = stateRef.current.pinchStartScale * (dist / stateRef.current.pinchStartDist);
          applyTransform(nextScale, stateRef.current.tx, stateRef.current.ty, false);
        } else if (!stateRef.current.isPinching && stateRef.current.scale > 1.02) {
          applyTransform(
            stateRef.current.scale,
            stateRef.current.panStartTx + gesture.dx,
            stateRef.current.panStartTy + gesture.dy,
            false,
          );
        }
      },
      onPanResponderRelease: () => {
        stateRef.current.isPinching = false;
        if (stateRef.current.scale <= 1.04) {
          applyTransform(1, 0, 0, true);
        }
      },
      onPanResponderTerminationRequest: () => stateRef.current.scale <= 1.02,
    });
    setPanHandlers(responder.panHandlers);
  }, [applyTransform]);

  const onZoomStep = useCallback(
    (delta: number) => {
      const target = stateRef.current.scale + delta;
      if (target <= 1.05) {
        applyTransform(1, 0, 0, true);
      } else {
        applyTransform(target, stateRef.current.tx, stateRef.current.ty, true);
      }
    },
    [applyTransform],
  );

  const onResetZoom = useCallback(() => {
    applyTransform(1, 0, 0, true);
  }, [applyTransform]);

  function onLayout(e: LayoutChangeEvent) {
    const { width, height } = e.nativeEvent.layout;
    sizeRef.current = { width, height };
  }

  return (
    <View
      style={[styles.frame, { aspectRatio }]}
      onLayout={onLayout}
      accessibilityLabel={accessibilityLabel}
      {...panHandlers}>
      <Animated.View
        style={[
          styles.canvas,
          {
            transform: [
              { translateX: txAnim },
              { translateY: tyAnim },
              { scale: scaleAnim },
            ],
          },
        ]}>
        {children}
      </Animated.View>

      {overlayStatic}

      <View style={styles.controls}>
        <Pressable
          onPress={() => onZoomStep(-STEP_SCALE)}
          style={styles.ctrlBtn}
          accessibilityRole="button"
          accessibilityLabel="Zoom out map">
          <Text style={styles.ctrlText}>−</Text>
        </Pressable>
        <Pressable
          onPress={onResetZoom}
          style={[styles.ctrlBtn, styles.ctrlReset]}
          accessibilityRole="button"
          accessibilityLabel="Reset map zoom">
          <Text style={styles.ctrlLabel}>{zoomPct.toFixed(1)}×</Text>
        </Pressable>
        <Pressable
          onPress={() => onZoomStep(STEP_SCALE)}
          style={styles.ctrlBtn}
          accessibilityRole="button"
          accessibilityLabel="Zoom in map">
          <Text style={styles.ctrlText}>+</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  frame: {
    backgroundColor: palette.paperDeep,
    borderWidth: 1.5,
    borderColor: palette.ink,
    borderRadius: 2,
    marginTop: spacing.s,
    overflow: 'hidden',
    position: 'relative',
    width: '100%',
  },
  canvas: {
    width: '100%',
    height: '100%',
  },
  controls: {
    position: 'absolute',
    top: 8,
    right: 8,
    flexDirection: 'row',
    backgroundColor: palette.ink,
    borderWidth: 1,
    borderColor: palette.charcoal,
    borderRadius: 2,
    overflow: 'hidden',
  },
  ctrlBtn: {
    minWidth: 30,
    height: 28,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 6,
  },
  ctrlReset: {
    borderLeftWidth: 1,
    borderRightWidth: 1,
    borderColor: palette.charcoal,
  },
  ctrlText: { ...type.monoValue, fontSize: 14, color: palette.paper },
  ctrlLabel: { ...type.micro, fontSize: 10, color: palette.sun },
});
