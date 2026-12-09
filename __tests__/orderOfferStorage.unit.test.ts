import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import {
  cacheOrderOffer,
  deliverOrderOffer,
  readCachedOrderOffer,
  validateOrderOfferFile,
  type OfferFile,
} from '../src/features/clientOrders/lib/orderOfferStorage';

jest.mock('react-native', () => ({ Platform: { OS: 'android' } }));
jest.mock('@/utils/config', () => ({ API_BASE_URL: 'https://qa.example.invalid' }));
jest.mock('expo-file-system/legacy', () => ({
  cacheDirectory: 'file:///cache/',
  documentDirectory: 'file:///private/',
  EncodingType: { Base64: 'base64', UTF8: 'utf8' },
  deleteAsync: jest.fn(),
  getInfoAsync: jest.fn(),
  makeDirectoryAsync: jest.fn(),
  moveAsync: jest.fn(),
  readAsStringAsync: jest.fn(),
  readDirectoryAsync: jest.fn(),
  writeAsStringAsync: jest.fn(),
}));
jest.mock('expo-sharing', () => ({ isAvailableAsync: jest.fn(), shareAsync: jest.fn() }));

const guid = 'order-abc';
const file: OfferFile = {
  fileName: 'Предложение-order.xlsx',
  mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  base64: Buffer.from([0x50, 0x4b, 0x03, 0x04, 0x01]).toString('base64'),
  orderGuid: guid,
  revision: 3,
  generatedAt: '2026-12-09T12:23:00Z',
};

const files = new Map<string, string>();

beforeEach(() => {
  jest.resetAllMocks();
  files.clear();
  jest.mocked(FileSystem.makeDirectoryAsync).mockResolvedValue();
  jest.mocked(FileSystem.readDirectoryAsync).mockImplementation(async path => Array.from(files.keys())
    .filter(uri => uri.startsWith(path))
    .map(uri => uri.slice(path.length).split('/')[0]));
  jest.mocked(FileSystem.writeAsStringAsync).mockImplementation(async (uri, body) => { files.set(uri, body); });
  jest.mocked(FileSystem.readAsStringAsync).mockImplementation(async uri => {
    const body = files.get(uri);
    if (body === undefined) throw new Error('missing');
    return body;
  });
  jest.mocked(FileSystem.getInfoAsync).mockImplementation(async uri => {
    const body = files.get(uri);
    return body === undefined ? { exists: false, isDirectory: false, uri }
      : { exists: true, isDirectory: false, size: Buffer.byteLength(body), uri, modificationTime: 0 };
  });
  jest.mocked(FileSystem.moveAsync).mockImplementation(async ({ from, to }) => {
    const body = files.get(from);
    if (body === undefined) throw new Error('missing');
    files.set(to, body);
    files.delete(from);
  });
  jest.mocked(FileSystem.deleteAsync).mockImplementation(async path => {
    for (const uri of files.keys()) if (uri === path || (path.endsWith('/') && uri.startsWith(path))) files.delete(uri);
  });
  jest.mocked(Sharing.isAvailableAsync).mockResolvedValue(true);
  jest.mocked(Sharing.shareAsync).mockResolvedValue();
});

it('keeps the existing local file if a replacement fails and only reads the selected account and format', async () => {
  await cacheOrderOffer('124', guid, 'xlsx', file);
  expect(await readCachedOrderOffer('124', guid, 'xlsx')).toEqual(file);
  expect(await readCachedOrderOffer('125', guid, 'xlsx')).toBeNull();
  expect(await readCachedOrderOffer('124', guid, 'docx')).toBeNull();
  expect(await readCachedOrderOffer('124', 'another-order', 'xlsx')).toBeNull();

  jest.mocked(FileSystem.moveAsync).mockRejectedValueOnce(new Error('storage is full'));
  await expect(cacheOrderOffer('124', guid, 'xlsx', { ...file, revision: 4 })).rejects.toThrow('storage is full');
  expect(await readCachedOrderOffer('124', guid, 'xlsx')).toEqual(file);
  expect(Array.from(files.keys()).some(uri => uri.endsWith('.pending'))).toBe(false);
});

it('keeps the highest saved revision even when an older response arrives late', async () => {
  const newer = { ...file, revision: 4 };
  await Promise.all([cacheOrderOffer('124', guid, 'xlsx', newer), cacheOrderOffer('124', guid, 'xlsx', file)]);
  expect(await readCachedOrderOffer('124', guid, 'xlsx')).toEqual(newer);
});

it('validates the file before writing or passing it to system sharing', async () => {
  for (const invalid of [
    { ...file, fileName: '../order.xlsx' },
    { ...file, fileName: '%2Forder.xlsx' },
    { ...file, mimeType: 'image/png' },
    { ...file, base64: 'dGVzdA==' },
  ]) {
    expect(validateOrderOfferFile(invalid, guid, 'xlsx')).toBe(false);
    await expect(cacheOrderOffer('124', guid, 'xlsx', invalid)).rejects.toThrow('некорректный');
    await expect(deliverOrderOffer(invalid)).rejects.toThrow('некорректный');
  }
  expect(FileSystem.writeAsStringAsync).not.toHaveBeenCalled();
  expect(Sharing.shareAsync).not.toHaveBeenCalled();
});

it('hands a prepared native copy to the share sheet with the expected MIME and file name', async () => {
  await deliverOrderOffer(file, () => true);
  const [uri, options] = jest.mocked(Sharing.shareAsync).mock.calls[0];
  expect(uri).toMatch(/^file:\/\/\/cache\/client-order-offers-v1-share\//);
  expect(decodeURIComponent(uri.split('/').pop()!)).toBe(file.fileName);
  expect(options).toMatchObject({ mimeType: file.mimeType, dialogTitle: file.fileName });
  expect(files.get(uri)).toEqual(file.base64);
});

it('cancels the hand-off and removes the temporary file if the account changed during preparation', async () => {
  let current = true;
  jest.mocked(FileSystem.writeAsStringAsync).mockImplementationOnce(async (uri, body) => {
    files.set(uri, body);
    current = false;
  });
  await expect(deliverOrderOffer(file, () => current)).rejects.toThrow('отменена');
  expect(Sharing.shareAsync).not.toHaveBeenCalled();
  expect(files.size).toBe(0);
});
