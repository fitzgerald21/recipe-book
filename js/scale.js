// Scales the amounts in a recipe ("double it") when it is shown. The saved recipe never changes.
// Sizes stay as they are: a "15 oz can", an "8-inch tortilla", "cut into 1-inch pieces", 350°F.

const VULGAR = { '¼': '1/4', '½': '1/2', '¾': '3/4', '⅓': '1/3', '⅔': '2/3', '⅛': '1/8', '⅜': '3/8', '⅝': '5/8', '⅞': '7/8', '⅙': '1/6', '⅚': '5/6', '⅕': '1/5' };
const FRACTION = '\\d{1,2}\\s?[/⁄]\\s?(?:16|[234568])(?!\\d)|[¼½¾⅓⅔⅛⅜⅝⅞⅙⅚⅕]';
// "1 1/2", "1-1/2", "1½", "1 and 1/2", "3/4", "2.5", "1,000"
const NUMBER = `(?:\\d+(?:\\s+and\\s+|\\s*-\\s*|\\s+)(?:${FRACTION})|\\d+[¼½¾⅓⅔⅛⅜⅝⅞⅙⅚⅕]|${FRACTION}|\\d{1,3}(?:,\\d{3})+|\\d*\\.\\d+|\\d+)`;
const UNIT = 'cups?|tablespoons?|tbsps?|tbs|teaspoons?|tsps?|fl\\.?\\s?oz|fluid ounces?|ounces?|oz|pounds?|lbs?|kilograms?|kg|grams?|g|mg|milliliters?|millilitres?|ml|liters?|litres?|l|quarts?|qts?|pints?|pts?|gallons?';
const LENGTH = 'inch(?:es)?|in|cm|mm|centimet(?:er|re)s?|"|″|”';
const CONTAINER = 'cans?|tins?|jars?|packages?|packets?|pkgs?|boxes|box|bags?|bottles?|cartons?|containers?|tubs?|blocks?|envelopes?|loaf|loaves|tubes?|sleeves?';
const AMOUNT = new RegExp(`(${NUMBER})(?:(\\s*(?:-|–|—|to|or)\\s*)(${NUMBER}))?(?:(\\s*-?\\s*)(${UNIT})(?![\\p{L}]))?`, 'giu');

function toNumber(text) {
  const plain = text.replace(/[¼½¾⅓⅔⅛⅜⅝⅞⅙⅚⅕]/g, (c) => ` ${VULGAR[c]}`).replace('⁄', '/').replace(/,/g, '').replace(/\s*\/\s*/g, '/').replace(/and|-/g, ' ').trim();
  return plain.split(/\s+/).reduce((sum, p) => { const [a, b] = p.split('/'); return sum + (b ? a / b : Number(a)); }, 0);
}

const near = (a, b) => Math.abs(a - b) < 0.011;

/** 1.5 → "1 1/2". Metric amounts are rounded to something a scale can show instead. */
export function formatNumber(n, metric = false) {
  if (metric) return String(n >= 20 ? Math.round(n) : Math.round(n * 10) / 10);
  const whole = Math.floor(n + 0.011);
  const rest = n - whole;
  if (rest < 0.011) return String(whole || Math.round(n * 100) / 100);
  for (const d of [2, 3, 4, 6, 8, 16]) {
    const top = Math.round(rest * d);
    if (top > 0 && top < d && near(top / d, rest)) return `${whole ? `${whole} ` : ''}${top}/${d}`;
  }
  return String(Math.round(n * 100) / 100);
}

const isMetric = (unit) => /^(kg|kilo|g$|gram|mg|ml|milli|l$|liter|litre)/i.test(unit || '');
const TSP = { teaspoon: 1, tsp: 1, tablespoon: 3, tbsp: 3, tbs: 3, cup: 48 };
const single = (unit) => (unit || '').toLowerCase().replace(/s$/, '').replace(/^tb$/, 'tbs');

/** Moves an amount to a spoon or cup you'd actually reach for: 1/8 cup → 2 tablespoons. */
function handier(n, unit) {
  const from = single(unit);
  const tsp = n * TSP[from];
  if (!tsp) return [n, unit];
  const short = /^t/i.test(unit) && !/spoon/i.test(unit);
  const tidy = (x, step) => near(x / step, Math.round(x / step));
  if (from !== 'cup' && tsp >= 12 && tidy(tsp / 48, 0.25)) return [tsp / 48, 'cup'];
  if (TSP[from] === 1 && tsp >= 3 && tidy(tsp / 3, 0.5)) return [tsp / 3, short ? 'tbsp' : 'tablespoon'];
  if (from === 'cup' && n < 0.24) return [tsp / 3, 'tablespoon'];
  if (TSP[from] === 3 && n < 0.99 && tidy(tsp, 0.25)) return [tsp, short ? 'tsp' : 'teaspoon'];
  return [n, unit];
}

