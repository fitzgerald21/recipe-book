// Run with: node tests/mentions.test.mjs
// Each case: ingredient lines (or groups), a step, and the mentions expected as "words=ingredient numbers".
import { readFileSync } from 'node:fs';

const source = readFileSync(new URL('../js/mentions.js', import.meta.url), 'utf8');
const { mentionFinder } = await import(`data:text/javascript;base64,${Buffer.from(source).toString('base64')}`);

let failed = 0;
let count = 0;
function check(list, step, want, stepGroup = '') {
  const groups = typeof list[0] === 'string' ? [{ group: '', items: list }] : list;
  const all = groups.flatMap((g) => g.items.map((text) => `${g.group}|${text}`));
  const got = mentionFinder(groups)(step, stepGroup)
    .map((m) => `${step.slice(m.start, m.end)}=${m.ingredients.map((i) => all.indexOf(`${i.group}|${i.text}`)).join('+')}`).join(', ');
  count++;
  if (got !== want) { failed++; console.log(`FAIL ${step}\n  got  ${got}\n  want ${want}`); }
}

const cake=['2 1/4 cups all-purpose flour','1 tsp baking soda','1 cup (2 sticks) butter, softened','3/4 cup granulated sugar','3/4 cup packed brown sugar','1 tsp vanilla extract','2 large eggs','2 cups semi-sweet chocolate chips','1 tsp salt'];
check(cake,'Preheat oven and grease a baking sheet.','');
check(cake,'Whisk the flour, baking soda and salt.','flour=0, baking soda=1, salt=8');
check(cake,'Cream the butter, sugar, and brown sugar.','butter=2, sugar=3, brown sugar=4');
check(cake,'Beat in eggs and vanilla, then fold in chocolate chips.','eggs=6, vanilla=5, chocolate chips=7');
check(cake,'Bake until golden brown.','');
const d=['1 1/2 lb boneless, skinless chicken breasts','3 cloves garlic, minced','2 tbsp olive oil','1 cup chicken broth','1 (14 oz) can diced tomatoes','2 tbsp tomato paste','Salt and black pepper, to taste','1/2 cup heavy cream','1 yellow onion, chopped','4 oz cream cheese','2 tbsp soy sauce','1/4 cup fresh basil leaves','Juice of 1 lemon','1 tsp garlic powder'];
check(d,'Season chicken with salt, pepper and garlic powder.','chicken=0, salt=6, pepper=6, garlic powder=13');
check(d,'Heat oil; cook garlic cloves and onions.','oil=2, garlic=1, onions=8');
check(d,'Add chicken broth, tomatoes, and tomato paste. Simmer the sauce.','chicken broth=3, tomatoes=4, tomato paste=5');
check(d,'Stir in cream, cream cheese, soy sauce, basil and lemon juice.','cream=7, cream cheese=9, soy sauce=10, basil=11, lemon juice=12');
check(['1 cup light brown sugar','1 cup powdered sugar'],'Add the sugar.','sugar=0+1');
check([{group:'Cake',items:['1 cup butter']},{group:'Frosting',items:['1/2 cup butter']}],'Beat butter.','butter=1','Frosting');
check([{group:'Cake',items:['1 cup butter']},{group:'Frosting',items:['1/2 cup butter']}],'Beat butter.','butter=0+1','');
check(['1/2 tsp ground cloves','8 oz cheddar cheese, shredded','1 lb ground beef','2 tbsp jalapeño','1 cup water'],'Brown the ground beef, add cloves, cheddar, jalapeños and water.','beef=2, cloves=0, cheddar=1, jalapeños=3, water=4');
check([],'Mix.','');
check(['','1 cup'],'Mix a cup.','');

// From real recipes
check(['5 lb pork belly with skin on, not scored'], 'Place the pork on a rack on a tray.', 'pork=0');
check(['salt to taste'], 'Season to taste with salt.', 'salt=0');
check(['5 pounds bone-in beef short ribs', '2 celery ribs, diced'], 'Serve the short ribs with celery.', 'short ribs=0, celery=1');
check(['2 pointed peppers, sliced'], 'Add the peppers and plenty of salt and pepper.', 'peppers=0');
check(['1 green bell pepper', '1 tsp black pepper', '1/4 tsp cayenne pepper'], 'Add bell pepper, pepper and cayenne pepper.', 'bell pepper=0, pepper=1, cayenne pepper=2');
check(['1 onion', '1 red bell pepper', '1/2 tsp black pepper'], 'Add onion and pepper and soften.', 'onion=0, pepper=1');
check(['150g cheddar, grated', '4 oz cream cheese'], 'Scatter over the cheese, then the cream cheese.', 'cheese=0, cream cheese=1');
check(['4 pound beef chuck roast', '2 cups beef broth'], 'Sear the beef. Roast for 2 hours. Slice the roast.', 'beef=0, roast=0');
check(['1/2 cup plus 2 tablespoons all-purpose flour'], 'Sift the flour.', 'flour=0');
check(['3 tablespoons chopped fresh dill or 1 teaspoon dried dill'], 'Add dill.', 'dill=0');
check(['1 cup sugar', '1/4 cup sugar (for rolling)'], 'Roll in the remaining 1/4 cup sugar.', 'sugar=1');
check(['1/4 cup butter, softened', '2 tablespoons butter, melted'], 'Brush with the melted butter.', 'butter=1');
check(['1 cup brown sugar', '1/2 cup granulated sugar', '1 cup powdered sugar'], 'Beat in the sugars.', 'sugars=0+1');
check(["1/3 cup confectioners' sugar", '1 cup granulated sugar'], "Sift the confectioners' sugar.", "confectioners' sugar=0");
check(['1 cup butter', '1 cup corn', '2 limes'], 'Swirl with a butter knife. Serve with corn chips and lime rice.', '');
check(['1 teaspoon cumin powder', '1 tsp garlic powder'], 'Add cumin and garlic powder.', 'cumin=0, garlic powder=1');
check(['1 batch red enchilada sauce'], 'Roll up the enchiladas and add the enchilada sauce.', 'enchilada sauce=0');
check(['200g spaghetti', '2 cups panko breadcrumbs', '1 tablespoon Dijon mustard'], 'Drain the pasta; add panko and Dijon.', 'pasta=0, panko=1, Dijon=2');
check(['Toppings: sour cream, shredded cheddar, cilantro'], 'Top with sour cream and cilantro.', 'sour cream=0, cilantro=0');
const taco = [{ group: 'Shrimp Taco Spice Mix', items: ['2 tsp chili powder', '2 tsp cumin'] }, { group: 'Garlic Lime Sauce', items: ['1/4 cup oil', '2 cloves garlic'] }];
check(taco, 'Toss with the spice mix.', 'spice mix=0+1');
check(taco, 'Blend all the sauce ingredients.', 'sauce ingredients=2+3');
check([{ group: 'Brussels sprouts', items: ['1 pound Brussels sprouts', '1 tsp salt'] }], 'Trim the Brussels sprouts.', 'Brussels sprouts=0');
check(['1 cup mayo', '1 tsp sugar'], 'Combine all of the ingredients.', 'all of the ingredients=0+1');
check([{ group: 'Cake', items: ['2/3 cup sugar'] }, { group: 'Frosting', items: ['1/2 cup sugar'] }], 'Beat in the sugar.', 'sugar=1', 'Tiramisu Frosting');

console.log(failed ? `${failed} of ${count} failed` : `All ${count} passed`);
process.exit(failed ? 1 : 0);
