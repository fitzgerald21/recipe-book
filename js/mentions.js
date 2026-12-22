// Finds where a recipe's steps mention its ingredients, so they can be tapped to see the amount.
// Worked out from the text each time a recipe is shown, so it covers every recipe and nothing is stored.
// The word lists were tuned on about 90 real recipes; tests/mentions.test.mjs holds the cases that came up.

const words = (s) => new Set(s.trim().split(/\s+/));

// Amounts, sizes and preparation: never part of an ingredient's name.
const SKIP = words(`
  a an the of or and to in on with not into about approximately some few more extra plus each per your favorite good quality optional such as
  cup c tablespoon tbsp tbsps tbs tbl teaspoon tsp tsps ounce oz ozs fluid fl pound lb lbs gram g kilogram kg mg milliliter ml liter litre l
  quart qt pint pt gallon gal inch cm mm stick clove can jar package pkg packet envelope box bag bottle container carton tin block batch recipe
  bunch sprig stalk head slice piece pinch dash splash drizzle handful scoop knob strip sheet dozen half quarter third whole
  small medium large big jumbo heaping heavy-duty scant level rounded packed lightly firmly loosely very thinly thickly finely coarsely roughly freshly
  fresh frozen dried dry canned raw cooked uncooked ripe cold warm hot boiling lukewarm chilled room temperature softened melted
  chopped diced minced sliced grated shredded crushed ground peeled cubed crumbled beaten toasted roasted cracked sifted drained
  rinsed trimmed halved quartered pitted seeded cored juiced zested mashed divided boneless skinless skin bone lean organic mild
  unsalted salted sweetened unsweetened granulated purpose all kosher plain reduced low full fat free sodium nonfat petite broken as needed see note notes squeeze
`);
// Say nothing alone: "white or black pepper" must not make "white" a name.
const ADJECTIVE = words('semi white black red green yellow brown dark light golden sweet hot smoked spicy flaky fine coarse hard thick thin pure real natural virgin extra neutral cooking');
// The word before these can stand in for the whole ("vanilla" for "vanilla extract", "basil" for "basil leaves").
const PART = words('extract breast thigh drumstick wing fillet filet leaf seed cheese chip floret spray juice zest puff ring twist flake wedge root pod');
// ...and these parts can stand alone too ("slice each breast").
const PART_ALONE = words('breast thigh drumstick wing fillet filet chip');
// Named with "powder" to tell them from the fresh kind; for others ("cumin powder") the name alone will do.
const POWDERED = words('garlic onion chili baking milk tomato lemon mustard');
// Need the word before as well: "tomato paste" is neither "tomato" nor "paste".
const PAIR = words('sauce paste powder mix mixture seasoning syrup water');
// Meat is called by its animal whatever the cut ("beef" for "beef chuck roast")...
const MEAT = words('beef chicken pork turkey lamb duck veal ham bacon sausage salmon tuna cod shrimp prawn tofu');
// ...but not once it has become one of these.
const NOT_MEAT = words('stock broth bouillon fat sauce paste powder seasoning gravy drippings');
// Distinctive enough to stand for the whole name from any position.
const DISTINCT = words('panko cayenne dijon sriracha worcestershire hoisin poblano jalapeno jalapeño serrano habanero chipotle caramel cocoa coffee espresso krispy pretzel romaine soy');
// What a step may call an ingredient whose own name doesn't say it: "drain the pasta" for spaghetti.
const KINDS = {
  cheese: words('cheddar parmesan parmigiano mozzarella gruyere gruyère fontina provolone gouda swiss monterey jack colby feta cotija romano pecorino asiago brie halloumi ricotta cheese'),
  pasta: words('spaghetti penne rigatoni linguine fettuccine macaroni rotini fusilli farfalle orzo ziti tagliatelle lasagna'),
  bread: words('baguette brioche challah sourdough ciabatta'),
  fish: words('salmon cod tilapia halibut tuna trout snapper mahi'),
};
// Different things from their last word, so every word is needed.
const WHOLE_NAME = ['cream cheese', 'baking soda', 'peanut butter', 'almond butter', 'apple butter', 'cocoa butter', 'cream tartar', 'ice cream'].map((n) => n.split(' '));
// After an ingredient, these make it something else: "corn chips", "butter knife", "chicken stock".
const BECOMES = words('chip knife rice cracker cooker paper press glaze powder stock broth bouillon sauce paste extract vinegar oil noodle flake');
const SAME = {
  chile: 'chili', chilli: 'chili', chilly: 'chili', chily: 'chili', mayo: 'mayonnaise', scallion: 'green onion', confectioner: 'powdered', icing: 'powdered', garbanzo: 'chickpea', barbecue: 'bbq',
};

