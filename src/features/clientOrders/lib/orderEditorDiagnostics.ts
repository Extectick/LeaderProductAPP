import { useEffect, useRef } from 'react';
import { Platform } from 'react-native';
import { getAppVersionInfo } from '@/utils/appVersion';
import { logger } from '@/utils/logger';

type LineChange = 'quantity' | 'package' | 'manual_price' | 'manual_price_empty' | 'reset_price';
type LineLock = 'order_read_only' | 'mutation_in_progress' | 'line_cancelled';

const tag = 'order-editor';
const slowSaveMs = 5000;

function deviceContext() {
  const { fullVersionLabel, nativeBuild, runtimeVersion } = getAppVersionInfo();
  return {
    version: fullVersionLabel,
    nativeBuild,
    runtimeVersion,
    platform: Platform.OS,
    osVersion: Platform.Version,
    model: Platform.OS === 'ios' ? Platform.constants.interfaceIdiom
      : Platform.OS === 'android' ? Platform.constants.Model : undefined,
  };
}

export function useLineEditorDiagnostics(open: boolean, lock: LineLock | undefined) {
  const attempts = useRef(new Set<LineChange>());
  useEffect(() => {
    if (!open) return;
    attempts.current.clear();
    logger.info('line_editor_open', deviceContext(), tag);
    return () => logger.info('line_editor_close', undefined, tag);
  }, [open]);

  useEffect(() => {
    if (open && lock) logger.info('line_editor_blocked', { reason: lock }, tag);
  }, [open, lock]);

  return (change: LineChange) => {
    if (!open || attempts.current.has(change)) return;
    attempts.current.add(change);
    logger.info('line_editor_change_attempt', { change, reason: lock }, tag);
  };
}

export function useOrderSaveDiagnostics(saving: boolean, lock: LineLock | undefined) {
  useEffect(() => {
    if (!lock) return;
    const started = Date.now();
    logger.info('editor_locked', { reason: lock, ...deviceContext() }, tag);
    return () => logger.info('editor_lock_end', { reason: lock, elapsedMs: Date.now() - started }, tag);
  }, [lock]);

  useEffect(() => {
    if (!saving) return;
    const started = Date.now();
    const timeout = setTimeout(() => {
      logger.warn('order_save_slow', { elapsedMs: Date.now() - started, ...deviceContext() }, tag);
    }, slowSaveMs);
    return () => clearTimeout(timeout);
  }, [saving]);
}
