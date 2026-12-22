// Run with: node tests/scale.test.mjs
import { readFileSync } from 'node:fs';

const load = (file) => import(`data:text/javascript;base64,${Buffer.from(readFileSync(new URL(`../js/${file}`, import.meta.url), 'utf8')).toString('base64')}`);
const { scaleLine, scaleServings, scaleStep } = await load('scale.js');
const { mentionFinder } = await load('mentions.js');

let failed = 0;
let count = 0;
const check = (what, got, want) => { count++; if (got !== want) { failed++; console.log(`FAIL ${what}\n  got  ${got}\n  want ${want}`); } };
const line = (text, factor, want) => check(`${text} x${factor}`, scaleLine(text, factor), want);
const step = (list, text, factor, want) => check(`${text} x${factor}`, scaleStep(text, mentionFinder([{ group: '', items: list }])(text), factor)
  .reduceRight((s, x) => s.slice(0, x.start) + x.text + s.slice(x.end), text), want);

line('1 1/2 cups flour', 2, '3 cups flour');
line('1-1/2 cups flour', 2, '3 cups flour');
line('1½ cups flour', 2, '3 cups flour');
line('1 and 1/2 cups (270g) chips', 2, '3 cups (540g) chips');
line('1/4 cup milk', 0.5, '2 tablespoons milk');
line('2 tbsp butter', 2, '1/4 cup butter');
line('1 tablespoon oil', 0.5, '1 1/2 teaspoons oil');
line('1/3 cup sugar', 3, '1 cup sugar');
line('2-3 tablespoons lime juice (about 1 large lime)', 2, '4-6 tablespoons lime juice (about 2 large limes)');
line('1 to 1 1/2 tablespoons ghee', 2, '2 to 3 tablespoons ghee');
line('1 egg', 2, '2 eggs');
line('2 large eggs', 0.5, '1 large egg');
line('1 large egg white', 2, '2 large egg whites');
line('4 to 5 curry leaves (or 1 bay leaf)', 2, '8 to 10 curry leaves (or 2 bay leaves)');
line('1 heaping tablespoon chipotle paste', 2, '2 heaping tablespoons chipotle paste');
line('1/2 of a small onion', 2, '1 small onion');
line('1 small white onion, diced', 2, '2 small white onions, diced');
line('juice of 2 limes', 2, 'juice of 4 limes');
line('One onion, diced', 2, '2 onions, diced');
line('2.5 kg / 5 lb pork belly', 2, '5 kg / 10 lb pork belly');
line('1/2 cup + 1 Tablespoon (195g/135ml) condensed milk', 2, '1 cup + 2 Tablespoons (390g/270ml) condensed milk');
// Sizes stay
line('15 oz can black beans', 2, '2 × 15 oz can black beans');
line('1 (15 oz / 425 g) can black beans', 2, '2 (15 oz / 425 g) cans black beans');
line('2 - 15 oz cans kidney beans', 2, '4 - 15 oz cans kidney beans');
line('2 x 145g cans tuna', 2, '4 x 145g cans tuna');
line('6-8 8-inch flour tortillas', 2, '12-16 8-inch flour tortillas');
line('3 lbs ribs, cut into 1 to 1.5-inch pieces', 2, '6 lbs ribs, cut into 1 to 1.5-inch pieces');
line('1 pound ground beef (90/10 or 93/7)', 2, '2 pounds ground beef (90/10 or 93/7)');
line('1 cup water (about 110 F)', 2, '2 cups water (about 110 F)');
line('6 cups milk (skim, 1%, or 2%)', 2, '12 cups milk (skim, 1%, or 2%)');
line('2 salmon fillets (about 6 oz each)', 2, '4 salmon fillets (about 6 oz each)');
line('2 cm / 4/5 in piece of ginger', 2, '2 × 2 cm / 4/5 in piece of ginger');
line('Salt to taste', 2, 'Salt to taste');
// The same line twice gives the same answer
line('1/2 onion, sliced', 2, '1 onion, sliced');
line('1/2 onion, sliced', 2, '1 onion, sliced');

check('servings', scaleServings('4-6 servings', 2), '8-12 servings');
check('servings', scaleServings('1 loaf', 2), '2 loaves');
check('servings', scaleServings('Serves 4', 0.5), 'Serves 2');

step(['1/2 cup butter, divided', '2 tsp salt'], 'Melt 2 tablespoons butter for 5 minutes at 350°F, add 1 tsp salt.', 2, 'Melt 1/4 cup butter for 5 minutes at 350°F, add 2 tsp salt.');
step(['2 tablespoons soy sauce'], 'Add the soy sauce (2 tablespoons).', 2, 'Add the soy sauce (1/4 cup).');
step(['6 eggs'], 'Beat 6 eggs in a 9x13 pan.', 2, 'Beat 12 eggs in a 9x13 pan.');
step(['1/2 cup + 1 Tablespoon condensed milk'], 'Warm 1/2 cup + 1 Tablespoon condensed milk.', 2, 'Warm 1 cup + 2 Tablespoons condensed milk.');
step(['2 limes'], 'Add the juice of 1 lime.', 2, 'Add the juice of 2 lime.');
step(['4 to 5 curry leaves (or 1 bay leaf)'], 'Add 4 to 5 curry leaves (or 1 bay leaf).', 2, 'Add 8 to 10 curry leaves (or 2 bay leaf).');
step(['1/2 cup (1 medium) tomatoes'], 'Chop 1/2 cup tomatoes (1 medium, deseeded).', 2, 'Chop 1 cup tomatoes (2 medium, deseeded).');
// All of it scales even next to "each"; a bit for each piece doesn't.
step(['1 cup flour'], 'Sift 1 cup flour, folding between each addition.', 2, 'Sift 2 cups flour, folding between each addition.');
step(['3 cups shredded cheese'], 'Sprinkle with 1/3 cup cheese and roll up.', 2, 'Sprinkle with 1/3 cup cheese and roll up.');
step(['1 cup salsa'], 'Put 1/2 cup salsa on each plate.', 2, 'Put 1/2 cup salsa on each plate.');

console.log(failed ? `${failed} of ${count} failed` : `All ${count} passed`);
process.exit(failed ? 1 : 0);
