// Keep aliases address-only: a company name like «Торговый дом» still
// uses the original word. A house marker is meaningful only before a number.
const aliases = [
  ['улица','ул'], ['проспект','просп','пр-т','пр-кт','пркт','прт'],
  ['переулок','пер'], ['шоссе','ш'], ['бульвар','б-р','бр','бульв','бул'], ['площадь','пл'],
  ['корпус','корп','к'], ['строение','стр'], ['город','г'], ['район','р-н','рн'],
  ['проезд','пр-д','прд','прзд'], ['набережная','наб'], ['тракт','тр-т','тр'],
  ['микрорайон','мкр','мкр-н','м-н','мн','мкрн'], ['поселок','пос','п'], ['область','обл'],
  ['литера','лит'], ['офис','оф'], ['квартира','кв'],
];
const byAlias = new Map(aliases.flatMap(group => group.map(word => [word,group] as const)));
const token = /(?:пр-кт|пр-т|пр-д|б-р|р-н|тр-т|мкр-н|м-н)(?![а-яёa-z])|[а-яёa-z0-9]+/g;
type Term = { text:string; aliases?:string[]; house?:boolean; numeric?:boolean };

export function addressTerms(search:string):Term[] {
  if (/[?*\[\]]/.test(search)) return [{text:search}];
  const words = search.toLowerCase().replace(/ё/g,'е').replace(/\s*[-–—]\s*/g,'-').match(token);
  if (!words) return [{text:search}];
  const terms = new Map<string,Term>();
  for (let i=0; i<words.length && terms.size<24; i++) {
    let text = words[i];
    let house = false;
    if (/^д(ом)?$/.test(text) && /^\d/.test(words[i+1] ?? '')) {
      house = true;
      text = words[++i];
    } else if (/^д(ом)?\d/.test(text)) {
      house = true;
      text = text.replace(/^д(ом)?/,'');
    }
    if (terms.get(text)?.house) continue;
    terms.set(text,{text,house,numeric:/^\d/.test(text),aliases:byAlias.get(text)});
  }
  return [...terms.values()];
}
