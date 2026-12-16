import { File, FileMode, Paths } from 'expo-file-system';
import { logger } from '@/utils/logger';

// The Android cache also contains unrelated diagnostics. Only return the order
// boundary's component identifiers and bundle coordinates, never raw log lines.
const maxTailBytes = 512 * 1024;
const depthError = /^Maximum update depth exceeded\b/;
const bundlePosition = /(?:\.bundle|\.hbc):(\d{1,9}:\d{1,9})(?=\)|\s|$)/;
const timestamp = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/;

type CapturedException = {
  message?: unknown;
  stack?: unknown;
  context?: {
    contexts?: { react_native_context?: { componentStack?: unknown } };
    extra?: { orderUpdateId?: unknown };
  };
};

function formatReport(ts: string, meta: CapturedException | null): string | null {
  if (!timestamp.test(ts) || typeof meta?.message !== 'string' || !depthError.test(meta.message)) return null;
  const stack = meta.context?.contexts?.react_native_context?.componentStack;
  if (typeof stack !== 'string' || !stack.trim()) return null;
  const frames = stack.split('\n').slice(0, 32).flatMap(line => {
    const name = /^\s*(?:at|in)\s+([A-Za-z_$][\w.$]{0,99})(?=\s|$)/.exec(line)?.[1];
    const position = bundlePosition.exec(line)?.[1];
    if (position) return [(name || 'JS') + ' (' + position + ')'];
    return name ? [name] : [];
  });
  const jsPositions: string[] = [];
  if (typeof meta.stack === 'string') {
    for (const line of meta.stack.split('\n').slice(1, 33)) {
      const position = bundlePosition.exec(line)?.[1];
      if (position && !jsPositions.includes(position)) jsPositions.push(position);
    }
  }
  const jsFrames = jsPositions.length ? '\nJS: ' + jsPositions.slice(0, 12).join(' → ') : '';
  const update = meta.context?.extra?.orderUpdateId;
  const ota = typeof update === 'string' && /^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i.test(update) ? '\nOTA ' + update : '';
  return ts + ota + '\nMaximum update depth exceeded\n' + (frames.join(' → ') || 'Имена компонентов недоступны.') + jsFrames;
}

export function reportFromOrderLogTail(text: string): string | null {
  const lines = text.split('\n');
  for (let i = lines.length - 1; i >= 0; i--) {
    const match = /^\[([^\]]+)\] ERROR \[monitoring\]: \[Exception\] (\{.*\})$/.exec(lines[i]);
    if (!match) continue;
    try {
      const report = formatReport(match[1], JSON.parse(match[2]));
      if (report) return report;
    } catch { /* A cache write may still be in progress. */ }
  }
  return null;
}

export async function readLastOrderLoopReport(): Promise<string | null> {
  const entries = logger.getMemBuffer();
  for (let i = entries.length - 1; i >= 0; i--) {
    const entry = entries[i];
    if (entry.tag !== 'monitoring' || entry.level !== 'ERROR' || entry.message !== '[Exception]') continue;
    const report = formatReport(entry.ts, entry.meta);
    if (report) return report;
  }
  const file = new File(Paths.cache, 'app.log');
  if (!file.exists) return null;
  const handle = file.open(FileMode.ReadOnly);
  try {
    const size = handle.size ?? 0;
    if (!size) return null;
    handle.offset = Math.max(0, size - maxTailBytes);
    const bytes = await handle.readBytes(Math.min(size, maxTailBytes));
    return reportFromOrderLogTail(new TextDecoder().decode(bytes));
  } finally {
    handle.close();
  }
}
