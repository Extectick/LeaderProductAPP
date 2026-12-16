import {viewportLane} from '../src/features/clientOrders/lib/pickerViewport';

const advance = (ms:number) => jest.advanceTimersByTimeAsync(ms);
const row = (guid:string) => ({guid});
beforeEach(() => {jest.useFakeTimers();});
afterEach(() => {jest.useRealTimers();});

test('overlapping rows continue without duplicates, the final exit aborts',async()=>{
  const calls: AbortSignal[]=[];
  const finish: (()=>void)[]=[];
  const load=jest.fn((ids:string[],signal:AbortSignal)=>new Promise<{guid:string}[]>(resolve=>{
    calls.push(signal);
    finish.push(()=>resolve(ids.map(row)));
  }));
  const publish=jest.fn();
  const update=viewportLane(100,3000,load,publish,jest.fn());
  update(['a','b']);
  await advance(100);
  update(['b','c']);
  expect(calls[0].aborted).toBe(false);
  finish[0]();
  await advance(100);
  expect(publish).toHaveBeenCalledWith([row('b')]);
  expect(load.mock.calls[1][0]).toEqual(['c']);
  update([]);
  expect(calls[1].aborted).toBe(true);
  expect(jest.getTimerCount()).toBe(0);
  finish[1]();
  await advance(60000);
  expect(publish).toHaveBeenCalledTimes(1);
});
test('only unresolved visible rows retry and stop after a finite budget',async()=>{
  const load=jest.fn(async (ids:string[])=>ids.map(row));
  const pause=jest.fn();
  const update=viewportLane(180,15000,load,jest.fn(),jest.fn(),r=>r.guid==='b',pause);
  update(['a','b']);
  await advance(10000);
  expect(load.mock.calls.map(([ids])=>ids)).toEqual([['a','b'],['b'],['b'],['b']]);
  expect(pause).toHaveBeenCalledWith(['b']);
  expect(jest.getTimerCount()).toBe(0);
});
test.each([401,403,0])('denied or missing commercial data invalidates the page (%i)',async status=>{
  const invalid=jest.fn();
  const load=jest.fn(async()=>{if(status)throw {status};return [];});
  viewportLane(100,3000,load,jest.fn(),invalid,()=>false)(['a']);
  await advance(2000);
  expect(invalid).toHaveBeenCalledTimes(1);
  expect(load).toHaveBeenCalledTimes(1);
});
test('fast flings keep only the last batch and image misses are cached',async()=>{
  const load=jest.fn(async (_ids:string[])=>[]);
  const update=viewportLane(700,60000,load,jest.fn(),jest.fn());
  for(let i=0;i<50;i++){update([String(i)]);await advance(25);}
  await advance(700);
  update([]); update(['49']); await advance(800);
  expect(load).toHaveBeenCalledTimes(1);
  expect(load.mock.calls[0][0]).toEqual(['49']);
});

test('bounds slow transport retries and stops checking paused rows', async () => {
  const load = jest.fn(() => new Promise<{guid:string}[]>((_, reject) =>
    setTimeout(() => reject({status: 408}), 4000)));
  const paused = jest.fn();
  const update = viewportLane(180,15000,load,jest.fn(),jest.fn(),()=>true,paused);
  update(['slow']);
  await advance(9000);
  expect(load).toHaveBeenCalledTimes(2);
  expect(paused).toHaveBeenCalledWith(['slow']);
  expect(jest.getTimerCount()).toBe(0);
});

test('queueing counts against a single ten second deadline', async () => {
  const paused = jest.fn();
  const update = viewportLane(180,15000,(_ids,signal) => new Promise<{guid:string}[]>((_, reject) =>
    signal.addEventListener('abort', () => reject({status:499}))),jest.fn(),jest.fn(),()=>true,paused);
  update(['stalled']);
  await advance(10180);
  expect(paused).toHaveBeenCalledWith(['stalled']);
  expect(jest.getTimerCount()).toBe(0);
});