function stem(word) {
  let w = word.toLowerCase();
  if (w === 'leaves') w = 'leaf';
  else if (w === 'halves') w = 'half';
  else if (w.length >= 4 && !/(ss|us|is)$/.test(w)) {
    if (/ies$/.test(w) && w.length > 5) w = `${w.slice(0, -3)}y`;
    else if (/(oes|ches|shes|xes|sses)$/.test(w)) w = w.slice(0, -2);
    else w = w.replace(/s$/, '');
  }
  if (/ie$/.test(w) && w.length > 4) w = `${w.slice(0, -2)}y`; // so "cookie" and "cookies" agree
  return SAME[w] || w;
}

/** Words with their positions. Pepper the vegetable becomes "capsicum" to keep it apart from pepper the spice. */
function tokenize(text) {
  const tokens = [];
  for (const m of text.matchAll(/\p{L}+/gu)) {
    const raw = m[0].toLowerCase();
    let word = stem(raw);
    const before = tokens.at(-1);
    if (raw === 'pepper' && before?.word === 'cayenne') { before.end = m.index + m[0].length; continue; }
    if (raw === 'peppers' || (raw === 'pepper' && before && /^(bell|red|green|yellow|orange|sweet|pointed|poblano|serrano|chili|banana|each)$/.test(before.word))) word = 'capsicum';
    for (const w of word.split(' ')) tokens.push({ word: w, raw, start: m.index, end: m.index + m[0].length });
  }
  return tokens;
}

function nameWords(text) {
  const all = tokenize(text).map((t) => t.word);
  const name = all.filter((w, i) => (!SKIP.has(w) || (w === 'fat' && i && i === all.length - 1)) && !(w === 'rib' && /celery/i.test(text)));
  return name.every((w) => ADJECTIVE.has(w)) ? [] : name;
}

/** The names an ingredient line goes by: "Salt and black pepper, to taste" gives [["salt"], ["black", "pepper"]]. */
function namesOf(line) {
  const bare = line.replace(/\([^)]*\)?/g, ' ');
  const split = (part) => {
    const names = part.split(/\s(?:and|or)\s|&|\//i).map(nameWords);
    const last = names.at(-1);
    return names
      // "chicken or vegetable stock" is two stocks, "avocado or olive oil" two oils.
      .map((n) => (n.length === 1 && last.length > 1 && /^(stock|broth|oil)$/.test(last.at(-1)) && /^(chicken|beef|vegetable|turkey|olive|avocado|canola|vegetable|sunflower|coconut|peanut)$/.test(n[0]) ? [...n, last.at(-1)] : n))
      .filter((n) => n.length);
  };
  const list = /^[^:,]{3,30}:(.+)$/.exec(bare); // "Toppings: sour cream, cilantro"
  if (list) return list[1].split(',').flatMap(split);
  // Everything from "plus more", "for serving", "with skin on"... is not the name. Kept only when no name comes
  // before it: "1/2 cup plus 2 tablespoons flour".
  const cut = bare.replace(/\s(?:plus|for|such as|at|to taste|cut|if|in|with|mixed|from|as|see)\b.*$/i, ' ');
  for (const text of [cut, bare]) {
    // The first part with a name in it, since "boneless, skinless chicken thighs" starts with none.
    for (const part of text.split(/[,;+]|\s?[-–—]\s/)) {
      const names = split(part);
      if (names.length) return names;
    }
  }
  return /\bcloves\b/i.test(line) ? [['clove']] : []; // the spice, once "3 cloves garlic" is ruled out
}

/** How well the words found together stand for an ingredient: 0 is not at all. */
function match(found, name) {
  const last = name.at(-1);
  const has = (w) => found.has(w);
  const matched = name.filter(has).length;
  const full = matched === new Set(name).size;
  const others = name.slice(0, -1);
  const score = matched + (full ? 0.5 : 0);
  if (full) return score;
  if (others.concat(last).some((w) => has(w) && DISTINCT.has(w))) return score;
  if (!NOT_MEAT.has(last) && name.some((w) => has(w) && MEAT.has(w))) return score;
  const whole = WHOLE_NAME.find((n) => n.every((w) => name.includes(w)));
  if (whole) return whole.every(has) ? score : 0;
  if (last === 'powder' && !others.some((w) => POWDERED.has(w))) return others.some((w) => has(w) && !ADJECTIVE.has(w)) ? score : 0;
  if (PAIR.has(last)) return has(last) && others.some(has) ? score : 0;
  if (PART.has(last)) return others.some((w) => has(w) && !ADJECTIVE.has(w)) || (has(last) && PART_ALONE.has(last)) ? score : 0;
  return has(last) ? score : 0;
}

