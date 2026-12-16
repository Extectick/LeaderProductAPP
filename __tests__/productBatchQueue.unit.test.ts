import {createProductBatchQueue} from '../utils/productBatchQueue';

describe('bounded product transport', () => {
  it('releases the slot and shared key after a synchronous loader failure', async () => {
    const read = createProductBatchQueue<string>();
    await expect(read('same', () => { throw new Error('failed'); })).rejects.toThrow('failed');
    const retry = jest.fn(async () => 'ok');
    const result = read('same', retry);
    expect(retry).toHaveBeenCalledTimes(1);
    await expect(result).resolves.toBe('ok');
  });

  it('keeps a slot for a visible row, skips aborted queued work and drains in priority order', async () => {
    const read = createProductBatchQueue<string>();
    const active = new Map<string, () => void>();
    const start = (id: string, background = true, signal?: AbortSignal) => read(id, async () => {
      await new Promise<void>(resolve => active.set(id, resolve));
      active.delete(id);
      return id;
    }, signal, background);
    const first = start('one'), second = start('two'), third = start('three');
    const cancel = new AbortController();
    const queued = start('cancel', true, cancel.signal);
    const row = start('row', false), other = start('other', false);
    expect([...active.keys()]).toEqual(['one', 'two', 'row']);
    cancel.abort();
    await expect(queued).rejects.toMatchObject({name: 'AbortError'});
    active.get('one')!();
    await first;
    expect([...active.keys()]).toEqual(['two', 'row', 'other']);
    active.get('row')!();
    active.get('two')!();
    await Promise.all([row, second]);
    expect([...active.keys()]).toEqual(['other', 'three']);
    active.get('three')!();
    active.get('other')!();
    await Promise.all([third, other]);
    expect(active.size).toBe(0);
  });
});
