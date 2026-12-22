// Finds where a recipe's steps mention its ingredients, so they can be tapped to see the amount.
// Worked out from the text each time a recipe is shown, so it covers every recipe and nothing is stored.

const words = (s) => new Set(s.trim().split(/\s+/));

// Amounts, sizes and preparation: never part of an ingredient's name.
const SKIP = words(`
  a an the of or and to in with about approximately some few more extra plus each per your favorite good quality optional
  cup c tablespoon tbsp tbs tbl teaspoon tsp ounce oz fluid fl pound lb gram g kilogram kg mg milliliter ml liter litre l
  quart qt pint pt gallon gal inch cm stick clove can jar package pkg packet envelope box bag bottle container carton tin
  bunch sprig stalk rib head slice piece pinch dash splash drizzle handful scoop knob strip sheet dozen half quarter third whole
  small medium large big jumbo heaping scant level rounded packed lightly firmly loosely thinly thickly finely coarsely roughly freshly
  fresh frozen dried dry canned raw cooked uncooked ripe cold warm hot boiling lukewarm chilled room temperature softened melted
  chopped diced minced sliced grated shredded crushed ground peeled cubed crumbled beaten toasted roasted cracked sifted drained
  rinsed trimmed halved quartered pitted seeded cored juiced zested mashed divided boneless skinless skin-on bone-in lean organic
  unsalted salted sweetened unsweetened granulated purpose all kosher plain reduced low fat free sodium nonfat
`);
// Too vague to stand for an ingredient alone ("simmer the sauce"); the word before it can ("vanilla" for "vanilla extract").
const VAGUE = words('sauce extract powder paste mix mixture seasoning breast thigh drumstick wing fillet filet leaf seed cheese chip floret spray syrup juice zest');
// Different things from their parts, so every word is needed.
const WHOLE_NAME = [
  'baking powder', 'baking soda', 'cream cheese', 'garlic powder', 'onion powder', 'chili powder', 'tomato paste', 'tomato sauce',
  'peanut butter', 'almond butter', 'apple butter', 'lemon zest', 'lime zest', 'orange zest', 'baking mix', 'pancake mix', 'cooking spray', 'cream of tartar', 'ice cream',
].map((n) => n.split(' ').filter((w) => !SKIP.has(w)));

function stem(word) {
  const w = word.toLowerCase();
  if (w.length < 4 || /(ss|us|is)$/.test(w)) return w;
  if (w === 'leaves') return 'leaf';
  if (w === 'halves') return 'half';
  if (/ies$/.test(w) && w.length > 5) return `${w.slice(0, -3)}y`;
  if (/(oes|ches|shes|xes|sses)$/.test(w)) return w.slice(0, -2);
  return w.replace(/s$/, '');
}

const nameWords = (s) => (s.match(/\p{L}+/gu) || []).map(stem).filter((w) => !SKIP.has(w));

/** The names an ingredient line goes by: "Salt and black pepper, to taste" gives [["salt"], ["black", "pepper"]]. */
function namesOf(line) {
  const text = line
    .replace(/\([^)]*\)?/g, ' ')
    .replace(/\s(?:plus|for|such as|at room|to taste|cut into|if)\s.*$/i, ' ');
  // The first part with a name in it, since "boneless, skinless chicken thighs" starts with none.
  for (const part of text.split(/[,;]|\s[-–—]\s/)) {
    const names = part.split(/\s(?:and|or)\s|&|\//i).map(nameWords).filter((n) => n.length);
    if (names.length) return names;
  }
  const clove = /\bcloves?\b/i.test(line); // the spice, once "3 cloves garlic" is ruled out
  return clove ? [['clove']] : [];
}

function isMention(found, name) {
  const has = (w) => found.has(w);
  if (WHOLE_NAME.some((whole) => whole.length === name.length && whole.every((w) => name.includes(w)))) return name.every(has);
  const last = name[name.length - 1];
  if (!VAGUE.has(last)) return has(last);
  return name.length === 1 ? has(last) : name.slice(0, -1).some(has);
}

/** @returns a function (stepText, stepGroup) => [{ start, end, ingredients: [{ text, group }] }] in text order. */
export function mentionFinder(groups = []) {
  const sameGroup = (a, b) => a.trim().toLowerCase() === b.trim().toLowerCase();
  const entries = groups.flatMap((g) => g.items.flatMap((text) => namesOf(text).map((name) => ({ name, ingredient: { text, group: g.group || '' } }))));

  return (step, stepGroup = '') => {
    const tokens = [...step.matchAll(/\p{L}+/gu)].map((m) => ({ word: stem(m[0]), start: m.index, end: m.index + m[0].length }));
    // "Cream the butter" is an action, not an ingredient.
    const usable = tokens.filter((t, i) => !(t.word === 'cream' && (i === 0 || /[.;:]\s*$/.test(step.slice(0, t.start)) || /^\s+(?:the|together)\b/i.test(step.slice(t.end)))
      && !/^\s+(?:cheese|of)\b/i.test(step.slice(t.end))));

    const hits = [];
    for (const { name, ingredient } of entries) {
      for (let i = 0; i < usable.length; i++) {
        if (!name.includes(usable[i].word)) continue;
        let j = i;
        while (j + 1 < usable.length && name.includes(usable[j + 1].word)
          && /^(?:[\s-]+|\s+of\s+)$/.test(step.slice(usable[j].end, usable[j + 1].start))) j++;
        const found = new Set(usable.slice(i, j + 1).map((t) => t.word));
        if (isMention(found, name)) {
          // More words matched is better; a complete name beats part of a longer one ("sugar" over "brown sugar").
          const score = found.size + (name.every((w) => found.has(w)) ? 0.5 : 0);
          hits.push({ start: usable[i].start, end: usable[j].end, score, ingredient });
        }
        i = j;
      }
    }
    hits.sort((a, b) => b.score - a.score || a.start - b.start);

    const picked = [];
    for (const h of hits) {
      const clash = picked.find((p) => h.start < p.end && h.end > p.start);
      if (!clash) picked.push({ start: h.start, end: h.end, score: h.score, ingredients: [h.ingredient] });
      // Equally good matches are all shown: "sugar" when the list has brown and powdered.
      else if (clash.start === h.start && clash.end === h.end && clash.score === h.score && !clash.ingredients.includes(h.ingredient)) clash.ingredients.push(h.ingredient);
    }
    return picked.sort((a, b) => a.start - b.start).map(({ start, end, ingredients }) => {
      const here = stepGroup ? ingredients.filter((x) => sameGroup(x.group, stepGroup)) : [];
      return { start, end, ingredients: here.length ? here : ingredients };
    });
  };
}
