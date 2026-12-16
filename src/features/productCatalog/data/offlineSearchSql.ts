// Keep these expressions identical in index definitions and reads. Only compact
// searchable fields belong in the index, never the full 1C defaults payload.
export const customerEntities = "entity IN ('agreements', 'contracts', 'delivery-addresses')";
export const customerKey = `CASE WHEN json_valid(payload_json)
  THEN coalesce(json_extract(payload_json, '$.counterpartyGuid'), json_extract(payload_json, '$.counterparty.guid'), '') END`;
export const customerOrganization = `CASE WHEN json_valid(payload_json)
  THEN coalesce(json_extract(payload_json, '$.organizationGuid'), json_extract(payload_json, '$.organization.guid'), '') END`;
// Technical GUID fragments must never turn a house number into a customer hit.
const fields = ['name', 'fullName', 'number', 'inn', 'kpp', 'code', 'fullAddress', 'phone', 'email'];
export const searchableCustomer = `CASE WHEN json_valid(payload_json)
  AND json_type(payload_json, '$.isActive') IS NOT 'false'
  AND json_type(payload_json, '$.isSelectable') IS NOT 'false'
  THEN ${fields.map(key => `coalesce(json_extract(payload_json, '$.${key}'), '')`).join(' || char(31) || ')} END`;

export const offlineSearchIndexes = `
  CREATE INDEX IF NOT EXISTS offline_customer_links ON offline_entities(user_id, entity, ${customerKey}, item_key)
    WHERE ${customerEntities};
  DROP INDEX IF EXISTS offline_customer_lookup;
`;

// SQLite NOCASE does not fold Cyrillic. Encode letters as literal case pairs
// and quote metacharacters so a partial INN or a name with '*' stays literal.
export function customerPattern(search: string) {
  let pattern = '*';
  for (const char of search.trim()) {
    if ('еЕёЁ'.includes(char)) pattern += '[еЕёЁ]';
    else if (char === '[' || char === '?' || char === '*') pattern += `[${char}]`;
    else {
      const lower = char.toLowerCase(), upper = char.toUpperCase();
      pattern += lower === upper ? char : `[${lower}${upper}]`;
    }
  }
  return pattern + '*';
}

// Built into expression indexes during sync (and once on upgrade). SQLite's
// built-in lower() only understands ASCII. Never case-fold a full JSON payload.
function fold(expression: string) {
  return [...'АБВГДЕЁЖЗИЙКЛМНОПРСТУФХЦЧШЩЪЫЬЭЮЯё'].reduce(
    (sql, letter) => `replace(${sql}, '${letter}', '${letter.toLowerCase().replace('ё','е')}')`, `lower(${expression})`,
  );
}

const active = `json_valid(payload_json)
  AND json_type(payload_json, '$.isActive') IS NOT 'false'
  AND json_type(payload_json, '$.isSelectable') IS NOT 'false'`;
function firstField(keys: string[]) {
  return `CASE WHEN ${active} THEN coalesce(${keys.map(key =>
    `nullif(trim(json_extract(payload_json, '$.${key}')), '')`).join(', ')}, '') END`;
}
function phoneticKey(keys: string[]) {
  return [...'аеёиоуыэюяйьъАЕЁИОУЫЭЮЯЙЬЪ'].reduce((sql, char) => `replace(${sql}, '${char}', '')`, firstField(keys));
}
export const customerSound = phoneticKey(['name', 'fullName']);
export const addressSound = phoneticKey(['fullAddress', 'address', 'name']);
export const customerName = fold(firstField(['name', 'fullName']));
export const addressName = fold(firstField(['fullAddress', 'address', 'name']));
const addressFields = ['name','fullAddress','address','city','street','house','building','apartment','postcode','comment','deliveryComment'];
export const addressText = `CASE WHEN ${active} AND length(trim(json_extract(payload_json, '$.guid'))) > 0
  THEN ${addressFields.map(key => `coalesce(json_extract(payload_json, '$.${key}'), '')`).join(' || char(31) || ')} END`;
function coordinate(field: string) {
  return `CASE WHEN json_valid(payload_json) AND json_type(payload_json, '$.${field}') IN ('real','integer')
    THEN json_extract(payload_json, '$.${field}') END`;
}
export const addressLatitude = coordinate('latitude');
export const addressLongitude = coordinate('longitude');
export const directoryIndexes = `
  CREATE INDEX IF NOT EXISTS offline_customer_lookup ON offline_entities(
    user_id, item_key, ${customerName}, ${customerSound}, ${searchableCustomer}, ${customerOrganization}
  ) WHERE entity = 'counterparties';
  CREATE INDEX IF NOT EXISTS offline_address_directory ON offline_entities(
    user_id, ${customerKey}, ${addressName}, ${addressSound}, item_key, ${addressText}, ${addressLatitude}, ${addressLongitude}, ${customerOrganization}
  ) WHERE entity = 'delivery-addresses';
`;
