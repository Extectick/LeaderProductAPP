import React from 'react';
import { Platform } from 'react-native';

// The scroll handler is throttled at 32 ms. Ignore slow drags, pauses and
// isolated stalls. Never switch back and forth while the user is reading.
export function createScrollPressureProbe() {
  let previous = 0;
  let samples = 0;
  let delayed = 0;
  let severe = 0;
  let windowStart = 0;
  return (now: number, distance: number) => {
    const interval = now - previous;
    // A heavily loaded device can deliver only a few coalesced events
    // per fling. Count repeated large gaps across successive flings.
    if (now - windowStart > 10000 || now < previous) {
      severe = 0;
      windowStart = now;
    }
    if (previous && interval >= 180 && interval < 1500 && Math.abs(distance) >= 96 && ++severe >= 3) return true;
    previous = now;
    if (interval <= 0 || interval > 500 || Math.abs(distance) < 8) {
      samples = delayed = 0;
      return false;
    }
    if (interval >= 80) delayed++;
    if (++samples < 8) return false;
    const overloaded = delayed >= 5;
    samples = delayed = 0;
    return overloaded;
  };
}

export function useOrderListBackdrop(reduceMotion: boolean) {
  const [slow, setSlow] = React.useState(false);
  const android = Platform.OS === 'android';
  const lightweight = android && (Number(Platform.Version) < 31 || reduceMotion || slow);
  const observe = React.useMemo(() => {
    if (!android || lightweight) return;
    const check = createScrollPressureProbe();
    return (distance: number) => {
      if (check(performance.now(), distance)) setSlow(true);
    };
  }, [android, lightweight]);
  return { lightweight, observe };
}