const LONG_UNIT = /^(cup|tablespoon|teaspoon|ounce|pound|kilogram|gram|liter|litre|milliliter|millilitre|quart|pint|gallon)s?$/i;
const pluralUnit = (unit, n) => (LONG_UNIT.test(unit) ? unit.replace(/s$/i, '') + (n > 1.01 ? 's' : '') : unit);

const NOUNS = 'clove|can|tin|jar|package|packet|box|bag|bottle|block|stick|slice|sprig|pinch|dash|bunch|stalk|rib|head|strip|piece|handful|egg|(?<=egg\\s)white|(?<=egg\\s)yolk|onion|shallot|lemon|lime|orange|apple|banana|avocado|carrot|tomato|potato|cucumber|jalapeno|jalapeño|pepper|chili|chile|breast|thigh|fillet|leaf|loaf|scoop|knob|cookie|roll|serving|batch|recipe|cup|tablespoon|teaspoon';
const NOUN = new RegExp(`^((?:\\s+(?:\\([^)]*\\)|[\\p{L}-]+)){0,3}?\\s+)(${NOUNS}|leaves|loaves)(e?s)?(?![\\p{L}-])(?!\\s+(?:white|yolk|bell|pepper|juice|zest|leaf|leaves|clove|noodle|peel|breast|thigh|powder|slice|paste|sauce)s?\\b)`, 'iu');

/** "1 egg" doubled is "2 eggs". */
function fixPlural(rest, n) {
  if (/^\s+(?:x|×|\d)/.test(rest)) return rest;
  if (n > 0.99 && /^\s+of an?\s/i.test(rest)) return fixPlural(rest.replace(/^\s+of an?\b/i, ''), n); // "1/2 of an onion"
  return rest.replace(NOUN, (all, lead, noun) => {
    if (/\b(?:of|or|and|with|for|in|to)\b/i.test(lead)) return all;
    const one = noun.toLowerCase() === 'leaves' ? 'leaf' : noun.toLowerCase() === 'loaves' ? 'loaf' : noun;
    if (n <= 1.01) return lead + one;
    if (/^(leaf|loaf)$/i.test(one)) return `${lead}${one.slice(0, -1)}ves`;
    return lead + one + (/(ch|sh|x|tomato|potato)$/i.test(one) ? 'es' : 's');
  });
}

const WORD_NUMBERS = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, twelve: 12, half: '1/2' };