const AMOUNT = '(\\d[\\d\\s/.]*?)\\s*(cup|tablespoon|tbsp|teaspoon|tsp|oz|ounce|lb|pound|kg|g|ml)s?\\b';
const plainFractions = (text) => text.replace(/[¼½¾⅓⅔⅛⅜⅝⅞]/g, (c) => ` ${c.normalize('NFKC').replace('⁄', '/')}`).trim();
function amountIn(text, pattern) {
  const m = new RegExp(pattern, 'i').exec(plainFractions(text));
  return m && `${m[1].trim()} ${m[2].toLowerCase()}`.replace('tablespoon', 'tbsp').replace('teaspoon', 'tsp').replace('ounce', 'oz').replace('pound', 'lb');
}
const amountBefore = (text) => amountIn(text, `${AMOUNT}[^\\d]*$`);
const firstAmount = (line) => amountIn(line, `^${AMOUNT}`);

/** "Cream the butter" and "Roast for 20 minutes" are actions, not ingredients. */
function isVerb(token, before, after) {
  if (!/^(cream|roast|butter|flour|salt|oil|water)$/.test(token.word)) return false;
  if (token.word === 'cream' && /^\s+(?:cheese|of)\b/i.test(after)) return false;
  const start = /(?:^|[.;:!]\s*)$/.test(before);
  if (start && (token.word === 'cream' || /^\s+(?:the|a|your|for|until|uncovered|together|in|at|\d)/i.test(after))) return true;
  return /^\s+(?:the|your|together)\b/i.test(after) && !/\b(?:the|of|with|add|\d)\s+(?:\p{L}+\s+)?$/iu.test(before);
}

const groupWords = (name) => tokenize(name).map((t) => t.word).filter((w) => !/^(the|for|and|of|optional|stuff)$/.test(w));

