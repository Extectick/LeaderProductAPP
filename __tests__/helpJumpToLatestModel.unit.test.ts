import { helpLatestNavigationMotion as motion, hiddenHelpLatest, updateHelpLatestAffordance as update } from '../src/features/help/helpJumpToLatestModel';

test('opening an old window and layout changes cannot show the arrow', () => {
  const hidden = hiddenHelpLatest();
  expect(update(hidden, { delta: -900, gap: 900, manual: false, hasNewer: true })).toBe(hidden);
});
test('a manual 24dp upward scroll is required and survives small gestures', () => {
  let state = update(hiddenHelpLatest(), { delta: -8, gap: 8, manual: true, hasNewer: false });
  expect(state.visible).toBe(false);
  state = update(state, { delta: -15, gap: 23, manual: true, hasNewer: false });
  expect(state.visible).toBe(false);
  state = update(state, { delta: -1, gap: 24, manual: true, hasNewer: false });
  expect(state.visible).toBe(true);
});
test('scrolling down keeps the arrow visible until the physical bottom', () => {
  const shown = { visible: true, up: 150 };
  const part = update(shown, { delta: 12, gap: 300, manual: true, hasNewer: false });
  expect(part.visible).toBe(true);
  expect(update(part, { delta: 100, gap: 200, manual: true, hasNewer: false }).visible).toBe(true);
  expect(update(part, { delta: 195, gap: 5, manual: true, hasNewer: false }).visible).toBe(true);
  expect(update(shown, { delta: 0, gap: 1, manual: false, hasNewer: false })).toEqual(hiddenHelpLatest());
});
test('a paginated window end is not the conversation end', () => {
  const shown = update(hiddenHelpLatest(), { delta: -120, gap: 0, manual: true, hasNewer: true });
  expect(shown.visible).toBe(true);
  expect(update(shown, { delta: 120, gap: 0, manual: true, hasNewer: true }).visible).toBe(true);
});

test('latest navigation preserves nearby geometry and skips distant history with one viewport', () => {
  expect(motion({ gap: 1, viewportHeight: 600, hasNewer: false }).mode).toBe('none');
  expect(motion({ gap: 180, viewportHeight: 600, hasNewer: false })).toEqual({ mode: 'near', duration: 600, distance: 180 });
  expect(motion({ gap: 60000, viewportHeight: 600, hasNewer: false })).toEqual({ mode: 'viewport', duration: 400, distance: 600 });
  expect(motion({ gap: 0, viewportHeight: 600, hasNewer: true }).mode).toBe('viewport');
  expect(motion({ gap: 180, viewportHeight: 600, hasNewer: false, reducedMotion: true }).mode).toBe('instant');
});
