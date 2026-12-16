import { addressTerms } from './offlineAddressTerms';
import type { SQLiteDatabase } from 'expo-sqlite';
import {
  addressLatitude, addressLongitude, addressName, addressText, customerKey, customerName,
  customerOrganization, customerPattern, searchableCustomer, customerSound, addressSound,
} from '@/src/features/productCatalog/data/offlineSearchSql';

export type OfflineDirectoryMode = 'counterparties' | 'addresses';

function coordinates(value: string) {
  const pair = /^([+-]?\d{1,2}[.,]\d+)\s*[,;\s]\s*([+-]?\d{1,3}[.,]\d+)$/.exec(value);
  if (!pair) return;
  const [lat, lon] = pair.slice(1).map(part => Number(part.replace(',', '.')));
  if (lat && lon && Math.abs(lat) <= 90 && Math.abs(lon) <= 180) return {lat,lon};
}

// Mark unit numbers with a leading zero so the numeric boundary for an
// explicit "дом 29" cannot match "д. 7, офис 29" or "д. 7, корп. 29".
const houseStreet = ['офис','оф','квартира','кв','корпус','корп','строение','стр','к'].reduce(
  (sql,unit) => `replace(${sql}, ' ${unit} ', ' 0')`,
  "replace(replace(replace(replace(' ' || a.street || ' ', '.', ' '), '№', ' '), ',', ' '), '  ', ' ')",
);

const vowels = /[аеёиоуыэюяйьъ]/gi;
/** Match each word on the same customer/address pair. An address is returned as
 * a hint only if it contributed to the match. Score exact text before phonetics. */