/** @returns a function (stepText, stepGroup) => [{ start, end, ingredients: [{ text, group }] }] in text order. */
export function mentionFinder(groups = []) {
  const parts = groups.map((g) => ({ name: groupWords(g.group || ''), ingredients: g.items.map((text) => ({ text, group: g.group || '' })) }));
  const entries = parts.flatMap((p) => p.ingredients.flatMap((ingredient) => namesOf(ingredient.text).map((name) => ({ name, ingredient }))));
  const hasSpicePepper = entries.some((e) => e.name.includes('pepper'));
  const hasCapsicum = entries.some((e) => e.name.includes('capsicum'));

  /** Of several equally good lines, the ones the step most likely means. */
  const narrow = (ingredients, step, start, stepGroup) => {
    let left = ingredients;
    const keep = (test) => { const kept = left.filter(test); if (kept.length) left = kept; };
    const here = groupWords(stepGroup);
    keep((x) => x.group.trim().toLowerCase() === stepGroup.trim().toLowerCase());
    if (here.length) keep((x) => groupWords(x.group).some((w) => here.includes(w)));
    if (left.length < 2) return left;
    const before = step.slice(0, start).split(/[,;.:()]\s|\band\b/).pop();
    const amount = amountBefore(before);
    if (amount) {
      keep((x) => firstAmount(x.text));
      keep((x) => firstAmount(x.text) === amount);
    }
    // "The melted butter" is the line that says melted.
    for (const w of (before.toLowerCase().match(/\p{L}+/gu) || []).slice(-2).reverse()) {
      if (/(ed$|^(cold|warm|fresh|whole|petite|light|dark)$)/.test(w)) keep((x) => new RegExp(`\\b${w}\\b`, 'i').test(x.text));
    }
    return left;
  };

  /** "The spice blend" or "all the sauce ingredients" stand for a whole part of the list. */
  const groupHits = (tokens, step, stepGroup) => {
    const hits = [];
    const add = (from, to, ingredients) => hits.push({ start: tokens[from].start, end: tokens[to].end, score: 10, ingredients });
    parts.forEach(({ name, ingredients }) => {
      // Not when it is named after an ingredient ("For the Brussels sprouts").
      if (!name.length || ingredients.length < 2 || entries.some((e) => name.every((w) => e.name.includes(w)))) return;
      tokens.forEach((t, i) => {
        if (t.word !== name.at(-1)) return;
        let from = i;
        let n = 1;
        while (n < name.length && from > 0 && tokens[from - 1].word === name.at(-1 - n) && /^[\s-]+$/.test(step.slice(tokens[from - 1].end, tokens[from].start))) { from--; n++; }
        const next = tokens[i + 1]?.word === 'ingredient';
        if (n >= 2 || next) add(from, next ? i + 1 : i, ingredients);
      });
    });
    const all = /\ball (?:of )?(?:the |of the )?ingredients\b/i.exec(step);
    if (all && !hits.length) {
      const own = parts.filter((p) => p.name.join(' ') === groupWords(stepGroup).join(' '));
      const from = own.length === 1 ? own[0] : parts.length === 1 ? parts[0] : null;
      // A long list without parts is probably several, and the step means just one of them.
      if (from && (from.name.length || from.ingredients.length <= 10)) hits.push({ start: all.index, end: all.index + all[0].length, score: 10, ingredients: from.ingredients });
    }
    return hits;
  };

  return (step, stepGroup = '') => {
    const tokens = tokenize(step);
    const gap = (a, b) => step.slice(a.end, b.start);
    // "Add the onion and pepper" is the vegetable, if there is one.
    if (hasCapsicum) tokens.forEach((t, i) => { if (t.word === 'pepper' && tokens[i - 1]?.word === 'and' && tokens[i - 2]?.word === 'onion') t.word = 'capsicum'; });
    if (!hasSpicePepper) {
      tokens.forEach((t, i) => { if (t.word === 'pepper' && !/^(salt|black|white|ground)$/.test(tokens[i - 1]?.word === 'and' ? tokens[i - 2]?.word : tokens[i - 1]?.word)) t.word = 'capsicum'; });
    }
    const usable = tokens.filter((t) => !isVerb(t, step.slice(0, t.start), step.slice(t.end)));

    const hits = [];
    for (const { name, ingredient } of entries) {
      for (let i = 0; i < usable.length; i++) {
        if (!name.includes(usable[i].word)) continue;
        let j = i;
        while (j + 1 < usable.length && name.includes(usable[j + 1].word)
          && /^(?:['’]?[\s-]*|\s+of\s+)$/.test(gap(usable[j], usable[j + 1]))) j++;
        const next = usable[j + 1];
        const becomes = next && BECOMES.has(next.word) && /^[\s-]+$/.test(gap(usable[j], next));
        const score = becomes ? 0 : match(new Set(usable.slice(i, j + 1).map((t) => t.word)), name);
        // More words matched is better; a complete name beats part of a longer one ("sugar" over "brown sugar").
        if (score) hits.push({ start: usable[i].start, end: usable[j].end, score, ingredients: [ingredient] });
        i = j;
      }
      // Any cheese answers to "cheese", if nothing matches better.
      for (const [kind, members] of Object.entries(KINDS)) {
        if (!members.has(name.at(-1)) && !(name.some((w) => members.has(w)) && kind === 'cheese')) continue;
        if (name.includes('cream') && name.includes('cheese')) continue;
        for (const t of usable) if (t.word === kind) hits.push({ start: t.start, end: t.end, score: 0.4, ingredients: [ingredient] });
      }
      // "The sugars" are the brown and the white together.
      if (name.at(-1) === 'sugar' && !name.includes('powdered')) {
        for (const t of usable) if (t.raw === 'sugars') hits.push({ start: t.start, end: t.end, score: 1.6, ingredients: [ingredient] });
      }
    }
    hits.push(...groupHits(tokens, step, stepGroup));
    hits.sort((a, b) => b.score - a.score || a.start - b.start);

    const picked = [];
    for (const h of hits) {
      const clash = picked.find((p) => h.start < p.end && h.end > p.start);
      if (!clash) picked.push({ ...h, ingredients: [...h.ingredients] });
      // Equally good matches are all shown: "sugar" when the list has brown and powdered.
      else if (clash.start === h.start && clash.end === h.end && clash.score === h.score) {
        for (const x of h.ingredients) if (!clash.ingredients.some((y) => y.text === x.text && y.group === x.group)) clash.ingredients.push(x);
      }
    }
    return picked.sort((a, b) => a.start - b.start)
      .map(({ start, end, score, ingredients }) => ({ start, end, ingredients: score === 10 ? ingredients : narrow(ingredients, step, start, stepGroup) }));
  };
}
