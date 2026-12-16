import { readLastOrderLoopReport, reportFromOrderLogTail } from '../src/features/clientOrders/screen/orderLoopReport';
import { logger } from '../utils/logger';
import { File } from 'expo-file-system';

jest.mock('../utils/logger', () => ({ logger: { getMemBuffer: jest.fn(() => []) } }));
jest.mock('expo-file-system', () => ({ File: jest.fn(), Paths: { cache: 'cache/' }, FileMode: { ReadOnly: 1 } }));

const ts = '2026-11-24T10:33:00.000Z';
const message = 'Maximum update depth exceeded. Private order details';
const componentStack = '\n    at ProductEditor (address at index.android.bundle:1:2345)\n    in View\n    at /private/other';
const meta = { message, context: { contexts: { react_native_context: { componentStack } } } };
const line = (time: string, payload: unknown) => '[' + time + '] ERROR [monitoring]: [Exception] ' + JSON.stringify(payload);
const expected = ts + '\nMaximum update depth exceeded\nProductEditor (1:2345) → View';

test('extracts only the newest order boundary depth error from the previous OTA log format', () => {
  const text = [
    line('2026-11-22T00:00:00.000Z', meta), line(ts, meta),
    line(ts, {message, context: {source: 'global_error_handler'}}),
    line(ts, {...meta, message: 'Some other error'}), line(ts, meta).slice(0, -6),
  ].join('\n');
  expect(reportFromOrderLogTail(text)).toBe(expected);
  expect(reportFromOrderLogTail(line(ts, {message}))).toBeNull();
});

test('returns the in-memory capture before log flush with the original OTA identity', async () => {
  const updateId = 'f2e69b10-1ade-4b7c-b2c4-3eca7b96d92b';
  jest.mocked(logger.getMemBuffer).mockReturnValueOnce([{ts, level:'ERROR', tag:'monitoring', message:'[Exception]',
    meta: {...meta, context:{...meta.context, extra:{orderUpdateId:updateId}}}}]);
  expect(await readLastOrderLoopReport()).toContain('OTA ' + updateId);
  expect(File).not.toHaveBeenCalled();
});

test('reads a bounded tail after restart and closes the handle', async () => {
  const handle = {size: 1024 * 1024, offset: 0, close: jest.fn(), readBytes: jest.fn(async () => new TextEncoder().encode(line(ts, meta)))};
  (File as unknown as jest.Mock).mockImplementationOnce(() => ({exists:true, open:() => handle}));
  expect(await readLastOrderLoopReport()).toBe(expected);
  expect(handle.offset).toBe(512 * 1024);
  expect(handle.readBytes).toHaveBeenCalledWith(512 * 1024);
  expect(handle.close).toHaveBeenCalledTimes(1);
});

test('retains only numeric JS positions for release symbolication', () => {
  const stack = message + '\n    at secret (address at index.android.bundle:1:3456)\n    at other (/private/account?secret)';
  expect(reportFromOrderLogTail(line(ts, {...meta, stack}))).toBe(expected + '\nJS: 1:3456');
});