function directoryPageSql(
  userId:string, search:string, limit:number, offset:number, organizationGuid:string | undefined,
  searchMode:OfflineDirectoryMode,
) {
  const addresses = searchMode === 'addresses';
  const query = search.trim();
  const point = coordinates(query);
  // Cap generated SQL and SQLite bind counts for pasted paragraphs.
  const terms = point || !query ? [] : addressTerms(query);
  const joinAddresses = addresses || !!query;
  const params: (string | number)[] = [userId];
  if (organizationGuid) params.push(organizationGuid);
  if (joinAddresses) {
    params.push(userId);
    if (organizationGuid) params.push(organizationGuid);
  }
  // Prioritize hits in the selected tab. For a mixed query each term
  // can still match either side of this particular address relationship.
  const customerCost = addresses ? 1 : 0;
  const addressCost = addresses ? 0 : 1;
  // Scores use the units for the number of address hits, the thousands
  // for phonetic matches. A missing CASE result excludes the entire pair.
  function termScores(withAddress: boolean) {
    return terms.map(({text:term,aliases,numeric,house}) => {
      const conditions:string[] = [];
      const pattern = customerPattern(term);
      if (!house && numeric && terms.length > 1 && term.length < 5) {
        // Mixed street + number queries must not pick up fragments of INNs.
        conditions.push(`WHEN (' ' || c.customer || ' ') GLOB ? THEN ${customerCost}`);
        params.push(`*[^а-яa-z0-9]${term}[^а-яa-z0-9]*`);
      } else if (!house) {
        conditions.push(`WHEN c.words GLOB ? THEN ${customerCost}`);
        params.push(pattern);
      }
      if (withAddress) {
        if (numeric) {
          // Do not match postal codes, the generated «Адрес доставки 29»
          // label, 129 or 290. A suffix such as 29А or 29/1 is allowed.
          const numberMatch = house
            ? `a.street GLOB ? AND ${houseStreet} GLOB ?`
            : "(' ' || a.street || ' ') GLOB ?";
          if (house) params.push(`*${term}*`);
          conditions.push(`WHEN ${numberMatch} THEN ${addressCost}`);
          params.push(`*[^0-9]${term}[^а-яa-z0-9]*`);
          if (/^\d+$/.test(term)) {
            conditions.push(`WHEN ${numberMatch} THEN ${addressCost + 25}`);
            if (house) params.push(`*${term}*`);
            params.push(`*[^0-9]${term}[а-яa-z][^а-яa-z0-9]*`);
          }
        } else if (aliases) {
          const tests = aliases.map(alias => {
            params.push(`*[^а-яa-z]${alias}[^а-яa-z]*`);
            return "(' ' || a.street || ' ') GLOB ?";
          });
          conditions.push(`WHEN ${tests.join(' OR ')} THEN ${addressCost}`);
        } else {
          conditions.push(`WHEN a.words GLOB ? THEN ${addressCost}`);
          params.push(pattern);
        }
      }
      const sound = term.replace(vowels, '');
      if (term.length >= 5 && sound.length >= 3 && /^[а-яё]+$/i.test(term)) {
        conditions.push(`WHEN c.sound GLOB ? THEN ${1000 + customerCost}`);
        params.push(customerPattern(sound));
        if (withAddress) {
          conditions.push(`WHEN a.sound GLOB ? THEN ${1000 + addressCost}`);
          params.push(customerPattern(sound));
        }
      }
      return `CASE ${conditions.join(' ')} END`;
    }).join(' + ');
  }
  let score = termScores(true) || '0';
  if (point) {
    // Squared equirectangular distance in degrees for nearby addresses. Does
    // not depend on optional SQLite math functions in a particular APK.
    const scale = Math.cos(point.lat * Math.PI / 180) ** 2;
    score = '(a.lat - ?) * (a.lat - ?) + (a.lon - ?) * (a.lon - ?) * ?';
    params.push(point.lat,point.lat,point.lon,point.lon,scale);
  }
  const rankAddress = joinAddresses && !addresses;
  const direct = rankAddress && !point && !terms.some(t => t.house) ? termScores(false) : '';
  const order = `score, ${addresses ? 'street, ' : ''}customer, id, aid`;
  // Drive the join from addresses into the customer index by (user_id,
  // item_key). The reverse LEFT JOIN scans all JSON owners per customer.
  // UNION ALL keeps customers with no addresses searchable as well.
  const candidates = `
    WITH customers AS NOT MATERIALIZED (
      SELECT rowid cid, item_key id, ${customerName} customer, ${customerSound} sound, ${searchableCustomer} words
      FROM offline_entities INDEXED BY offline_customer_lookup
      WHERE entity='counterparties' AND user_id=? AND ${searchableCustomer} IS NOT NULL
        ${organizationGuid ? `AND ${customerOrganization} IN ('', ?)` : ''}
    )${joinAddresses ? `, addresses AS (
      SELECT rowid aidRow, item_key aid, ${customerKey} owner, ${addressName} street, ${addressSound} sound,
        ${addressText} words, ${addressLatitude} lat, ${addressLongitude} lon
      FROM offline_entities INDEXED BY offline_address_directory
      WHERE entity='delivery-addresses' AND user_id=? AND ${addressText} IS NOT NULL AND ${addressName} <> ''
        ${organizationGuid ? `AND ${customerOrganization} IN ('', ?)` : ''}
    )` : ''},
    pairs AS MATERIALIZED (
      SELECT c.cid, ${joinAddresses ? 'a.aidRow' : 'NULL aidRow'}, c.id, c.customer, ${joinAddresses ? 'a.aid, a.street' : 'NULL aid, NULL street'}, ${score} score
      FROM ${joinAddresses ? 'addresses a CROSS JOIN customers c ON c.id=a.owner' : 'customers c'}
      ${point ? 'WHERE a.lat BETWEEN -90 AND 90 AND a.lon BETWEEN -180 AND 180 AND a.lat <> 0 AND a.lon <> 0' : ''}
      ${direct ? `UNION ALL SELECT c.cid,NULL,c.id,c.customer,NULL,NULL,${direct} FROM customers c` : ''}
    ), matches AS MATERIALIZED (
      ${rankAddress ? `SELECT * FROM (
         SELECT *, row_number() OVER (PARTITION BY id ORDER BY score, street, aid) best
         FROM pairs WHERE score IS NOT NULL
      ) WHERE best=1` : 'SELECT * FROM pairs WHERE score IS NOT NULL'}
    )`;
  const aid = rankAddress && !point ? 'CASE WHEN score % 1000 <> 0 THEN aidRow END' : 'aidRow';
  const uncached = offset + limit > maxHits;
  if (uncached) {
    params.push(limit,offset,userId);
    return {point,params,sql:`${candidates}, page AS (
      SELECT cid, ${aid} aidRow, row_number() OVER (ORDER BY ${order}) pos
      FROM matches ORDER BY pos LIMIT ? OFFSET ?
    ) ${payloadSql('(SELECT count(*) FROM matches)')}`};
  }
  params.push(searchMode === 'addresses' ? 1 : 0);
  return {point,params,sql:`${candidates}
    INSERT INTO temp.offline_directory_hits(slot,pos,cid,aidRow,total)
    SELECT ?,row_number() OVER (ORDER BY ${order}),cid,${aid},count(*) OVER ()
    FROM matches LIMIT ${maxHits}`};
}