/** Whether a number in the middle of a line is a size, temperature, ratio or price rather than an amount. */
function isSize(before, after, joiner, unit) {
  if (/[$#]\s*$|\d[/.]$|\b(?:x|×|into|notes?|step|no\.|size|every)\s*$/i.test(before)) return true;
  if (/^\s*(?:%|°|º|˚|degrees|[FC]\b|\/\s*\d+(?!\s?[a-z]))/.test(after) && !unit) return true;
  if (new RegExp(`^\\s*-?\\s*(?:${LENGTH})(?![\\p{L}])`, 'iu').test(after) && !unit) return true;
  if (unit && /-/.test(joiner)) return true; // "14-ounce"
  if (unit && /^\.?\s*(?:each|apiece)\b/i.test(after)) return true;
  // "(15 oz / 425 g) cans", "16 oz box"
  return !!unit && new RegExp(`^\\.?(?:\\s*/\\s*[\\d.]+\\s*(?:${UNIT}))?\\s*\\)?\\s*(?:${CONTAINER})\\b`, 'i').test(after);
}

/** An ingredient line with its amounts multiplied. Lines without an amount come back as they are. */
export function scaleLine(line, factor) {
  if (factor === 1) return line;
  const text = line.replace(/^(\s*)(one|two|three|four|five|six|seven|eight|nine|ten|twelve|half)\s+(an?\s+)?(?=\S)/i, (all, pad, w, a) => (a && !/half/i.test(w) ? all : `${pad}${WORD_NUMBERS[w.toLowerCase()]} `));
  let out = '';
  let at = 0;
  let first = true;
  for (const m of text.matchAll(AMOUNT)) {
    if (m.index < at) continue;
    const [all, a, link, b, joiner = '', unit] = m;
    const before = text.slice(0, m.index);
    const after = text.slice(m.index + all.length);
    const leading = first && /^\s*(?:about|approximately|roughly|scant|heaping|~)?\s*$/i.test(before);
    first = false;
    if (/[\p{L}\d]$/u.test(before) && !/\bx$/i.test(before)) continue;
    if (isSize(before, after, joiner, unit)) {
      // "15 oz can" doubled is two of them, not a bigger can. "2% milk" has no count to change.
      if (leading && b && /^\s*-\s*$/.test(link) && toNumber(b) > toNumber(a) * 3) { // "2 - 15 oz cans"
        out += `${text.slice(at, m.index)}${formatNumber(toNumber(a) * factor)}${all.slice(a.length)}`;
        at = m.index + all.length;
      } else if (leading && !/^\s*(?:%|°|º|˚|degrees|[FC]\b)/.test(after)) {
        out += `${text.slice(at, m.index)}${formatNumber(factor)} × ${all}`;
        at = m.index + all.length;
      }
      continue;
    }
    // A bare number inside the line is only an amount in "juice of 2 limes", "(about 54 cookies)", "or 2 cloves".
    if (!leading && !unit && (!/(?:\b(?:of|or|about|plus|and)\s+|\(\s*|\+\s*|\/\s*)$/i.test(before) || !/^\s+[\p{L}\d]/u.test(after))) continue;

    const low = toNumber(a) * factor;
    const metric = isMetric(unit);
    let text2;
    let top = low;
    if (b) {
      top = toNumber(b) * factor;
      text2 = `${formatNumber(low, metric)}${link}${formatNumber(top, metric)}${unit ? joiner + pluralUnit(unit, top) : ''}`;
    } else {
      const [n, u] = handier(low, unit);
      top = n;
      text2 = `${formatNumber(n, metric)}${u ? (joiner || (u === unit ? '' : ' ')) + pluralUnit(u, n) : ''}`;
    }
    out += text.slice(at, m.index) + text2;
    at = m.index + all.length;
    if (!unit) {
      const rest = text.slice(at);
      const next = rest.search(/[\d¼½¾⅓⅔⅛]/);
      // Up to the next number, but looking past "(15 oz)" so its "can" becomes "cans".
      const sized = /^\s*\([^)]*\)[^\d]*/.exec(rest);
      const piece = sized ? sized[0] : next < 0 ? rest : rest.slice(0, next);
      out += fixPlural(piece, top);
      at += piece.length;
    }
  }
  return at ? out + text.slice(at) : line;
}

/** "12 cookies" → "24 cookies". The first number only, and never "1 9-inch cake" → 18-inch. */
export function scaleServings(servings, factor) {
  if (factor === 1 || !servings) return servings;
  const m = new RegExp(`(${NUMBER})(?:(\\s*(?:-|–|—|to)\\s*)(${NUMBER}))?(?!\\s*-?\\s*(?:${LENGTH})(?![\\p{L}]))`, 'iu').exec(servings);
  if (!m) return servings;
  const n = toNumber(m[3] || m[1]) * factor;
  const amount = formatNumber(toNumber(m[1]) * factor) + (m[3] ? m[2] + formatNumber(n) : '');
  const rest = servings.slice(m.index + m[0].length).replace(/^(\s+)(\p{L}+)/u, (all, gap, w) => {
    if (LONG_UNIT.test(w)) return gap + pluralUnit(w, n);
    return fixPlural(all, n);
  });
  return servings.slice(0, m.index) + amount + rest;
}

const SIZE_OF = { ...TSP, ounce: 28.35, oz: 28.35, pound: 453.6, lb: 453.6, gram: 1, g: 1, kilogram: 1000, kg: 1000, ml: 0.2029, milliliter: 0.2029, liter: 202.9, litre: 202.9, l: 202.9 };
const kindOf = (unit) => (!unit ? 'count' : /^(ounce|oz|pound|lb|gram|g|kilogram|kg)$/.test(unit) ? 'weight' : 'volume');

/** The first amount in a line, in a size that can be compared: { kind, amount }. */
function measure(text) {
  const [m] = text.matchAll(AMOUNT); // not exec(), which would leave its place behind in the shared pattern
  if (!m || !/^\s*(?:juice of\s*)?$/i.test(text.slice(0, m.index))) return null;
  const unit = single(m[5]);
  if (unit && !SIZE_OF[unit]) return null;
  return { kind: kindOf(unit), amount: toNumber(m[3] || m[1]) * (SIZE_OF[unit] || 1) };
}

/**
 * The amounts in a step to replace, as [{ start, end, text }]. Only ones that are clearly a share of an ingredient:
 * right before its mention, and no more than the list has. "2 tablespoons of filling on each" stays.
 */
export function scaleStep(step, mentions, factor) {
  if (factor === 1) return [];
  const edits = [];
  let from = 0;
  // How much of an ingredient the list has that this amount is: 1 is all of it, 0 is can't tell.
  const shareOf = (amount, ingredients) => {
    const here = measure(amount);
    if (!here) return 0;
    return Math.max(0, ...ingredients.map(({ text }) => {
      const whole = measure(text);
      if (!whole || whole.kind !== here.kind) return 0;
      const share = here.amount / whole.amount;
      if (near(share, 1)) return 1;
      return here.kind === 'count' || share > 1 ? 0 : share;
    }));
  };
  for (const { start, end, ingredients } of mentions) {
    // "soy sauce (2 tablespoons)"
    const inside = /^\s*\(([^()]*)\)/.exec(step.slice(end));
    const whole = inside && shareOf(inside[1], ingredients);
    if (whole) {
      const at = end + inside[0].indexOf('(') + 1;
      edits.push({ start: at, end: at + inside[1].length, text: scaleLine(inside[1], factor) });
    }
    const lead = step.slice(from, start);
    const m = [...lead.matchAll(AMOUNT)].filter((x) => !/[\p{L}\d/.]$/u.test(lead.slice(0, x.index))).find((x) => /^\.?\s*(?:\([^)]*\)\s*)?(?:[\p{L}'’-]+\s+){0,4}$/u.test(lead.slice(x.index + x[0].length)));
    // "curry leaves (or 1 bay leaf)", when the list says "(or 1 bay leaf)" too
    const aside = /^[^.;()]{0,20}\(([^()]*)\)/.exec(step.slice(end));
    const [part] = aside && !whole ? aside[1].matchAll(AMOUNT) : [];
    const word = part && /^\s*[\p{L}]*/u.exec(aside[1].slice(part.index + part[0].length))[0];
    if (part && /^(?:or|about)?\s*$/i.test(aside[1].slice(0, part.index)) && ingredients.some((x) => x.text.replace(/^[^(]*/, '').includes(part[0] + word))) {
      const begin = end + aside[0].indexOf('(') + 1 + part.index;
      edits.push({ start: begin, end: begin + part[0].length, text: scaleLine(part[0], factor) });
    }
    const at = from;
    from = end;
    if (!m) continue;
    const gap = lead.slice(m.index + m[0].length);
    if (/\b(?:and|or|then|into|inch|cm|minutes?|mins?|seconds?|hours?|hrs?|times?|degrees|batch(?:es)?)\b/i.test(gap)) continue;
    if (isSize(lead.slice(0, m.index), gap, m[4] || '', m[5])) continue;
    const sentence = step.slice(step.slice(0, start).search(/[^.;]*$/), end) + (/^[^.;]*/.exec(step.slice(end)) || [''])[0];
    // "1/2 cup + 1 tablespoon" goes together.
    const sum = new RegExp(`${NUMBER}\\s*(?:${UNIT})\\s*(?:\\+|plus)\\s*$`, 'iu').exec(lead.slice(0, m.index));
    const begin = sum ? sum.index : m.index;
    const share = shareOf(lead.slice(begin, m.index + m[0].length), ingredients);
    // A small part of the whole, or one for "each", is likely per piece and stays the same however many you make.
    // "the juice of 1 lime" out of 2
    if (!share && /juice of\s*$/i.test(lead.slice(0, m.index)) && ingredients.some((x) => measure(x.text)?.kind === 'count' && measure(x.text).amount >= measure(m[0])?.amount)) {
      edits.push({ start: at + m.index, end: start, text: scaleLine(lead.slice(m.index), factor) });
      continue;
    }
    if (!share || (share < 1 && (share < 0.24 && !/divided|remaining/i.test(gap + ingredients.map((x) => x.text).join()) || /\b(?:each|every|per|apiece|at a time)\b/i.test(sentence)))) continue;
    edits.push({ start: at + begin, end: start, text: scaleLine(lead.slice(begin), factor) });
  }
  return edits.sort((a, b) => a.start - b.start);
}