// Store only ordered SQLite rowids, one bounded result per tab. JSON still
// comes from the current scoped catalog, including when a page is revisited.
const maxHits = 20000;
function payloadSql(total:string) {
  return `SELECT ${total} total, c.payload_json, a.payload_json address_json
    FROM offline_dataset_meta m
    LEFT JOIN page ON 1
    LEFT JOIN offline_entities c ON c.rowid=page.cid AND c.user_id=m.user_id AND c.entity='counterparties'
    LEFT JOIN offline_entities a ON a.rowid=page.aidRow AND a.user_id=m.user_id AND a.entity='delivery-addresses'
    WHERE m.entity='counterparties' AND m.user_id=?
      AND m.user_id=(SELECT value FROM catalog_meta WHERE key='offlineActiveUserId')
      AND EXISTS (SELECT 1 FROM offline_entities WHERE user_id=m.user_id AND entity=m.entity)
    ORDER BY page.pos`;
}
const readHitsSql = `WITH page AS (
  SELECT * FROM temp.offline_directory_hits WHERE slot=? AND pos>? AND pos<=?
) ${payloadSql('coalesce((SELECT total FROM temp.offline_directory_hits WHERE slot=? AND pos=1),0)')}`;

type PageRow = { total:number; payload_json:string | null; address_json:string | null };
type Stamp = { active:string; revision:number; writes:number };
type DirectoryCache = { tail:Promise<void>; stamp?:Stamp; keys:string[] };
const directoryCaches = new WeakMap<SQLiteDatabase, DirectoryCache>();

// data_version covers commits on other connections (including Expo's
// exclusive transactions). total_changes covers writes on this connection.
function stamp(db: SQLiteDatabase) {
  return db.getFirstAsync<Stamp>(`SELECT
    (SELECT value FROM catalog_meta WHERE key='offlineActiveUserId') active,
    (SELECT data_version FROM pragma_data_version) revision, total_changes() writes`);
}
function unchanged(before:Stamp | undefined, after:Stamp, ownWrites=0) {
  return before?.active === after.active && before?.revision === after.revision
    && before.writes + ownWrites === after.writes;
}

export function directoryRows(db: SQLiteDatabase, userId:string, search:string, limit:number, offset:number,
  organizationGuid:string | undefined, mode:OfflineDirectoryMode, signal?:AbortSignal) {
  const cache:DirectoryCache = directoryCaches.get(db) ?? {tail:Promise.resolve(),keys:[]};
  directoryCaches.set(db,cache);
  // Serialize only directory reads. Simultaneous pages share the first sort.
  const task = cache.tail.then(async () => {
    const slot = mode === 'addresses' ? 1 : 0;
    const key = JSON.stringify([userId,organizationGuid,search.trim()]);
    for (let attempt=0; attempt<2 && !signal?.aborted; attempt++) {
      const before = await stamp(db);
      if (!before || before.active !== userId || signal?.aborted) return null;
      if (!unchanged(cache.stamp,before)) cache.keys = [];
      const direct = offset + limit > maxHits;
      let writes = 0;
      let rows:PageRow[] | undefined;
      if (direct || cache.keys[slot] !== key) {
        const {sql,params} = directoryPageSql(userId,search,limit,offset,organizationGuid,mode);
        if (direct) {
          rows = await db.getAllAsync<PageRow>(sql,...params);
        } else {
          if (!cache.stamp) await db.execAsync(`CREATE TEMP TABLE IF NOT EXISTS offline_directory_hits(
            slot INTEGER NOT NULL,pos INTEGER NOT NULL,cid INTEGER NOT NULL,aidRow INTEGER,total INTEGER NOT NULL,
            PRIMARY KEY(slot,pos)) WITHOUT ROWID`);
          cache.keys[slot] = '';
          writes += (await db.runAsync('DELETE FROM temp.offline_directory_hits WHERE slot=?',slot)).changes;
          if (signal?.aborted) return null;
          writes += (await db.runAsync(sql,...params)).changes;
        }
      }
      rows ??= await db.getAllAsync<PageRow>(readHitsSql,slot,offset,offset+limit,slot,userId);
      const after = await stamp(db);
      if (!after || after.active !== userId) return null;
      if (!unchanged(before,after,writes)) continue;
      cache.stamp = after;
      if (!direct && key.length <= 1024) cache.keys[slot] = key;
      return signal?.aborted ? null : {rows,point:coordinates(search.trim())};
    }
    return null;
  });
  cache.tail = task.then(() => {}, () => {});
  return task;
}

// Evaluate the great-circle distance only for this page. No dependence on
// optional SQLite extensions or a JS-side walk over the whole directory.
export function distanceToAddress(origin:{lat:number;lon:number}, latitude:number, longitude:number) {
  const rad = Math.PI / 180;
  const h = Math.sin((latitude-origin.lat)*rad/2)**2
    + Math.cos(origin.lat*rad)*Math.cos(latitude*rad)*Math.sin((longitude-origin.lon)*rad/2)**2;
  return Math.round(12742000*Math.asin(Math.min(1,Math.sqrt(h))));
}
